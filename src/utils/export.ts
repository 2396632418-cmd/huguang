import { CATEGORY_META, FreehandPath, RouteStop, RouteSummary, SavedRoute, TravelMode } from '../types';
import { formatDuration } from './geo';
import { ItineraryTimeline } from './itinerary';
import { TRANSPORT_META } from './transport';
import { isMondayClosedName, isMondayToday, requiresReservation } from './alerts';

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeFileSlug(title: string): string {
  return title.trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 40) || 'huguang-route';
}

/** 导出标准 GPX 1.1 文件 */
export function exportRouteToGpx(
  title: string,
  stops: RouteStop[],
  freehandPaths: FreehandPath[] = []
) {
  const now = new Date().toISOString();
  const wpts = stops
    .map(
      (s, idx) => `  <wpt lat="${s.lat.toFixed(6)}" lon="${s.lng.toFixed(6)}">
    <name>${escapeXml(`${idx + 1}. ${s.name}`)}</name>
    <desc>${escapeXml(s.note || `${CATEGORY_META[s.category].label} · 停留 ${s.stayMinutes} 分钟 · 预计 ¥${s.cost}`)}</desc>
  </wpt>`
    )
    .join('\n');

  const routePts = stops
    .map(
      (s) => `    <rtept lat="${s.lat.toFixed(6)}" lon="${s.lng.toFixed(6)}">
      <name>${escapeXml(s.name)}</name>
    </rtept>`
    )
    .join('\n');

  const freehandTrks = freehandPaths
    .filter((p) => p.points.length > 1)
    .map(
      (p, i) => `  <trk>
    <name>${escapeXml(`手绘漫步轨迹 ${i + 1}`)}</name>
    <trkseg>
${p.points.map((pt) => `      <trkpt lat="${pt.lat.toFixed(6)}" lon="${pt.lng.toFixed(6)}"></trkpt>`).join('\n')}
    </trkseg>
  </trk>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="沪逛 HUGUANG" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(title)}</name>
    <time>${now}</time>
  </metadata>
${wpts}
  <rte>
    <name>${escapeXml(title)}</name>
${routePts}
  </rte>
${freehandTrks}
</gpx>`;

  downloadTextFile(`${safeFileSlug(title)}.gpx`, xml, 'application/gpx+xml;charset=utf-8');
}

/** 导出完整 JSON 数据文件 */
export function exportRouteToJson(route: SavedRoute, summary: RouteSummary) {
  const payload = {
    app: '沪逛 HUGUANG',
    version: '2.0.0',
    coordinateSystem: 'WGS-84',
    exportedAt: new Date().toISOString(),
    summary,
    route,
  };
  downloadTextFile(
    `${safeFileSlug(route.title)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

/** 生成小红书风格攻略文案 */
export function generateXiaohongshuCopy(
  title: string,
  stops: RouteStop[],
  summary: RouteSummary,
  mode: TravelMode
): string {
  const meta = TRANSPORT_META[mode];
  const modeLabel = `${meta.emoji} ${meta.label}漫游`;
  const catStatParts: string[] = [];
  if (summary.categoryCounts.landmark > 0) catStatParts.push(`景点 ${summary.categoryCounts.landmark}`);
  if (summary.categoryCounts.park > 0) catStatParts.push(`公园 ${summary.categoryCounts.park}`);
  if (summary.categoryCounts.shopping > 0) catStatParts.push(`商圈 ${summary.categoryCounts.shopping}`);
  if (summary.categoryCounts.citywalk > 0) catStatParts.push(`街区 ${summary.categoryCounts.citywalk}`);
  if (summary.categoryCounts.cafe > 0) catStatParts.push(`咖啡 ${summary.categoryCounts.cafe}`);

  const lines: string[] = [
    `✨ ${title || '我的沪逛专属漫游路线'}`,
    ``,
    `${modeLabel}｜全程 ${summary.totalDistanceKm} km｜约 ${formatDuration(summary.totalMinutes)}｜人均预计 ¥${summary.effectiveCost}`,
    catStatParts.length > 0 ? `🗂️ 构成：${catStatParts.join(' · ')}` : ``,
    ``,
    `📍 推荐路线顺序：`,
    ...stops.map((s, idx) => {
      const noteText = s.note ? `（${s.note}）` : '';
      return `${idx + 1}. ${s.name} · ${s.district} [${s.stayMinutes}min · ¥${s.cost}]${noteText}`;
    }),
    ``,
    `💡 沪逛小贴士：`,
    `· 优先坐地铁出行，用「Metro 大都会」扫码进站最方便`,
    `· 博物馆大多周一闭馆，提前查好开放时间不跑空`,
    ``,
    `#上海Citywalk #沪逛 #HUGUANG #上海周末去哪儿 #上海旅游攻略 #上海拍照机位`,
  ];
  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

/** 生成适合直接发到朋友/宿舍微信群的纯文本行程 */
export function generateWechatGroupCopy(
  title: string,
  startTime: string,
  timeline: ItineraryTimeline,
  summary: RouteSummary,
  travelMode: TravelMode
): string {
  const totalCost = Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1));
  const costText = Number.isInteger(totalCost) ? String(totalCost) : totalCost.toFixed(1);
  const monday = isMondayToday();

  const lines: string[] = [
    `【${title || '上海漫游行程'}】`,
    `出发时间：${startTime}  预计结束：${timeline.endTimeText}（共 ${formatDuration(timeline.totalMinutes)}）`,
    `默认交通：${TRANSPORT_META[travelMode].label}  总里程：${summary.totalDistanceKm} km`,
    `预计花费：约 ¥${costText}/人（门票 ¥${timeline.totalTicketCost} + 交通 ¥${Number.isInteger(timeline.totalTransportCost) ? timeline.totalTransportCost : timeline.totalTransportCost.toFixed(1)}）`,
    '',
    '行程安排：',
  ];

  const tips: string[] = [];
  for (const entry of timeline.entries) {
    const tags: string[] = [];
    if (requiresReservation(entry.stop.name)) {
      tags.push('需预约');
      tips.push(`「${entry.stop.name}」建议提前预约`);
    }
    if (monday && isMondayClosedName(entry.stop.name)) {
      tags.push('周一闭馆');
      tips.push(`「${entry.stop.name}」今日周一可能闭馆，出发前确认`);
    }
    const tagStr = tags.length > 0 ? ` [${tags.join(' / ')}]` : '';
    lines.push(
      `${entry.index + 1}. ${entry.arriveText}-${entry.leaveText} ${entry.stop.name}${tagStr}（停留${entry.stop.stayMinutes}分｜¥${entry.stop.cost}）`
    );
    if (entry.insertLunchAfter && entry.lunchStartText && entry.lunchEndText) {
      lines.push(`   [午餐/歇脚] ${entry.lunchStartText}-${entry.lunchEndText}（预留60分）`);
    }
    if (entry.segmentAfter) {
      lines.push(
        `   -> ${entry.segmentAfter.label}约 ${entry.segmentAfter.km}km · ${entry.segmentAfter.minutes}分 · ${entry.segmentAfter.costText}`
      );
    }
  }

  if (tips.length > 0) {
    lines.push('', '温馨提示：', ...Array.from(new Set(tips)).map((t) => `- ${t}`));
  }

  lines.push('', '— 由「沪逛 HUGUANG」生成');
  return lines.join('\n');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 降级
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

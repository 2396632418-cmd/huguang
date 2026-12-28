import { PoiItem } from '../types';

const CUSTOM_PITFALLS_KEY = 'huguang_custom_pitfalls_v1';

/** 常见景点真实闭馆日（1 = 周一） */
export function getPoiClosedDays(poiName: string): number[] {
  if (/上海博物馆|四行仓库|西岸美术馆|龙美术馆|当代艺术博物馆|油罐艺术中心|自然博物馆|科技馆|历史博物馆|豫园|邮政博物馆/.test(poiName)) {
    return [1];
  }
  return [];
}

/** 首批真实避坑标签（按站点名与特征自动推断） */
export function getBasePitfallTags(poi: { name: string; ticketPrice?: number; openHours?: string; district?: string }): string[] {
  const tags: string[] = [];
  const closed = getPoiClosedDays(poi.name);
  if (closed.includes(1) || /周一闭馆|周一闭园/.test(poi.openHours || '')) {
    tags.push('周一闭馆');
  }
  if (/博物馆|美术馆|自然博物馆|科技馆|天文馆|共青|徐家汇书院/.test(poi.name)) {
    tags.push('需提前预约');
  }
  if (/外滩|武康大楼|豫园|南京路|迪士尼|新天地|安福路/.test(poi.name)) {
    tags.push('周末排队1h+');
    tags.push('拍照赶早9点前');
  }
  if (/西岸|北外滩|陆家嘴|东方明珠|浦东美术馆/.test(poi.name)) {
    tags.push('防风保暖');
    tags.push('下午4点后逆光');
  }
  return Array.from(new Set(tags));
}

export function loadCustomPitfallsMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(CUSTOM_PITFALLS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

export function addCustomPitfallTag(poiId: string, text: string): Record<string, string[]> {
  const clean = text.trim().slice(0, 18);
  if (!clean) return loadCustomPitfallsMap();
  const map = loadCustomPitfallsMap();
  const list = map[poiId] || [];
  if (!list.includes(clean)) {
    map[poiId] = [clean, ...list];
  }
  try {
    localStorage.setItem(CUSTOM_PITFALLS_KEY, JSON.stringify(map));
  } catch {
    // 忽略配额错误
  }
  return { ...map };
}

/** 计算一条路线在指定星期几是否存在闭馆风险 & 预估排队总分钟数 */
export function evaluateRouteSavvyMetrics(
  stops: Array<{ poiId: string; name: string; district: string }>,
  dayOfWeek: number = new Date().getDay()
): {
  closedStops: Array<{ poiId: string; name: string; district: string }>;
  estQueueMinutes: number;
  isSmooth: boolean;
} {
  const closedStops = stops.filter((s) => getPoiClosedDays(s.name).includes(dayOfWeek));
  let estQueueMinutes = 0;
  for (const s of stops) {
    if (/外滩|武康大楼|豫园|迪士尼|自然博物馆/.test(s.name)) estQueueMinutes += 20;
    else if (/博物馆|美术馆|新天地|安福路|东方明珠/.test(s.name)) estQueueMinutes += 15;
    else estQueueMinutes += 5;
  }
  const uniqueDistricts = new Set(stops.map((s) => s.district)).size;
  return {
    closedStops,
    estQueueMinutes,
    isSmooth: uniqueDistricts <= 2,
  };
}

/** 查找同区开放的替代景点（用于一键替换闭馆点） */
export function findOpenReplacementPoi(
  closedStop: { poiId: string; district: string },
  existingPoiIds: string[],
  allPois: PoiItem[],
  dayOfWeek: number = new Date().getDay()
): PoiItem | null {
  const used = new Set(existingPoiIds);
  const candidates = allPois.filter(
    (p) =>
      !p.isCustom &&
      !used.has(p.id) &&
      p.district === closedStop.district &&
      !getPoiClosedDays(p.name).includes(dayOfWeek)
  );
  return candidates[0] || allPois.find((p) => !p.isCustom && !used.has(p.id) && !getPoiClosedDays(p.name).includes(dayOfWeek)) || null;
}

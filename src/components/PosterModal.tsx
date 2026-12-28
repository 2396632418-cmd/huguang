import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { CheckCheck, Copy, Download, Loader2, RefreshCw, X } from 'lucide-react';
import { FreehandPath, PoiItem, RouteStop, RouteSummary, TravelMode } from '../types';
import { formatDuration } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';
import { TRANSPORT_META } from '../utils/transport';
import { copyToClipboard } from '../utils/export';
import { encodeRouteCode, shortDisplayCode } from '../utils/routeShare';
import { isMondayClosedName, isMondayToday, requiresReservation } from '../utils/alerts';
import { StampSvg } from './StampSvg';

interface PosterModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  stops: RouteStop[];
  freehandPaths: FreehandPath[];
  summary: RouteSummary;
  timeline?: ItineraryTimeline;
  allPois?: PoiItem[];
  travelMode: TravelMode;
  onToggleStopChecked?: (uid: string) => void;
  onCheckAllStops?: () => void;
  onSuccess: (msg: string) => void;
}

type WeatherKey = 'sunny' | 'cloudy' | 'rainy' | 'sunset';
type CompanionKey = 'solo' | 'friends' | 'date' | 'dog';
type SkinKey = 'classic' | 'collage' | 'xhs' | 'long' | 'memory';

const WEATHER_OPTIONS: Array<{ key: WeatherKey; emoji: string; label: string }> = [
  { key: 'sunny', emoji: '☀️', label: '晴' },
  { key: 'cloudy', emoji: '☁️', label: '阴' },
  { key: 'rainy', emoji: '🌧️', label: '雨' },
  { key: 'sunset', emoji: '🌇', label: '落日' },
];

const COMPANION_OPTIONS: Array<{ key: CompanionKey; label: string; emoji: string }> = [
  { key: 'solo', label: '独自', emoji: '🎧' },
  { key: 'friends', label: '结伴', emoji: '🧋' },
  { key: 'date', label: '约会', emoji: '💌' },
  { key: 'dog', label: '遛狗', emoji: '🐕' },
];

const DEFAULT_QUOTES = [
  '把上海走慢一点，风都是梧桐味的。',
  '今日份步数，是用来丈量城市温柔的。',
  '不赶景点，只在街角和日落之间晃荡。',
  '上海最好的风景，总藏在转角的咖啡香里。',
  '盖完这一枚章，今天的快乐就正式存档了。',
];

/** 墨绿 / 朱砂红 / 藏蓝 交错印泥配色（全 HEX 兼容 html2canvas） */
const STAMP_PALETTE = ['#1E4D3B', '#B84A39', '#2B4C7E'];

/** 固定伪随机微倾斜角度（-8deg ~ 8deg） */
function getStampAngle(seed: string, idx: number): number {
  const hash = (seed + idx).split('').reduce((acc, c) => acc * 31 + c.charCodeAt(0), 17);
  return (Math.abs(hash) % 17) - 8;
}

function shortStopName(name: string): string {
  return name.replace(/（.*?）/g, '').replace(/\s*&\s*.*$/, '').slice(0, 6);
}

interface ProjectedStopLabel {
  uid: string;
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  labelW: number;
  labelText: string;
  badgeText: string;
  isStart: boolean;
  isEnd: boolean;
}

/** 计算带景区中文名、自动避让防重叠的手绘轨迹数据 */
function buildSvgRouteData(stops: RouteStop[], freehandPaths: FreehandPath[]) {
  const allPts = [
    ...stops.map((s) => ({ lat: s.lat, lng: s.lng })),
    ...freehandPaths.flatMap((p) => p.points),
  ];
  if (allPts.length === 0) return null;

  const width = 312;
  const height = 128;
  const padX = 48;
  const padY = 26;

  let minLat = Math.min(...allPts.map((p) => p.lat));
  let maxLat = Math.max(...allPts.map((p) => p.lat));
  let minLng = Math.min(...allPts.map((p) => p.lng));
  let maxLng = Math.max(...allPts.map((p) => p.lng));

  if (maxLat - minLat < 0.004) {
    minLat -= 0.003;
    maxLat += 0.003;
  }
  if (maxLng - minLng < 0.004) {
    minLng -= 0.003;
    maxLng += 0.003;
  }

  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;
  const scale = Math.min((width - padX * 2) / lngSpan, (height - padY * 2) / latSpan);

  const offsetX = (width - lngSpan * scale) / 2;
  const offsetY = (height - latSpan * scale) / 2;

  const project = (lat: number, lng: number) => ({
    x: offsetX + (lng - minLng) * scale,
    y: height - (offsetY + (lat - minLat) * scale),
  });

  const basePts = stops.map((s, idx) => {
    const pt = project(s.lat, s.lng);
    const labelName = shortStopName(s.name);
    const badgeText = idx === 0 && stops.length > 1
      ? '起'
      : idx === stops.length - 1 && stops.length > 1
      ? '终'
      : String(idx + 1);
    const labelText = labelName;
    const labelW = Math.max(38, labelText.length * 10.5 + 14);
    return {
      uid: s.uid,
      x: pt.x,
      y: pt.y,
      labelW,
      labelText,
      badgeText,
      isStart: idx === 0 && stops.length > 1,
      isEnd: idx === stops.length - 1 && stops.length > 1,
    };
  });

  // 智能错位避让：为每个节点挑选最不重叠的标签锚点
  const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const labelH = 17;

  const projectedStops: ProjectedStopLabel[] = basePts.map((p, idx) => {
    const candidates = [
      { dx: 0, dy: idx % 2 === 0 ? -21 : 21 },
      { dx: 0, dy: idx % 2 === 0 ? 21 : -21 },
      { dx: p.labelW / 2 + 12, dy: 0 },
      { dx: -(p.labelW / 2 + 12), dy: 0 },
      { dx: p.labelW / 2 + 8, dy: -16 },
      { dx: -(p.labelW / 2 + 8), dy: -16 },
      { dx: p.labelW / 2 + 8, dy: 16 },
      { dx: -(p.labelW / 2 + 8), dy: 16 },
    ];

    let bestX = p.x;
    let bestY = p.y - 20;
    let bestScore = Infinity;

    for (const c of candidates) {
      let cx = p.x + c.dx;
      let cy = p.y + c.dy;
      // 钳制在画布内部
      cx = Math.max(p.labelW / 2 + 4, Math.min(width - p.labelW / 2 - 4, cx));
      cy = Math.max(labelH / 2 + 4, Math.min(height - labelH / 2 - 4, cy));
      const box = {
        x1: cx - p.labelW / 2,
        y1: cy - labelH / 2,
        x2: cx + p.labelW / 2,
        y2: cy + labelH / 2,
      };

      let penalty = 0;
      // 避免遮挡其他节点圆点
      for (let j = 0; j < basePts.length; j++) {
        const op = basePts[j];
        if (op.x >= box.x1 - 9 && op.x <= box.x2 + 9 && op.y >= box.y1 - 9 && op.y <= box.y2 + 9) {
          penalty += 120;
        }
      }
      // 避免与其他标签重叠
      for (const b of placedBoxes) {
        const overlapX = Math.max(0, Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1));
        const overlapY = Math.max(0, Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1));
        if (overlapX > 0 && overlapY > 0) {
          penalty += overlapX * overlapY + 80;
        }
      }
      // 轻微偏爱贴近原节点的候选位置
      penalty += Math.hypot(cx - p.x, cy - p.y) * 0.25;

      if (penalty < bestScore) {
        bestScore = penalty;
        bestX = cx;
        bestY = cy;
      }
    }

    placedBoxes.push({
      x1: bestX - p.labelW / 2,
      y1: bestY - labelH / 2,
      x2: bestX + p.labelW / 2,
      y2: bestY + labelH / 2,
    });

    return { ...p, labelX: bestX, labelY: bestY };
  });

  const stopPathD = projectedStops
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const freehandDList = freehandPaths
    .filter((fp) => fp.points.length > 1)
    .map((fp) =>
      fp.points
        .map((pt, i) => {
          const p = project(pt.lat, pt.lng);
          return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        })
        .join(' ')
    );

  return { width, height, projectedStops, stopPathD, freehandDList };
}

export const PosterModal: React.FC<PosterModalProps> = ({
  open,
  onClose,
  title,
  stops,
  freehandPaths,
  summary,
  timeline,
  allPois = [],
  travelMode,
  onToggleStopChecked,
  onCheckAllStops,
  onSuccess,
}) => {
  const posterRef = useRef<HTMLDivElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [weatherIdx, setWeatherIdx] = useState(0);
  const [companionIdx, setCompanionIdx] = useState(0);
  const [skin, setSkin] = useState<SkinKey>('classic');
  const [memoryPhotos, setMemoryPhotos] = useState<string[]>([]);
  const [memoryNote, setMemoryNote] = useState('今天的上海很温柔，慢走也值得纪念。');
  const [quoteText, setQuoteText] = useState(DEFAULT_QUOTES[0]);
  const [editingQuote, setEditingQuote] = useState(false);
  const [justStampedUid, setJustStampedUid] = useState<string | null>(null);

  const svgData = useMemo(() => buildSvgRouteData(stops, freehandPaths), [stops, freehandPaths]);

  const now = useMemo(() => new Date(), []);
  const dateLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const serialNo = `NO. SH-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-01`;
  const shortDate = `${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const shareCode = useMemo(
    () => encodeRouteCode(stops, travelMode, allPois),
    [stops, travelMode, allPois]
  );

  const checkedCount = stops.filter((s) => s.checked).length;
  const allChecked = stops.length > 0 && checkedCount === stops.length;
  const currentWeather = WEATHER_OPTIONS[weatherIdx];
  const currentCompanion = COMPANION_OPTIONS[companionIdx];

  const totalMinutesDisplay = timeline ? timeline.totalMinutes : summary.totalMinutes;
  const totalCostDisplay = timeline
    ? Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1))
    : summary.effectiveCost;
  const totalCostText = Number.isInteger(totalCostDisplay)
    ? String(totalCostDisplay)
    : totalCostDisplay.toFixed(1);

  // 为「实拍拼贴」皮肤挑出最多 2 张真实实拍图（优先已打卡）
  const collagePhotos = useMemo(() => {
    const ordered = [...stops.filter((s) => s.checked), ...stops.filter((s) => !s.checked)];
    const picked: Array<{ name: string; src: string }> = [];
    for (const s of ordered) {
      if (picked.length >= 2) break;
      const poi = allPois.find((p) => p.id === s.poiId);
      if (poi?.imageUrl) {
        picked.push({ name: shortStopName(s.name), src: encodeURI(poi.imageUrl) });
      }
    }
    return picked;
  }, [stops, allPois]);

  if (!open) return null;

  const handleStampClick = (stop: RouteStop) => {
    if (!onToggleStopChecked) return;
    if (!stop.checked) {
      setJustStampedUid(stop.uid);
      window.setTimeout(() => setJustStampedUid((cur) => (cur === stop.uid ? null : cur)), 420);
    }
    onToggleStopChecked(stop.uid);
  };

  const handleCycleQuote = () => {
    const idx = DEFAULT_QUOTES.indexOf(quoteText);
    const next = DEFAULT_QUOTES[(idx + 1) % DEFAULT_QUOTES.length];
    setQuoteText(next);
  };

  const handleDownload = async () => {
    if (!posterRef.current || exporting) return;
    setEditingQuote(false);
    setExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 60));
      const canvas = await html2canvas(posterRef.current, {
        scale: skin === 'long' ? 2 : 3,
        backgroundColor: skin === 'long' ? '#FAF7F0' : '#24201C',
        useCORS: true,
        logging: false,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${(title || '沪逛纪念票根').replace(/[\\/:*?"<>|\s]+/g, '-')}-票根海报.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onSuccess('3:4 高清纪念票根已保存至本地');
    } catch (err) {
      console.error('Poster export failed:', err);
      onSuccess('海报生成遇到问题，请重试');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyXhs = async () => {
    const stopChain = stops.map((s) => shortStopName(s.name)).join(' → ');
    const lines = [
      `🎫 ${title || '今日上海漫游'}｜${currentWeather.emoji}${currentWeather.label} · ${currentCompanion.label}`,
      '',
      `“${quoteText}”`,
      '',
      `📍 路线：${stopChain}`,
      `📏 总里程：${summary.totalDistanceKm} km`,
      `⏱ 总耗时：${formatDuration(totalMinutesDisplay)}（${TRANSPORT_META[travelMode].emoji} ${TRANSPORT_META[travelMode].label}）`,
      `💰 预计花费：¥${totalCostText}${timeline ? `（门票¥${timeline.totalTicketCost} + 交通¥${Number.isInteger(timeline.totalTransportCost) ? timeline.totalTransportCost : timeline.totalTransportCost.toFixed(1)}）` : ''}`,
      `💮 今日盖章：${checkedCount}/${stops.length}${allChecked ? '（已集齐✨）' : ''}`,
      '',
      `👉 打开「沪逛」输入口令 ${shareCode} 一键get同款路线！`,
      '#上海citywalk #上海周末去哪儿 #避开人潮 #本地人推荐 #沪逛',
    ];
    const ok = await copyToClipboard(lines.join('\n'));
    onSuccess(ok ? '已复制小红书打卡文案！' : '复制失败，请检查剪贴板权限');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-enter"
      style={{ backgroundColor: 'rgba(26, 23, 20, 0.78)', backdropFilter: 'blur(7px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] flex flex-col items-center gap-3 my-auto card-pop-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部操作条（不进 PNG）：标题 + 双皮肤切换 + 关闭 */}
        <div className="w-[372px] max-w-full flex items-center justify-between gap-2 text-[#FAF7F0] px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[12px] font-semibold tracking-wide truncate">3:4 海报</span>
            <div className="flex items-center p-0.5 rounded-full bg-white/12 border border-white/15 shrink-0">
              {([
                { key: 'classic' as SkinKey, label: '复古票根' },
                { key: 'collage' as SkinKey, label: '拼贴' },
                { key: 'xhs' as SkinKey, label: '小红书封面' },
                { key: 'long' as SkinKey, label: '分享长图' },
                { key: 'memory' as SkinKey, label: '打卡纪念票' },
              ]).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSkin(item.key)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                    skin === item.key
                      ? 'bg-[#FAF7F0] text-[#1E4D3B]'
                      : 'text-[#E7E2D8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/12 cursor-pointer shrink-0"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ===== 待截图的海报本体（严格 3:4 比例 372×496 / 分享长图 390px / 打卡纪念票） ===== */}
        {skin === 'memory' ? (
          <div className="space-y-2.5 flex flex-col items-center">
            {/* 本地上传 1~3 张照片 + 编辑短感想（不进入 PNG） */}
            <div className="w-[372px] max-w-full flex items-center gap-2">
              <label className="px-3 py-1.5 rounded-full bg-[#FAF7F0] text-[#1E4D3B] text-[11.5px] font-semibold cursor-pointer shrink-0">
                + 上传照片 ({memoryPhotos.length}/3)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []).slice(0, 3);
                    files.forEach((file) => {
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setMemoryPhotos((prev) => [...prev, reader.result as string].slice(0, 3));
                        }
                      };
                      reader.readAsDataURL(file);
                    });
                  }}
                />
              </label>
              <input
                type="text"
                value={memoryNote}
                onChange={(e) => setMemoryNote(e.target.value)}
                placeholder="写一句今天的漫游感想…"
                maxLength={32}
                className="flex-1 min-w-0 rounded-full bg-white/15 border border-white/25 px-3 py-1.5 text-[11.5px] text-white placeholder:text-white/60 outline-none"
              />
            </div>

            {/* 3:4 竖版复古拍立得纪念票模板 */}
            <div
              ref={posterRef}
              style={{
                width: '372px',
                minHeight: '496px',
                backgroundColor: '#FAF7F0',
                borderRadius: '18px',
                border: '1.5px solid #1E4D3B',
                padding: '18px',
                position: 'relative',
                color: '#1E2E28',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              {/* 左右撕票半圆缺口 */}
              <span
                style={{
                  position: 'absolute',
                  left: '-8px',
                  top: '58%',
                  width: '16px',
                  height: '16px',
                  borderRadius: '9999px',
                  backgroundColor: '#1E2823',
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  right: '-8px',
                  top: '58%',
                  width: '16px',
                  height: '16px',
                  borderRadius: '9999px',
                  backgroundColor: '#1E2823',
                }}
              />

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.16em', color: '#1E4D3B' }}>
                    沪逛 HUGUANG · 打卡纪念票
                  </span>
                  <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#6B756F' }}>
                    {dateLabel}
                  </span>
                </div>

                {/* 照片拍立得拼框 */}
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    padding: '8px',
                    borderRadius: '10px',
                    border: '1px solid rgba(30,77,59,0.12)',
                    boxShadow: '0 4px 12px rgba(30,77,59,0.08)',
                  }}
                >
                  {memoryPhotos.length === 0 ? (
                    <div
                      style={{
                        height: '220px',
                        borderRadius: '6px',
                        backgroundColor: '#EFECE3',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#6B756F',
                        fontSize: '12px',
                      }}
                    >
                      点击上方上传 1~3 张今日实拍照片
                    </div>
                  ) : memoryPhotos.length === 1 ? (
                    <img
                      src={memoryPhotos[0]}
                      alt="打卡实拍"
                      style={{ width: '100%', height: '220px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: memoryPhotos.length === 2 ? '1fr 1fr' : '1.4fr 1fr', gap: '6px', height: '220px' }}>
                      <img
                        src={memoryPhotos[0]}
                        alt="打卡实拍1"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
                      />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', height: '100%' }}>
                        {memoryPhotos.slice(1).map((src, i) => (
                          <img
                            key={i}
                            src={src}
                            alt={`打卡实拍${i + 2}`}
                            style={{ width: '100%', flex: 1, minHeight: 0, objectFit: 'cover', borderRadius: '6px' }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 底部虚线 + 路线信息 + 朱砂红双环邮戳 */}
              <div style={{ borderTop: '1.5px dashed rgba(30,77,59,0.28)', marginTop: '14px', paddingTop: '12px', position: 'relative' }}>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#1E4D3B', lineHeight: 1.25 }}>
                  {title || '上海周末慢游线'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#5E6B64', marginTop: '4px' }}>
                  {stops.length} 站 · {summary.totalDistanceKm} km · {dateLabel}
                </div>
                <div style={{ marginTop: '10px', backgroundColor: '#F3EFE6', borderLeft: '2.5px solid #B84A39', padding: '8px 10px', fontSize: '12px', color: '#2C3531', borderRadius: '0 8px 8px 0' }}>
                  “ {memoryNote || '今天的上海很温柔。'}
                </div>

                {/* 朱砂红双环区域邮戳 */}
                <div
                  style={{
                    position: 'absolute',
                    right: '0px',
                    top: '-24px',
                    width: '62px',
                    height: '62px',
                    borderRadius: '9999px',
                    border: '1.8px solid rgba(184,74,57,0.8)',
                    backgroundColor: 'rgba(250,247,240,0.88)',
                    color: '#B84A39',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: 'rotate(-8deg)',
                    fontSize: '7px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                  }}
                >
                  <span>SHANGHAI</span>
                  <span style={{ width: '32px', height: '1px', backgroundColor: 'rgba(184,74,57,0.5)', margin: '2px 0' }} />
                  <span>{stops[0]?.district || '上海市'}</span>
                </div>
              </div>
            </div>
          </div>
        ) : skin === 'long' ? (
          <div
            ref={posterRef}
            style={{
              width: '390px',
              backgroundColor: '#FAF7F0',
              borderRadius: '18px',
              overflow: 'hidden',
              border: '1.5px solid #1E4D3B',
              fontFamily: '"Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif',
              color: '#1F2924',
              boxSizing: 'border-box',
            }}
          >
            {/* 1. 头图区：封面实拍图 + 路线名 + 卖点句 + 标签 */}
            <div style={{ position: 'relative', height: '164px', backgroundColor: '#1E4D3B', overflow: 'hidden' }}>
              {collagePhotos[0]?.src && (
                <img
                  src={collagePhotos[0].src}
                  alt={title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              )}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(0deg, rgba(20,26,23,0.9) 0%, rgba(20,26,23,0.38) 55%, rgba(20,26,23,0.18) 100%)',
                }}
              />
              <div style={{ position: 'absolute', top: '12px', left: '14px', right: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '9.5px', fontWeight: 800, color: '#FAF7F0', backgroundColor: 'rgba(30,77,59,0.88)', padding: '2.5px 8px', borderRadius: '4px', letterSpacing: '0.08em' }}>
                  沪逛 HUGUANG · 行程长图
                </span>
                <span style={{ fontSize: '10px', fontWeight: 600, color: '#FAF7F0', backgroundColor: 'rgba(0,0,0,0.42)', padding: '2px 8px', borderRadius: '9999px' }}>
                  {currentWeather.emoji} {currentWeather.label} · {dateLabel}
                </span>
              </div>
              <div style={{ position: 'absolute', left: '14px', right: '14px', bottom: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#FFFFFF', lineHeight: 1.25 }}>
                  {title || '上海专属漫游路线'}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#E8E3D8', lineHeight: 1.35 }}>
                  “{quoteText}”
                </p>
              </div>
            </div>

            {/* 三栏指标 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', padding: '12px 14px 6px' }}>
              <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '6px 4px', textAlign: 'center', border: '1px solid #E1D9C9' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#1E4D3B' }}>{summary.totalDistanceKm} km</div>
                <div style={{ fontSize: '9px', color: '#5C6B63' }}>总里程</div>
              </div>
              <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '6px 4px', textAlign: 'center', border: '1px solid #E1D9C9' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#1F2924', lineHeight: '19px' }}>{formatDuration(totalMinutesDisplay)}</div>
                <div style={{ fontSize: '9px', color: '#5C6B63' }}>预计耗时</div>
              </div>
              <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '6px 4px', textAlign: 'center', border: '1px solid #E1D9C9' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#B84A39' }}>¥{totalCostText}</div>
                <div style={{ fontSize: '9px', color: '#5C6B63' }}>预计花费</div>
              </div>
            </div>

            {/* 2. 垂直手绘时间轴 */}
            <div style={{ padding: '8px 14px 10px' }}>
              {(timeline?.entries ?? []).map((entry) => {
                const poi = allPois.find((p) => p.id === entry.stop.poiId);
                const imgSrc = poi?.imageUrl ? encodeURI(poi.imageUrl) : undefined;
                const needRes = requiresReservation(entry.stop.name);
                const monClosed = isMondayToday() && isMondayClosedName(entry.stop.name);
                return (
                  <div key={`long-${entry.stop.uid}`}>
                    <div
                      style={{
                        display: 'flex',
                        gap: '10px',
                        alignItems: 'center',
                        backgroundColor: '#FFFFFF',
                        borderRadius: '10px',
                        border: '1px solid #DCE3DE',
                        padding: '8px 10px',
                      }}
                    >
                      <div style={{ width: '22px', height: '22px', borderRadius: '9999px', backgroundColor: '#1E4D3B', color: '#FAF7F0', fontSize: '11px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {entry.index + 1}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#1F2924' }}>
                            {entry.stop.name}
                          </span>
                          {needRes && (
                            <span style={{ fontSize: '8.5px', fontWeight: 700, color: '#B84A39', backgroundColor: '#F8ECEA', padding: '1px 5px', borderRadius: '9999px' }}>
                              需预约
                            </span>
                          )}
                          {monClosed && (
                            <span style={{ fontSize: '8.5px', fontWeight: 700, color: '#FFFFFF', backgroundColor: '#B84A39', padding: '1px 5px', borderRadius: '9999px' }}>
                              周一闭馆
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '10px', color: '#1E4D3B', fontWeight: 600, marginTop: '2px' }}>
                          {entry.arriveText} - {entry.leaveText} · 停留 {entry.stop.stayMinutes} 分 · ¥{entry.stop.cost}
                        </div>
                        <div style={{ fontSize: '10px', color: '#5C6B63', marginTop: '2px', lineHeight: 1.35 }}>
                          {poi?.shortComment || entry.stop.note || poi?.description || ''}
                        </div>
                      </div>
                      {imgSrc && (
                        <img
                          src={imgSrc}
                          alt={entry.stop.name}
                          style={{ width: '52px', height: '42px', borderRadius: '6px', objectFit: 'cover', flexShrink: 0, display: 'block' }}
                        />
                      )}
                    </div>

                    {entry.segmentAfter && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 0 5px 20px', fontSize: '10px', color: entry.segmentAfter.crossRiver ? '#9E4E20' : '#4F5E56', fontWeight: entry.segmentAfter.crossRiver ? 700 : 500 }}>
                        <div style={{ width: '2px', height: '14px', backgroundColor: entry.segmentAfter.crossRiver ? '#C89B54' : '#9EB0A6', borderRadius: '9999px' }} />
                        <span>
                          {entry.segmentAfter.modeLabel} 约 {entry.segmentAfter.km} km · {entry.segmentAfter.minutes} 分钟 · {entry.segmentAfter.costText}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 3. 底部引流尾栏 */}
            <div style={{ backgroundColor: '#1E4D3B', color: '#FAF7F0', padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.06em' }}>
                  沪逛 HUGUANG
                </div>
                <div style={{ fontSize: '9px', color: '#DCE6E0', marginTop: '2px' }}>
                  避开周一闭馆 · 需预约场馆请提前约票
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '9px', color: '#DCE6E0' }}>打开「沪逛」抄作业</div>
                <div style={{ fontSize: '11px', fontWeight: 800, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', backgroundColor: '#FAF7F0', color: '#1E4D3B', padding: '2px 8px', borderRadius: '5px', marginTop: '2px' }}>
                  {shortDisplayCode(shareCode)}
                </div>
              </div>
            </div>
          </div>
        ) : skin === 'xhs' ? (
          <div
            ref={posterRef}
            style={{
              width: '372px',
              height: '496px',
              backgroundColor: '#FAF7F0',
              borderRadius: '20px',
              overflow: 'hidden',
              fontFamily: '"Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif',
              display: 'flex',
              flexDirection: 'column',
              border: '1.5px solid #1E4D3B',
              boxSizing: 'border-box',
            }}
          >
            {/* 上半部分（58% 高度）：1~2 张高颜值实拍图 + 暗角渐变 + 醒目大标题 */}
            <div
              style={{
                height: '288px',
                position: 'relative',
                overflow: 'hidden',
                backgroundColor: '#1E4D3B',
                display: 'flex',
                gap: '2px',
              }}
            >
              {collagePhotos.length > 0 ? (
                collagePhotos.map((photo, idx) => (
                  <img
                    key={`xhs-img-${idx}`}
                    src={photo.src}
                    alt={photo.name}
                    style={{
                      flex: 1,
                      width: collagePhotos.length === 1 ? '100%' : '50%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                ))
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FAF7F0',
                    fontSize: '14px',
                    fontWeight: 700,
                    backgroundColor: '#1E4D3B',
                  }}
                >
                  沪逛 HUGUANG · 上海城市漫游
                </div>
              )}

              {/* 左上角品牌小签 */}
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  padding: '3px 9px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(30, 77, 59, 0.88)',
                  color: '#FAF7F0',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                }}
              >
                沪逛 · {currentWeather.emoji} {dateLabel}
              </div>

              {/* 底部暗角渐变遮罩 + 粗体大字标题 + 轻量小标签 */}
              <div
                style={{
                  position: 'absolute',
                  inset: 'auto 0 0 0',
                  padding: '44px 16px 14px',
                  background:
                    'linear-gradient(0deg, rgba(20,24,22,0.88) 0%, rgba(20,24,22,0.48) 58%, rgba(20,24,22,0) 100%)',
                }}
              >
                <div style={{ display: 'flex', gap: '6px', marginBottom: '7px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '9999px',
                      backgroundColor: '#FAF7F0',
                      color: '#1E4D3B',
                    }}
                  >
                    📍 上海
                  </span>
                  <span
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '9999px',
                      backgroundColor: '#B84A39',
                      color: '#FAF7F0',
                    }}
                  >
                    ¥{totalCostText}
                  </span>
                  <span
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '9999px',
                      backgroundColor: '#1E4D3B',
                      color: '#FAF7F0',
                    }}
                  >
                    {TRANSPORT_META[travelMode].emoji} {TRANSPORT_META[travelMode].label}直达
                  </span>
                </div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: '23px',
                    fontWeight: 900,
                    color: '#FFFFFF',
                    lineHeight: 1.22,
                    letterSpacing: '0.01em',
                    textShadow: '0 2px 10px rgba(0,0,0,0.45)',
                  }}
                >
                  {title || '上海专属漫游路线'}
                </h2>
              </div>
            </div>

            {/* 下半部分（42% 高度）：米白手账底 + 左轨迹图 + 右核心指标与口令 */}
            <div
              style={{
                flex: 1,
                backgroundColor: '#FAF7F0',
                padding: '12px 14px 12px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', gap: '10px', alignItems: 'stretch', flex: 1 }}>
                {/* 左侧手绘简洁轨迹图（含中文景区名） */}
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#F3F6F2',
                    borderRadius: '10px',
                    border: '1px solid #C6D3CB',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {svgData ? (
                    <svg
                      viewBox={`0 0 ${svgData.width} ${svgData.height}`}
                      style={{ width: '100%', height: '128px', display: 'block' }}
                    >
                      <defs>
                        <pattern id="xhs-grid" width="16" height="16" patternUnits="userSpaceOnUse">
                          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#E1E8E2" strokeWidth="0.7" />
                        </pattern>
                      </defs>
                      <rect x="0" y="0" width={svgData.width} height={svgData.height} fill="url(#xhs-grid)" />
                      {svgData.stopPathD && (
                        <path
                          d={svgData.stopPathD}
                          fill="none"
                          stroke="#1E4D3B"
                          strokeWidth="2.5"
                          strokeDasharray="5 4"
                          strokeLinecap="round"
                        />
                      )}
                      {svgData.projectedStops.map((p) => (
                        <g key={`xhs-${p.uid}`}>
                          <rect
                            x={p.labelX - p.labelW / 2}
                            y={p.labelY - 8.5}
                            width={p.labelW}
                            height="17"
                            rx="4"
                            fill="#FAF7F0"
                            stroke="#9EB0A6"
                            strokeWidth="0.85"
                          />
                          <text
                            x={p.labelX}
                            y={p.labelY + 3.4}
                            textAnchor="middle"
                            fontSize="9.8"
                            fontWeight="700"
                            fill="#1F2924"
                          >
                            {p.labelText}
                          </text>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r="7.5"
                            fill={p.isEnd ? '#B84A39' : '#1E4D3B'}
                            stroke="#FAF7F0"
                            strokeWidth="1.6"
                          />
                          <text
                            x={p.x}
                            y={p.y + 2.8}
                            textAnchor="middle"
                            fontSize="7.5"
                            fontWeight="800"
                            fill="#FAF7F0"
                          >
                            {p.badgeText}
                          </text>
                        </g>
                      ))}
                    </svg>
                  ) : null}
                </div>

                {/* 右侧核心指标卡 + 抄作业口令 */}
                <div
                  style={{
                    width: '112px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '6px',
                  }}
                >
                  <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '6px 8px', border: '1px solid #DFD7C6', textAlign: 'center' }}>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#1E4D3B', fontVariantNumeric: 'tabular-nums' }}>
                      {summary.totalDistanceKm} km
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>总里程</div>
                  </div>
                  <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '6px 8px', border: '1px solid #DFD7C6', textAlign: 'center' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#1F2924', fontVariantNumeric: 'tabular-nums' }}>
                      {formatDuration(totalMinutesDisplay)}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>预计耗时</div>
                  </div>
                  <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '6px 8px', border: '1px solid #DFD7C6', textAlign: 'center' }}>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#B84A39', fontVariantNumeric: 'tabular-nums' }}>
                      ¥{totalCostText}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>预算参考</div>
                  </div>
                </div>
              </div>

              {/* 底部一句 + 抄作业口令 */}
              <div
                style={{
                  marginTop: '10px',
                  paddingTop: '8px',
                  borderTop: '1px dashed #9EB0A6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                }}
              >
                <span
                  style={{
                    fontSize: '9.5px',
                    fontStyle: 'italic',
                    color: '#4F5E56',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  “{quoteText}”
                </span>
                <span
                  style={{
                    fontSize: '8.5px',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontWeight: 700,
                    color: '#FAF7F0',
                    backgroundColor: '#1E4D3B',
                    borderRadius: '5px',
                    padding: '2.5px 7px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  口令：{shortDisplayCode(shareCode)}
                </span>
              </div>
            </div>
          </div>
        ) : (
        <div
          ref={posterRef}
          style={{
            width: '372px',
            minHeight: '496px',
            backgroundColor: '#24201C',
            padding: '14px',
            borderRadius: '20px',
            fontFamily: '"Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              backgroundColor: '#FAF7F0',
              borderRadius: '14px',
              border: '1.5px solid #1E4D3B',
              overflow: 'hidden',
              position: 'relative',
              color: '#1F2924',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* 抬头区 */}
            <div
              style={{
                padding: '13px 16px 10px',
                backgroundColor: '#F2EDE1',
                borderBottom: '1.5px dashed #9EB0A6',
                position: 'relative',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '9px',
                      letterSpacing: '0.13em',
                      color: '#1E4D3B',
                      fontWeight: 800,
                    }}
                  >
                    沪逛 HUGUANG · SHANGHAI
                  </span>
                  <span
                    style={{
                      fontSize: '8.5px',
                      fontWeight: 700,
                      color: '#FAF7F0',
                      backgroundColor: '#1E4D3B',
                      padding: '1.5px 5.5px',
                      borderRadius: '4px',
                      letterSpacing: '0.06em',
                    }}
                  >
                    漫游纪念票
                  </span>
                </div>

                {/* 右侧编号与可切换天气签 */}
                <button
                  type="button"
                  onClick={() => setWeatherIdx((i) => (i + 1) % WEATHER_OPTIONS.length)}
                  title="点击切换天气"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '1.5px 6px',
                    borderRadius: '9999px',
                    backgroundColor: '#FAF7F0',
                    border: '1px solid #9EB0A6',
                    fontSize: '9px',
                    fontWeight: 600,
                    color: '#1E4D3B',
                    cursor: 'pointer',
                  }}
                >
                  <span>{currentWeather.emoji}</span>
                  <span>{currentWeather.label}</span>
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  gap: '8px',
                  marginTop: '7px',
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: '20px',
                    fontWeight: 800,
                    color: '#1F2924',
                    fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif',
                    lineHeight: 1.2,
                    letterSpacing: '0.02em',
                  }}
                >
                  {title || '上海专属漫游路线'}
                </h2>
                <span
                  style={{
                    fontSize: '8px',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    color: '#5C6B63',
                    letterSpacing: '0.04em',
                    whiteSpace: 'nowrap',
                    paddingBottom: '2px',
                  }}
                >
                  {serialNo}
                </span>
              </div>

              {/* 日期 · 同行方式 · 站数 */}
              <div
                style={{
                  marginTop: '5px',
                  fontSize: '10px',
                  color: '#4F5E56',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{dateLabel}</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setCompanionIdx((i) => (i + 1) % COMPANION_OPTIONS.length)}
                  title="点击切换同行方式"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                    backgroundColor: '#E8F0EC',
                    color: '#1E4D3B',
                    border: '1px solid #9EB0A6',
                    borderRadius: '9999px',
                    padding: '0.5px 6px',
                    fontSize: '9.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <span>{currentCompanion.emoji}</span>
                  <span>{currentCompanion.label}</span>
                </button>
                <span>·</span>
                <span>共 {stops.length} 站</span>
                <span>·</span>
                <span style={{ color: allChecked ? '#B84A39' : '#4F5E56', fontWeight: allChecked ? 700 : 500 }}>
                  {checkedCount}/{stops.length} 已盖章
                </span>
              </div>
            </div>

            {/* 实拍拼贴皮肤：在标题下方嵌入 1~2 张拍立得风格实拍图 */}
            {skin === 'collage' && collagePhotos.length > 0 && (
              <div
                style={{
                  padding: '8px 14px 2px',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '10px',
                  backgroundColor: '#FAF7F0',
                }}
              >
                {collagePhotos.map((photo, idx) => (
                  <div
                    key={`${photo.name}-${idx}`}
                    style={{
                      backgroundColor: '#FFFFFF',
                      padding: '4px 4px 12px',
                      borderRadius: '4px',
                      border: '1px solid #D9D2C4',
                      transform: idx === 0 ? 'rotate(-2.4deg)' : 'rotate(2.2deg)',
                      width: collagePhotos.length === 1 ? '176px' : '142px',
                      position: 'relative',
                    }}
                  >
                    {/* 小胶带装饰 */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '-5px',
                        left: '50%',
                        transform: 'translateX(-50%) rotate(-3deg)',
                        width: '28px',
                        height: '8px',
                        backgroundColor: idx === 0 ? '#E4D4B0' : '#D2E0D8',
                        opacity: 0.85,
                      }}
                    />
                    <img
                      src={photo.src}
                      alt={photo.name}
                      style={{
                        width: '100%',
                        height: '62px',
                        objectFit: 'cover',
                        display: 'block',
                        borderRadius: '2px',
                      }}
                    />
                    <div
                      style={{
                        marginTop: '3px',
                        textAlign: 'center',
                        fontSize: '8.5px',
                        color: '#1E4D3B',
                        fontWeight: 600,
                        fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif',
                      }}
                    >
                      {photo.name}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 中部：带中文景区名的上海手绘路线轨迹图 + 三栏指标 */}
            <div style={{ padding: '10px 14px 6px' }}>
              <div
                style={{
                  backgroundColor: '#F5F7F3',
                  borderRadius: '10px',
                  border: '1px solid #C6D3CB',
                  padding: '4px',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {svgData ? (
                  <svg
                    viewBox={`0 0 ${svgData.width} ${svgData.height}`}
                    style={{
                      width: '100%',
                      height: skin === 'collage' && collagePhotos.length > 0 ? '96px' : '122px',
                      display: 'block',
                    }}
                  >
                    <defs>
                      <pattern id="sh-grid" width="16" height="16" patternUnits="userSpaceOnUse">
                        <path
                          d="M 16 0 L 0 0 0 16"
                          fill="none"
                          stroke="#E1E8E2"
                          strokeWidth="0.7"
                        />
                      </pattern>
                    </defs>
                    <rect x="0" y="0" width={svgData.width} height={svgData.height} fill="url(#sh-grid)" />
                    {/* 淡墨绿水彩装饰圆晕 */}
                    <circle cx="52" cy="24" r="38" fill="#E3EDE6" opacity="0.55" />
                    <circle cx="268" cy="108" r="44" fill="#EAE3D3" opacity="0.5" />
                    {/* 复古水印 */}
                    <text
                      x={svgData.width - 7}
                      y={svgData.height - 6}
                      textAnchor="end"
                      fontSize="7"
                      fontWeight="700"
                      letterSpacing="1.4"
                      fill="#B5C4BA"
                    >
                      SHANGHAI ROUTE MAP
                    </text>

                    {/* 手绘自由轨迹 */}
                    {svgData.freehandDList.map((d, i) => (
                      <path
                        key={`fh-${i}`}
                        d={d}
                        fill="none"
                        stroke="#5B7C99"
                        strokeWidth="2"
                        strokeDasharray="3.5 3.5"
                        strokeLinecap="round"
                      />
                    ))}

                    {/* 主路线墨绿虚线 */}
                    {svgData.stopPathD && (
                      <path
                        d={svgData.stopPathD}
                        fill="none"
                        stroke="#1E4D3B"
                        strokeWidth="2.3"
                        strokeDasharray="5 4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* 节点与智能避让中文标签 */}
                    {svgData.projectedStops.map((p) => (
                      <g key={p.uid}>
                        <rect
                          x={p.labelX - p.labelW / 2}
                          y={p.labelY - 8.5}
                          width={p.labelW}
                          height="17"
                          rx="4.5"
                          fill="#FAF7F0"
                          stroke={p.isStart || p.isEnd ? '#1E4D3B' : '#9EB0A6'}
                          strokeWidth={p.isStart || p.isEnd ? '1.1' : '0.8'}
                        />
                        <text
                          x={p.labelX}
                          y={p.labelY + 3.4}
                          textAnchor="middle"
                          fontSize="9.8"
                          fontWeight="700"
                          fill="#1F2924"
                        >
                          {p.labelText}
                        </text>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="8.2"
                          fill={p.isEnd ? '#B84A39' : '#1E4D3B'}
                          stroke="#FAF7F0"
                          strokeWidth="1.8"
                        />
                        <text
                          x={p.x}
                          y={p.y + 3}
                          textAnchor="middle"
                          fontSize="7.8"
                          fontWeight="800"
                          fill="#FAF7F0"
                        >
                          {p.badgeText}
                        </text>
                      </g>
                    ))}
                  </svg>
                ) : (
                  <div style={{ height: '90px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', color: '#5C6B63' }}>
                    添加站点后生成手绘路线图
                  </div>
                )}
              </div>

              {/* 三栏等宽指标卡 */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '6px',
                  marginTop: '7px',
                }}
              >
                <div style={{ textAlign: 'center', padding: '5px 4px', backgroundColor: '#F2EDE1', borderRadius: '8px', border: '1px solid #E1D9C9' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#1F2924', fontVariantNumeric: 'tabular-nums' }}>
                    {summary.totalDistanceKm} km
                  </div>
                  <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>总里程</div>
                </div>
                <div style={{ textAlign: 'center', padding: '5px 4px', backgroundColor: '#F2EDE1', borderRadius: '8px', border: '1px solid #E1D9C9' }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#1F2924', lineHeight: '20px', fontVariantNumeric: 'tabular-nums' }}>
                    {formatDuration(totalMinutesDisplay)}
                  </div>
                  <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>
                    {TRANSPORT_META[travelMode].emoji} {TRANSPORT_META[travelMode].label}耗时
                  </div>
                </div>
                <div style={{ textAlign: 'center', padding: '5px 4px', backgroundColor: '#F2EDE1', borderRadius: '8px', border: '1px solid #E1D9C9' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#B84A39', fontVariantNumeric: 'tabular-nums' }}>
                    ¥{totalCostText}
                  </div>
                  <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>总花费</div>
                </div>
              </div>
            </div>

            {/* 两侧半圆撕票缺口 + 虚线分隔 */}
            <div style={{ position: 'relative', height: '18px', display: 'flex', alignItems: 'center' }}>
              <div
                style={{
                  position: 'absolute',
                  left: '-9px',
                  width: '18px',
                  height: '18px',
                  borderRadius: '9999px',
                  backgroundColor: '#24201C',
                  border: '1.5px solid #1E4D3B',
                }}
              />
              <div style={{ width: '100%', borderTop: '1.5px dashed #9EB0A6', margin: '0 14px' }} />
              <div
                style={{
                  position: 'absolute',
                  right: '-9px',
                  width: '18px',
                  height: '18px',
                  borderRadius: '9999px',
                  backgroundColor: '#24201C',
                  border: '1.5px solid #1E4D3B',
                }}
              />
            </div>

            {/* 底部核心区：可交互电子印章墙 + 今日一句 + 邮戳落款 */}
            <div
              style={{
                padding: '2px 14px 12px',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '9px',
                    fontWeight: 800,
                    letterSpacing: '0.13em',
                    color: '#1E4D3B',
                    marginBottom: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>STAMPS · 今日印章墙</span>
                  {allChecked ? (
                    <span
                      style={{
                        color: '#FAF7F0',
                        backgroundColor: '#B84A39',
                        padding: '1.5px 7px',
                        borderRadius: '4px',
                        fontSize: '8.5px',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        transform: 'rotate(-2deg)',
                      }}
                    >
                      今日集齐
                    </span>
                  ) : (
                    <span style={{ fontWeight: 500, letterSpacing: '0.02em', color: '#5C6B63', fontSize: '8.5px' }}>
                      点击章位即可盖章
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '6px 8px',
                    minHeight: '96px',
                  }}
                >
                  {stops.slice(0, 6).map((s, idx) => (
                    <button
                      key={s.uid}
                      type="button"
                      onClick={() => handleStampClick(s)}
                      title={s.checked ? `已打卡：${s.name}（点击撤销）` : `点击为「${s.name}」盖章`}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        cursor: onToggleStopChecked ? 'pointer' : 'default',
                      }}
                    >
                      <StampSvg
                        poiId={s.poiId}
                        name={s.name}
                        category={s.category}
                        dateText={shortDate}
                        checked={Boolean(s.checked)}
                        rotationDeg={getStampAngle(s.name, idx)}
                        size={stops.length <= 3 ? 88 : 76}
                        inkOverride={STAMP_PALETTE[idx % STAMP_PALETTE.length]}
                        variant={(idx % 3) as 0 | 1 | 2}
                        justStamped={justStampedUid === s.uid}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* 可编辑「今日一句」+ SHANGHAI · 2026 邮戳落款 */}
              <div
                style={{
                  marginTop: '8px',
                  paddingTop: '7px',
                  borderTop: '1px dashed #C7D1C9',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  {editingQuote ? (
                    <input
                      type="text"
                      autoFocus
                      maxLength={32}
                      value={quoteText}
                      onChange={(e) => setQuoteText(e.target.value)}
                      onBlur={() => setEditingQuote(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setEditingQuote(false);
                      }}
                      style={{
                        flex: 1,
                        fontSize: '10px',
                        fontStyle: 'italic',
                        color: '#1F2924',
                        backgroundColor: '#F2EDE1',
                        border: '1px solid #9EB0A6',
                        borderRadius: '6px',
                        padding: '2px 6px',
                        outline: 'none',
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingQuote(true)}
                      title="点击编辑今日一句"
                      style={{
                        flex: 1,
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        fontSize: '10px',
                        fontStyle: 'italic',
                        color: '#4F5E56',
                        fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif',
                        cursor: 'pointer',
                        lineHeight: 1.35,
                      }}
                    >
                      “{quoteText}”
                    </button>
                  )}

                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: '9999px',
                      border: '1.4px solid #B84A39',
                      color: '#B84A39',
                      fontWeight: 800,
                      letterSpacing: '0.1em',
                      fontSize: '8px',
                      transform: 'rotate(-2deg)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    SHANGHAI · {now.getFullYear()}
                  </span>
                </div>

                {/* 右下角抄作业口令路牌标（随 PNG 一起导出） */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                  }}
                >
                  <span
                    style={{
                      fontSize: '8.5px',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontWeight: 700,
                      color: '#1E4D3B',
                      backgroundColor: '#E8F0EC',
                      border: '1px solid #9EB0A6',
                      borderRadius: '5px',
                      padding: '1.5px 7px',
                      letterSpacing: '0.03em',
                    }}
                  >
                    抄作业口令：{shortDisplayCode(shareCode)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* 底部一键操作栏（导出 PNG 时自动隐藏） */}
        <div className="w-[372px] max-w-full flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            {onCheckAllStops && stops.length > 0 && !allChecked ? (
              <button
                type="button"
                onClick={onCheckAllStops}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#B84A39] text-[#FAF7F0] text-[11.5px] font-semibold hover:bg-[#9E3E30] cursor-pointer transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                一键全部盖章
              </button>
            ) : (
              <span className="text-[11px] text-[#CFC8BC]">
                {allChecked ? '✨ 全部印章已集齐，可直接保存分享' : '点击票根上的印章即可单独盖章'}
              </span>
            )}
            <button
              type="button"
              onClick={handleCycleQuote}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/12 text-[#FAF7F0] text-[11px] hover:bg-white/20 cursor-pointer shrink-0"
              title="随机切换今日一句"
            >
              <RefreshCw className="w-3 h-3" />
              换一句
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyXhs}
              className="px-4 py-2.5 rounded-full bg-[#EFEAE0] text-[#1F2924] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-white cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              复制文案
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={exporting}
              className="flex-1 py-2.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[13px] font-semibold flex items-center justify-center gap-2 shadow-lg hover:bg-[#173D2F] disabled:opacity-60 cursor-pointer transition-all"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  生成高清海报中…
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  保存高清票根 PNG
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

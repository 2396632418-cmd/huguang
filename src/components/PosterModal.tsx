import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { CheckCheck, Copy, Download, ImagePlus, Loader2, RefreshCw, Trash2, X } from 'lucide-react';
import { FreehandPath, PoiItem, RouteStop, RouteSummary, TravelMode } from '../types';
import { formatDuration } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';
import { TRANSPORT_META } from '../utils/transport';
import { copyToClipboard, generateWechatGroupCopy } from '../utils/export';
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
type PosterMode = 'share' | 'itinerary';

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

const STAMP_PALETTE = ['#1E4D3B', '#B84A39', '#2B4C7E'];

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

/** 计算带景区中文名、强化防重叠避让的手绘轨迹数据 */
function buildSvgRouteData(stops: RouteStop[], freehandPaths: FreehandPath[]) {
  const allPts = [
    ...stops.map((s) => ({ lat: s.lat, lng: s.lng })),
    ...freehandPaths.flatMap((p) => p.points),
  ];
  if (allPts.length === 0) return null;

  const width = 316;
  const height = 144;
  const padX = 52;
  const padY = 28;

  let minLat = Math.min(...allPts.map((p) => p.lat));
  let maxLat = Math.max(...allPts.map((p) => p.lat));
  let minLng = Math.min(...allPts.map((p) => p.lng));
  let maxLng = Math.max(...allPts.map((p) => p.lng));

  if (maxLat - minLat < 0.005) {
    minLat -= 0.004;
    maxLat += 0.004;
  }
  if (maxLng - minLng < 0.005) {
    minLng -= 0.004;
    maxLng += 0.004;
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
    const labelText = shortStopName(s.name);
    const badgeText =
      idx === 0 && stops.length > 1
        ? '起'
        : idx === stops.length - 1 && stops.length > 1
        ? '终'
        : String(idx + 1);
    const labelW = Math.max(40, labelText.length * 10.6 + 14);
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

  const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const labelH = 17;
  const gap = 4;

  const projectedStops: ProjectedStopLabel[] = basePts.map((p, idx) => {
    const candidates = [
      { dx: 0, dy: idx % 2 === 0 ? -22 : 22 },
      { dx: 0, dy: idx % 2 === 0 ? 22 : -22 },
      { dx: p.labelW / 2 + 13, dy: 0 },
      { dx: -(p.labelW / 2 + 13), dy: 0 },
      { dx: p.labelW / 2 + 10, dy: -20 },
      { dx: -(p.labelW / 2 + 10), dy: -20 },
      { dx: p.labelW / 2 + 10, dy: 20 },
      { dx: -(p.labelW / 2 + 10), dy: 20 },
      { dx: 0, dy: -36 },
      { dx: 0, dy: 36 },
      { dx: p.labelW / 2 + 24, dy: -28 },
      { dx: -(p.labelW / 2 + 24), dy: 28 },
    ];

    let bestX = p.x;
    let bestY = p.y - 22;
    let bestScore = Infinity;

    for (const c of candidates) {
      let cx = p.x + c.dx;
      let cy = p.y + c.dy;
      cx = Math.max(p.labelW / 2 + 4, Math.min(width - p.labelW / 2 - 4, cx));
      cy = Math.max(labelH / 2 + 4, Math.min(height - labelH / 2 - 4, cy));
      const box = {
        x1: cx - p.labelW / 2 - gap,
        y1: cy - labelH / 2 - gap,
        x2: cx + p.labelW / 2 + gap,
        y2: cy + labelH / 2 + gap,
      };

      let penalty = 0;
      for (let j = 0; j < basePts.length; j++) {
        const op = basePts[j];
        if (op.x >= box.x1 - 8 && op.x <= box.x2 + 8 && op.y >= box.y1 - 8 && op.y <= box.y2 + 8) {
          penalty += 260;
        }
      }
      for (const b of placedBoxes) {
        const overlapX = Math.max(0, Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1));
        const overlapY = Math.max(0, Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1));
        if (overlapX > 0 && overlapY > 0) {
          penalty += overlapX * overlapY * 2 + 320;
        }
      }
      penalty += Math.hypot(cx - p.x, cy - p.y) * 0.25;

      if (penalty < bestScore) {
        bestScore = penalty;
        bestX = cx;
        bestY = cy;
      }
    }

    placedBoxes.push({
      x1: bestX - p.labelW / 2 - gap,
      y1: bestY - labelH / 2 - gap,
      x2: bestX + p.labelW / 2 + gap,
      y2: bestY + labelH / 2 + gap,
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
  const [mode, setMode] = useState<PosterMode>('share');
  const [weatherIdx, setWeatherIdx] = useState(0);
  const [companionIdx, setCompanionIdx] = useState(0);
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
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
  const ticketCostNum = timeline ? Math.round(timeline.totalTicketCost) : 0;
  const transportCostNum = timeline ? Math.round(timeline.totalTransportCost) : 0;
  const totalCostDisplay = timeline
    ? Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1))
    : summary.effectiveCost;
  const totalCostText = Number.isInteger(totalCostDisplay)
    ? String(totalCostDisplay)
    : totalCostDisplay.toFixed(1);

  const costDetailLabel = useMemo(() => {
    if (!timeline) return '总花费';
    if (ticketCostNum > 0 && transportCostNum > 0) {
      return `门票¥${ticketCostNum}+交通¥${transportCostNum}`;
    }
    if (transportCostNum > 0 && ticketCostNum === 0) {
      return `交通 ¥${transportCostNum}`;
    }
    if (ticketCostNum > 0 && transportCostNum === 0) {
      return `门票 ¥${ticketCostNum}`;
    }
    return '免费';
  }, [timeline, ticketCostNum, transportCostNum]);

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
    setQuoteText(DEFAULT_QUOTES[(idx + 1) % DEFAULT_QUOTES.length]);
  };

  const handleUploadPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedPhotos((prev) => [...prev, reader.result as string].slice(0, 3));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleDownload = async () => {
    if (!posterRef.current || exporting) return;
    setEditingQuote(false);
    setExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 60));
      const canvas = await html2canvas(posterRef.current, {
        scale: mode === 'itinerary' ? 2 : 3,
        backgroundColor: mode === 'itinerary' ? '#FAF7F0' : '#24201C',
        useCORS: true,
        logging: false,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      const suffix = mode === 'share' ? '分享长图' : '行程长图';
      a.download = `${(title || '沪逛漫游').replace(/[\\/:*?"<>|\s]+/g, '-')}-${suffix}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onSuccess(`${suffix}已保存为高清 PNG`);
    } catch (err) {
      console.error('Poster export failed:', err);
      onSuccess('海报生成遇到问题，请重试');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyText = async () => {
    if (mode === 'itinerary' && timeline) {
      const startLabel = timeline.entries[0]?.arriveText || '09:30';
      const text = generateWechatGroupCopy(title, startLabel, timeline, summary, travelMode);
      const ok = await copyToClipboard(text);
      onSuccess(ok ? '已复制行程文字版！' : '复制失败，请检查剪贴板权限');
      return;
    }
    const stopChain = stops.map((s) => shortStopName(s.name)).join(' → ');
    const lines = [
      `🎫 ${title || '今日上海漫游'}｜${currentWeather.emoji}${currentWeather.label} · ${currentCompanion.label}`,
      '',
      `“${quoteText}”`,
      '',
      `📍 路线：${stopChain}`,
      `📏 总里程：${summary.totalDistanceKm} km`,
      `⏱ 预计耗时：${formatDuration(totalMinutesDisplay)}（${TRANSPORT_META[travelMode].emoji} ${TRANSPORT_META[travelMode].label}）`,
      `💰 预计花费：¥${totalCostText}（${costDetailLabel}）`,
      `💮 今日盖章：${checkedCount}/${stops.length}${allChecked ? '（已集齐✨）' : ''}`,
      '',
      `👉 打开「沪逛」输入口令 ${shareCode} 一键get同款路线！`,
      '#上海citywalk #上海周末去哪儿 #避开人潮 #本地人推荐 #沪逛',
    ];
    const ok = await copyToClipboard(lines.join('\n'));
    onSuccess(ok ? '已复制分享文案！' : '复制失败，请检查剪贴板权限');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-enter"
      style={{ backgroundColor: 'rgba(26, 23, 20, 0.78)', backdropFilter: 'blur(7px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[404px] flex flex-col items-center gap-3 my-auto card-pop-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部操作条：仅保留「分享长图」与「保存行程」两种模式 */}
        <div className="w-[376px] max-w-full flex items-center justify-between gap-2 text-[#FAF7F0] px-0.5">
          <div className="flex items-center p-0.5 rounded-full bg-white/12 border border-white/18 shrink-0">
            {(
              [
                { key: 'share' as PosterMode, label: '分享长图' },
                { key: 'itinerary' as PosterMode, label: '保存行程' },
              ]
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setMode(item.key)}
                className={`px-3.5 py-1 rounded-full text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mode === item.key
                    ? 'bg-[#FAF7F0] text-[#1E4D3B]'
                    : 'text-[#E7E2D8] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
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

        {/* ===== 模式 1：分享长图（复古票根版式 + 可选照片带） ===== */}
        {mode === 'share' ? (
          <div
            ref={posterRef}
            style={{
              width: '376px',
              minHeight: '496px',
              backgroundColor: '#24201C',
              padding: '12px',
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
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '9px', letterSpacing: '0.13em', color: '#1E4D3B', fontWeight: 800 }}>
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
                      }}
                    >
                      漫游纪念票
                    </span>
                  </div>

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

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '8px', marginTop: '7px' }}>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: '20px',
                      fontWeight: 800,
                      color: '#1F2924',
                      fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif',
                      lineHeight: 1.2,
                    }}
                  >
                    {title || '上海专属漫游路线'}
                  </h2>
                  <span style={{ fontSize: '8px', fontFamily: 'ui-monospace, monospace', color: '#5C6B63', whiteSpace: 'nowrap', paddingBottom: '2px' }}>
                    {serialNo}
                  </span>
                </div>

                <div style={{ marginTop: '5px', fontSize: '10px', color: '#4F5E56', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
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

              {/* 可选照片带：用户上传了才显示，未上传不留任何占位 */}
              {uploadedPhotos.length > 0 && (
                <div
                  style={{
                    padding: '10px 14px 2px',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: '8px',
                    backgroundColor: '#FAF7F0',
                  }}
                >
                  {uploadedPhotos.map((src, i) => (
                    <div
                      key={`up-${i}`}
                      style={{
                        flex: 1,
                        backgroundColor: '#FFFFFF',
                        padding: '3px 3px 6px',
                        borderRadius: '5px',
                        border: '1px solid #D9D2C4',
                        transform: i % 2 === 0 ? 'rotate(-1.2deg)' : 'rotate(1.2deg)',
                      }}
                    >
                      <img
                        src={src}
                        alt={`照片${i + 1}`}
                        style={{
                          width: '100%',
                          height: uploadedPhotos.length === 1 ? '104px' : '72px',
                          objectFit: 'cover',
                          borderRadius: '3px',
                          display: 'block',
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 中部：手绘轨迹图（防重叠中文标签）+ 三栏指标 */}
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
                      style={{ width: '100%', height: uploadedPhotos.length > 0 ? '118px' : '136px', display: 'block' }}
                    >
                      <defs>
                        <pattern id="sh-grid" width="16" height="16" patternUnits="userSpaceOnUse">
                          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#E1E8E2" strokeWidth="0.7" />
                        </pattern>
                      </defs>
                      <rect x="0" y="0" width={svgData.width} height={svgData.height} fill="url(#sh-grid)" />
                      <circle cx="52" cy="24" r="38" fill="#E3EDE6" opacity="0.55" />
                      <circle cx="268" cy="116" r="44" fill="#EAE3D3" opacity="0.5" />
                      <text x={svgData.width - 7} y={svgData.height - 6} textAnchor="end" fontSize="7" fontWeight="700" letterSpacing="1.4" fill="#B5C4BA">
                        SHANGHAI ROUTE MAP
                      </text>

                      {svgData.freehandDList.map((d, i) => (
                        <path key={`fh-${i}`} d={d} fill="none" stroke="#5B7C99" strokeWidth="2" strokeDasharray="3.5 3.5" strokeLinecap="round" />
                      ))}
                      {svgData.stopPathD && (
                        <path d={svgData.stopPathD} fill="none" stroke="#1E4D3B" strokeWidth="2.3" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />
                      )}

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
                          <text x={p.labelX} y={p.labelY + 3.4} textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#1F2924">
                            {p.labelText}
                          </text>
                          <circle cx={p.x} cy={p.y} r="8.2" fill={p.isEnd ? '#B84A39' : '#1E4D3B'} stroke="#FAF7F0" strokeWidth="1.8" />
                          <text x={p.x} y={p.y + 3} textAnchor="middle" fontSize="7.8" fontWeight="800" fill="#FAF7F0">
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

                {/* 三栏等宽指标卡：预计耗时 + 总花费与明细 */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '7px' }}>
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
                    <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>预计耗时</div>
                  </div>
                  <div style={{ textAlign: 'center', padding: '5px 4px', backgroundColor: '#F2EDE1', borderRadius: '8px', border: '1px solid #E1D9C9' }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#B84A39', fontVariantNumeric: 'tabular-nums' }}>
                      ¥{totalCostText}
                    </div>
                    <div style={{ fontSize: '8px', color: '#5C6B63', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {costDetailLabel}
                    </div>
                  </div>
                </div>
              </div>

              {/* 两侧撕票缺口 + 虚线 */}
              <div style={{ position: 'relative', height: '18px', display: 'flex', alignItems: 'center' }}>
                <div style={{ position: 'absolute', left: '-9px', width: '18px', height: '18px', borderRadius: '9999px', backgroundColor: '#24201C', border: '1.5px solid #1E4D3B' }} />
                <div style={{ width: '100%', borderTop: '1.5px dashed #9EB0A6', margin: '0 14px' }} />
                <div style={{ position: 'absolute', right: '-9px', width: '18px', height: '18px', borderRadius: '9999px', backgroundColor: '#24201C', border: '1.5px solid #1E4D3B' }} />
              </div>

              {/* 底部印章墙 + 今日一句 + 口令 */}
              <div style={{ padding: '2px 14px 12px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: '9px', fontWeight: 800, letterSpacing: '0.13em', color: '#1E4D3B', marginBottom: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>STAMPS · 今日印章墙</span>
                    {allChecked ? (
                      <span style={{ color: '#FAF7F0', backgroundColor: '#B84A39', padding: '1.5px 7px', borderRadius: '4px', fontSize: '8.5px', fontWeight: 700, transform: 'rotate(-2deg)' }}>
                        今日集齐
                      </span>
                    ) : (
                      <span style={{ fontWeight: 500, color: '#5C6B63', fontSize: '8.5px' }}>
                        与行程打卡实时同步
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '6px 8px', minHeight: '92px' }}>
                    {stops.slice(0, 6).map((s, idx) => (
                      <button
                        key={s.uid}
                        type="button"
                        onClick={() => handleStampClick(s)}
                        title={s.checked ? `已打卡：${s.name}（点击撤销）` : `点击为「${s.name}」盖章`}
                        style={{ background: 'transparent', border: 'none', padding: 0, cursor: onToggleStopChecked ? 'pointer' : 'default' }}
                      >
                        <StampSvg
                          poiId={s.poiId}
                          name={s.name}
                          category={s.category}
                          dateText={shortDate}
                          checked={Boolean(s.checked)}
                          rotationDeg={getStampAngle(s.name, idx)}
                          size={stops.length <= 3 ? 86 : 74}
                          inkOverride={STAMP_PALETTE[idx % STAMP_PALETTE.length]}
                          variant={(idx % 3) as 0 | 1 | 2}
                          justStamped={justStampedUid === s.uid}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: '8px', paddingTop: '7px', borderTop: '1px dashed #C7D1C9', display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
                        style={{ flex: 1, fontSize: '10px', fontStyle: 'italic', color: '#1F2924', backgroundColor: '#F2EDE1', border: '1px solid #9EB0A6', borderRadius: '6px', padding: '2px 6px', outline: 'none' }}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingQuote(true)}
                        title="点击编辑今日一句"
                        style={{ flex: 1, textAlign: 'left', background: 'transparent', border: 'none', padding: 0, fontSize: '10px', fontStyle: 'italic', color: '#4F5E56', fontFamily: '"Noto Serif SC", Georgia, serif', cursor: 'pointer', lineHeight: 1.35 }}
                      >
                        “{quoteText}”
                      </button>
                    )}

                    <span style={{ padding: '2px 7px', borderRadius: '9999px', border: '1.4px solid #B84A39', color: '#B84A39', fontWeight: 800, letterSpacing: '0.1em', fontSize: '8px', transform: 'rotate(-2deg)', whiteSpace: 'nowrap' }}>
                      SHANGHAI · {now.getFullYear()}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '8.5px', fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#1E4D3B', backgroundColor: '#E8F0EC', border: '1px solid #9EB0A6', borderRadius: '5px', padding: '1.5px 7px' }}>
                      抄作业口令：{shortDisplayCode(shareCode)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ===== 模式 2：保存行程（紧凑行程长图：压缩顶栏 + 印章图标替代破图 + 显式午餐时段） ===== */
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
            {/* 1. 紧凑墨绿头栏（无大片空洞空白） */}
            <div style={{ backgroundColor: '#1E4D3B', color: '#FAF7F0', padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                <span style={{ fontSize: '9.5px', fontWeight: 800, letterSpacing: '0.12em', color: '#E8C98D' }}>
                  沪逛 HUGUANG · 行程单
                </span>
                <span style={{ fontSize: '9.5px', color: '#DCE6E0' }}>
                  {currentWeather.emoji} {currentWeather.label} · {dateLabel}
                </span>
              </div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#FFFFFF', lineHeight: 1.25 }}>
                {title || '上海专属漫游路线'}
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '10.5px', color: '#DCE6E0', lineHeight: 1.35 }}>
                “{quoteText}”
              </p>
            </div>

            {/* 三栏指标 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', padding: '10px 14px 4px' }}>
              <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '5px 4px', textAlign: 'center', border: '1px solid #E1D9C9' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#1E4D3B' }}>{summary.totalDistanceKm} km</div>
                <div style={{ fontSize: '9px', color: '#5C6B63' }}>总里程</div>
              </div>
              <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '5px 4px', textAlign: 'center', border: '1px solid #E1D9C9' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#1F2924', lineHeight: '19px' }}>{formatDuration(totalMinutesDisplay)}</div>
                <div style={{ fontSize: '9px', color: '#5C6B63' }}>预计耗时</div>
              </div>
              <div style={{ backgroundColor: '#F2EDE1', borderRadius: '8px', padding: '5px 4px', textAlign: 'center', border: '1px solid #E1D9C9' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#B84A39' }}>¥{totalCostText}</div>
                <div style={{ fontSize: '8.5px', color: '#5C6B63' }}>{costDetailLabel}</div>
              </div>
            </div>

            {/* 2. 垂直时间轴（印章图标替代破图 + 显式午餐时段） */}
            <div style={{ padding: '6px 14px 10px' }}>
              {(timeline?.entries ?? []).map((entry, idx) => {
                const poi = allPois.find((p) => p.id === entry.stop.poiId);
                const needRes = requiresReservation(entry.stop.name);
                const monClosed = isMondayToday() && isMondayClosedName(entry.stop.name);
                return (
                  <div key={`itn-${entry.stop.uid}`}>
                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        alignItems: 'center',
                        backgroundColor: '#FFFFFF',
                        borderRadius: '10px',
                        border: '1px solid #DCE3DE',
                        padding: '7px 9px',
                      }}
                    >
                      <div style={{ width: '21px', height: '21px', borderRadius: '9999px', backgroundColor: '#1E4D3B', color: '#FAF7F0', fontSize: '10.5px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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
                          {entry.arriveText} - {entry.leaveText} · 停留 {entry.stop.stayMinutes} 分 · {entry.stop.cost > 0 ? `¥${entry.stop.cost}` : '免费'}
                        </div>
                        <div style={{ fontSize: '9.5px', color: '#5C6B63', marginTop: '1px', lineHeight: 1.3 }}>
                          {poi?.shortComment || entry.stop.note || entry.stop.district}
                        </div>
                      </div>
                      {/* 右侧迷你印章图标（彻底杜绝破图） */}
                      <div style={{ flexShrink: 0 }}>
                        <StampSvg
                          poiId={entry.stop.poiId}
                          name={entry.stop.name}
                          category={entry.stop.category}
                          dateText={shortDate}
                          checked={Boolean(entry.stop.checked)}
                          rotationDeg={getStampAngle(entry.stop.name, idx)}
                          size={44}
                          inkOverride={STAMP_PALETTE[idx % STAMP_PALETTE.length]}
                          variant={(idx % 3) as 0 | 1 | 2}
                        />
                      </div>
                    </div>

                    {/* 显式午餐 / 歇脚时段 */}
                    {entry.insertLunchAfter && entry.lunchStartText && entry.lunchEndText && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: '5px 0 5px 12px', padding: '4px 9px', borderRadius: '8px', backgroundColor: '#FBF4E4', border: '1px solid rgba(200,155,84,0.45)', fontSize: '10px', color: '#7D5E24', fontWeight: 600 }}>
                        <span>🍜 午餐 / 歇脚（60 分钟）</span>
                        <span style={{ marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>
                          {entry.lunchStartText} - {entry.lunchEndText}
                        </span>
                      </div>
                    )}

                    {entry.segmentAfter && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0 4px 18px', fontSize: '9.5px', color: entry.segmentAfter.crossRiver ? '#9E4E20' : '#4F5E56', fontWeight: entry.segmentAfter.crossRiver ? 700 : 500 }}>
                        <div style={{ width: '2px', height: '12px', backgroundColor: entry.segmentAfter.crossRiver ? '#C89B54' : '#9EB0A6', borderRadius: '9999px' }} />
                        <span>
                          {entry.segmentAfter.modeLabel} 约 {entry.segmentAfter.km} km · {entry.segmentAfter.minutes} 分钟 · {entry.segmentAfter.costText}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 3. 底部尾栏 */}
            <div style={{ backgroundColor: '#1E4D3B', color: '#FAF7F0', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.06em' }}>沪逛 HUGUANG</div>
                <div style={{ fontSize: '9px', color: '#DCE6E0', marginTop: '1px' }}>
                  避开周一闭馆 · 需预约场馆请提前约票
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '8.5px', color: '#DCE6E0' }}>打开「沪逛」抄作业</div>
                <div style={{ fontSize: '10.5px', fontWeight: 800, fontFamily: 'ui-monospace, monospace', backgroundColor: '#FAF7F0', color: '#1E4D3B', padding: '1.5px 8px', borderRadius: '5px', marginTop: '2px' }}>
                  {shortDisplayCode(shareCode)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 底部操作栏：按模式区分按钮 */}
        <div className="w-[376px] max-w-full flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
            {mode === 'share' ? (
              <div className="flex items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[#FAF7F0] text-[11px] font-semibold cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  上传照片 ({uploadedPhotos.length}/3)
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handleUploadPhotos} />
                </label>
                {uploadedPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUploadedPhotos([])}
                    className="p-1.5 rounded-full bg-white/12 hover:bg-[#B84A39]/70 text-[#FAF7F0] cursor-pointer"
                    title="清空照片"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
                {onCheckAllStops && stops.length > 0 && !allChecked && (
                  <button
                    type="button"
                    onClick={onCheckAllStops}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#B84A39] text-[#FAF7F0] text-[11px] font-semibold hover:bg-[#9E3E30] cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    全部盖章
                  </button>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-[#CFC8BC]">
                行程单已包含时间轴、午餐时段与印章状态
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
              onClick={handleCopyText}
              className="px-4 py-2.5 rounded-full bg-[#EFEAE0] text-[#1F2924] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-white cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {mode === 'share' ? '复制文案' : '复制行程文字'}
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
                  生成高清长图中…
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  {mode === 'share' ? '保存分享长图 PNG' : '保存行程长图 PNG'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

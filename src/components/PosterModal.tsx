import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { Copy, Download, Loader2, RefreshCw, X } from 'lucide-react';
import { FreehandPath, PoiItem, RouteStop, RouteSummary, TravelMode } from '../types';
import { formatDuration } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';
import { TRANSPORT_META } from '../utils/transport';
import { copyToClipboard, generateWechatGroupCopy } from '../utils/export';
import { encodeRouteCode, shortDisplayCode } from '../utils/routeShare';
import { isMondayClosedName, isMondayToday, requiresReservation } from '../utils/alerts';
import { StampSvg } from './StampSvg';
import {
  encodeAssetPath,
  JOURNAL_PLACEHOLDER_COLORS,
  SHOW_UNVERIFIED_PHOTOS,
} from './PoiImage';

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
type PosterMode = 'share' | 'itinerary';

const WEATHER_OPTIONS: Array<{ key: WeatherKey; emoji: string; label: string }> = [
  { key: 'sunny', emoji: '☀️', label: '晴' },
  { key: 'cloudy', emoji: '☁️', label: '阴' },
  { key: 'rainy', emoji: '🌧️', label: '雨' },
  { key: 'sunset', emoji: '🌇', label: '落日' },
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

interface StopThumbOrStampProps {
  poi?: PoiItem;
  stop: RouteStop;
  idx: number;
  shortDate: string;
}

/** 分享长图右侧位：合规模式下统一渲染「主题色 + 票根虚线纹理 + 地点名」手账小卡（不请求未核实实拍图） */
const StopThumbOrStamp: React.FC<StopThumbOrStampProps> = ({ poi, stop, idx, shortDate }) => {
  const [failed, setFailed] = useState(false);
  const allowRealPhoto = SHOW_UNVERIFIED_PHOTOS && Boolean(poi?.imageUrl);
  const src = allowRealPhoto && poi?.imageUrl ? encodeAssetPath(poi.imageUrl) : '';

  if (!allowRealPhoto) {
    const bgColor = JOURNAL_PLACEHOLDER_COLORS[stop.category] || '#5B7C99';
    const fullName = stop.name.replace(/（.*?）/g, '').replace(/\s*&\s*.*$/, '').trim() || stop.name;
    return (
      <div
        style={{
          width: '66px',
          minHeight: '48px',
          borderRadius: '8px',
          backgroundColor: bgColor,
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.16) 0.75px, transparent 0.75px), linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(0,0,0,0.14) 100%)',
          backgroundSize: '8px 8px, 100% 100%',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px 5px',
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: '3px',
            borderRadius: '5px',
            border: '1px dashed rgba(250, 247, 240, 0.4)',
            pointerEvents: 'none',
          }}
        />
        <span
          style={{
            fontSize: fullName.length >= 8 ? '7.5px' : fullName.length >= 5 ? '8.5px' : '9.5px',
            fontWeight: 800,
            color: '#FAF7F0',
            lineHeight: 1.2,
            textAlign: 'center',
            wordBreak: 'break-word',
            position: 'relative',
            maxWidth: '56px',
          }}
        >
          {fullName}
        </span>
        <span
          style={{
            fontSize: '6.5px',
            fontFamily: 'ui-monospace, monospace',
            color: 'rgba(250,247,240,0.78)',
            letterSpacing: '0.1em',
            marginTop: '2px',
            position: 'relative',
          }}
        >
          {shortDate}
        </span>
      </div>
    );
  }

  if (!src || failed) {
    return (
      <StampSvg
        poiId={stop.poiId}
        name={stop.name}
        category={stop.category}
        dateText={shortDate}
        checked={Boolean(stop.checked)}
        rotationDeg={getStampAngle(stop.name, idx)}
        size={46}
        inkOverride={STAMP_PALETTE[idx % STAMP_PALETTE.length]}
        variant={(idx % 3) as 0 | 1 | 2}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="eager"
      decoding="sync"
      crossOrigin="anonymous"
      onError={() => setFailed(true)}
      style={{
        width: '60px',
        height: '48px',
        borderRadius: '8px',
        objectFit: 'cover',
        display: 'block',
        border: '1px solid #DCE3DE',
      }}
    />
  );
};

export const PosterModal: React.FC<PosterModalProps> = ({
  open,
  onClose,
  title,
  stops,
  summary,
  timeline,
  allPois = [],
  travelMode,
  onSuccess,
}) => {
  const posterRef = useRef<HTMLDivElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [mode, setMode] = useState<PosterMode>('share');
  const [weatherIdx, setWeatherIdx] = useState(0);
  const [quoteText, setQuoteText] = useState(DEFAULT_QUOTES[0]);

  const now = useMemo(() => new Date(), []);
  const dateLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const shortDate = `${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const shareCode = useMemo(
    () => encodeRouteCode(stops, travelMode, allPois),
    [stops, travelMode, allPois]
  );

  const currentWeather = WEATHER_OPTIONS[weatherIdx];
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
    if (!timeline) return '预计花费';
    if (ticketCostNum > 0 && transportCostNum > 0) {
      return `门票¥${ticketCostNum}+交通¥${transportCostNum}`;
    }
    if (transportCostNum > 0 && ticketCostNum === 0) {
      return `交通费`;
    }
    if (ticketCostNum > 0 && transportCostNum === 0) {
      return `门票费`;
    }
    return '免费';
  }, [timeline, ticketCostNum, transportCostNum]);

  if (!open) return null;

  const handleCycleQuote = () => {
    const idx = DEFAULT_QUOTES.indexOf(quoteText);
    setQuoteText(DEFAULT_QUOTES[(idx + 1) % DEFAULT_QUOTES.length]);
  };

  const handleDownload = async () => {
    if (!posterRef.current || exporting) return;
    setExporting(true);
    try {
      // 等待图片解码完成，确保 html2canvas 把每站实拍图完整绘制进 PNG
      const imgs = Array.from(posterRef.current.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              })
        )
      );
      await new Promise((r) => setTimeout(r, 60));

      const canvas = await html2canvas(posterRef.current, {
        scale: 2,
        backgroundColor: '#FAF7F0',
        useCORS: true,
        allowTaint: false,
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
      `🗺️ ${title || '今日上海漫游'}｜${currentWeather.emoji}${currentWeather.label} · ${dateLabel}`,
      '',
      `“${quoteText}”`,
      '',
      `📍 路线：${stopChain}`,
      `📏 总里程：${summary.totalDistanceKm} km`,
      `⏱ 预计耗时：${formatDuration(totalMinutesDisplay)}（${TRANSPORT_META[travelMode].emoji} ${TRANSPORT_META[travelMode].label}）`,
      `💰 预计花费：¥${totalCostText}${ticketCostNum > 0 || transportCostNum > 0 ? `（${costDetailLabel}）` : ''}`,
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
        className="w-full max-w-[412px] flex flex-col items-center gap-3 my-auto card-pop-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部切换栏：仅保留「分享长图」（景区实拍图版）与「保存行程」（印章版） */}
        <div className="w-[390px] max-w-full flex items-center justify-between gap-2 text-[#FAF7F0] px-0.5">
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

        {/* ===== 统一纵向时间轴行程单（「分享长图」右侧为景区实拍图，「保存行程」右侧为印章） ===== */}
        <div
          ref={posterRef}
          style={{
            width: '390px',
            maxWidth: '100%',
            backgroundColor: '#FAF7F0',
            borderRadius: '18px',
            overflow: 'hidden',
            border: '1.5px solid #1E4D3B',
            fontFamily: '"Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif',
            color: '#1F2924',
            boxSizing: 'border-box',
          }}
        >
          {/* 1. 顶部深绿头图区 */}
          <div style={{ backgroundColor: '#1E4D3B', color: '#FAF7F0', padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
              <span style={{ fontSize: '9.5px', fontWeight: 800, letterSpacing: '0.12em', color: '#E8C98D' }}>
                沪逛 HUGUANG · 行程单
              </span>
              <button
                type="button"
                onClick={() => setWeatherIdx((i) => (i + 1) % WEATHER_OPTIONS.length)}
                title="点击切换天气"
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  fontSize: '9.5px',
                  color: '#DCE6E0',
                  cursor: 'pointer',
                }}
              >
                {currentWeather.emoji} {currentWeather.label} · {dateLabel}
              </button>
            </div>
            <h2 style={{ margin: 0, fontSize: '18.5px', fontWeight: 900, color: '#FFFFFF', lineHeight: 1.25 }}>
              {title || '上海专属漫游路线'}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '10.5px', color: '#DCE6E0', lineHeight: 1.35 }}>
              “{quoteText}”
            </p>
          </div>

          {/* 2. 三栏数据：总里程、预计耗时、交通费/总花费 */}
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

          {/* 3. 主体纵向时间轴卡片 */}
          <div style={{ padding: '6px 14px 10px' }}>
            {(timeline?.entries ?? []).map((entry, idx) => {
              const poi = allPois.find((p) => p.id === entry.stop.poiId);
              const needRes = requiresReservation(entry.stop.name);
              const monClosed = isMondayToday() && isMondayClosedName(entry.stop.name);
              return (
                <div key={`poster-stop-${entry.stop.uid}`}>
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
                    {/* 左侧序号圆点 */}
                    <div
                      style={{
                        width: '21px',
                        height: '21px',
                        borderRadius: '9999px',
                        backgroundColor: '#1E4D3B',
                        color: '#FAF7F0',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {entry.index + 1}
                    </div>

                    {/* 中间站名、起止时间、停留时长、门票、简介 */}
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

                    {/* 右侧媒体：「分享长图」用景区实拍图（失败回退印章），「保存行程」用印章 */}
                    <div style={{ flexShrink: 0 }}>
                      {mode === 'share' ? (
                        <StopThumbOrStamp
                          poi={poi}
                          stop={entry.stop}
                          idx={idx}
                          shortDate={shortDate}
                        />
                      ) : (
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
                      )}
                    </div>
                  </div>

                  {/* 午餐时段单独一行 */}
                  {entry.insertLunchAfter && entry.lunchStartText && entry.lunchEndText && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        margin: '5px 0 5px 12px',
                        padding: '4px 9px',
                        borderRadius: '8px',
                        backgroundColor: '#FBF4E4',
                        border: '1px solid rgba(200,155,84,0.45)',
                        fontSize: '10px',
                        color: '#7D5E24',
                        fontWeight: 600,
                      }}
                    >
                      <span>🍜 午餐 / 歇脚（60 分钟）</span>
                      <span style={{ marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>
                        {entry.lunchStartText} - {entry.lunchEndText}
                      </span>
                    </div>
                  )}

                  {/* 站间交通：步行或轮渡/地铁距离、分钟、费用 */}
                  {entry.segmentAfter && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '4px 0 4px 18px',
                        fontSize: '9.5px',
                        color: entry.segmentAfter.crossRiver ? '#9E4E20' : '#4F5E56',
                        fontWeight: entry.segmentAfter.crossRiver ? 700 : 500,
                      }}
                    >
                      <div
                        style={{
                          width: '2px',
                          height: '12px',
                          backgroundColor: entry.segmentAfter.crossRiver ? '#C89B54' : '#9EB0A6',
                          borderRadius: '9999px',
                        }}
                      />
                      <span>
                        {entry.segmentAfter.modeLabel} 约 {entry.segmentAfter.km} km · {entry.segmentAfter.minutes} 分钟 · {entry.segmentAfter.costText}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 4. 底部深绿页脚：左品牌右抄作业口令 */}
          <div style={{ backgroundColor: '#1E4D3B', color: '#FAF7F0', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.06em' }}>沪逛 HUGUANG</div>
              <div style={{ fontSize: '9px', color: '#DCE6E0', marginTop: '1px' }}>
                避开周一闭馆 · 需预约场馆请提前约票
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '8.5px', color: '#DCE6E0' }}>打开「沪逛」抄作业</div>
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 800,
                  fontFamily: 'ui-monospace, monospace',
                  backgroundColor: '#FAF7F0',
                  color: '#1E4D3B',
                  padding: '1.5px 8px',
                  borderRadius: '5px',
                  marginTop: '2px',
                }}
              >
                {shortDisplayCode(shareCode)}
              </div>
            </div>
          </div>
        </div>

        {/* 底部操作栏：保留保存 PNG 与复制文案 */}
        <div className="w-[390px] max-w-full flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[11px] text-[#CFC8BC]">
              {mode === 'share'
                ? '右侧为分类主题色票根卡（合规手账风）'
                : '右侧展示站点印章状态（与行程打卡同步）'}
            </span>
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

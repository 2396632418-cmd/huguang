import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Footprints,
  GripVertical,
  Heart,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  MapPinPlus,
  MoreHorizontal,
  Navigation,
  PenTool,
  Plus,
  RotateCcw,
  Route,
  Sparkles,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_META,
  CUSTOM_KIND_META,
  LatLng,
  PoiItem,
  PresetRoute,
  RouteStop,
  RouteSummary,
  StopCategory,
  TravelMode,
} from '../types';
import { formatDuration, haversineKm } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';
import { buildRouteLinks, buildSinglePoiLinks } from '../utils/mapLinks';
import { buildAmapNavUrl } from '../utils/openAmap';
import { isMondayClosedRoute, isMondayToday, requiresReservation } from '../utils/alerts';
import { TRANSPORT_META, TRANSPORT_OPTIONS } from '../utils/transport';
import {
  getRouteTagline,
  RECOMMENDED_ROUTES,
  ROUTE_CATEGORY_META,
  ROUTE_CATEGORY_ORDER,
  RouteCategory,
} from '../data/recommendedRoutes';
import { ALL_POIS } from '../data/pois';
import {
  computeRouteSummary,
  formatDurationRange,
  getRouteCoverImage,
  toPresetRoute,
} from '../utils/routeMatcher';
import { PoiImage } from './PoiImage';
import { DesktopRouteSidebar } from './DesktopRouteSidebar';

const ALL_POI_IMAGE_MAP = new Map<string, string>();
ALL_POIS.forEach((p) => {
  if (p.imageUrl) ALL_POI_IMAGE_MAP.set(p.id, p.imageUrl);
});

function toShortStationName(name: string): string {
  const clean = name.replace(/[（(].*?[）)]/g, '').trim();
  const roadMatch = /^(.{2,4}?(?:路|街|大道|广场))/.exec(clean);
  if (roadMatch) return `${roadMatch[1]}站`;
  return `${clean.slice(0, 4)}站`;
}

function getMetroGuide(fromStop: RouteStop, toStop: RouteStop, km: number, crossRiver: boolean) {
  const stationCount = Math.max(1, Math.min(12, Math.round(km / 1.15)));
  const walkToMin = Math.max(3, Math.min(8, Math.round(km * 0.9 + 3)));
  const district = fromStop.district || toStop.district || '';
  let lineNum = '1';
  let lineColor = '#E4002B';
  if (crossRiver || district.includes('浦东')) {
    lineNum = '2';
    lineColor = '#69B33C';
  } else if (district.includes('虹口')) {
    lineNum = '8';
    lineColor = '#009EDB';
  } else if (district.includes('徐汇')) {
    lineNum = '10';
    lineColor = '#C1A7E2';
  } else if (district.includes('静安')) {
    lineNum = '7';
    lineColor = '#F37021';
  }
  return {
    lineNum,
    lineColor,
    stationCount,
    walkToMin,
    fromStation: fromStop.name.includes('鲁迅') ? '虹口足球场站' : toShortStationName(fromStop.name),
    toStation: toStop.name.includes('1933') ? '海伦路站' : toShortStationName(toStop.name),
  };
}

interface RoutePanelProps {
  routeTitle: string;
  onRouteTitleChange: (title: string) => void;
  stops: RouteStop[];
  summary: RouteSummary;
  timeline: ItineraryTimeline;
  startTime: string;
  onStartTimeChange: (time: string) => void;
  includeLunch: boolean;
  onToggleLunch: () => void;
  onOptimizeOrder: () => void;
  travelMode: TravelMode;
  manualTotalCost: number | null;
  onManualTotalCostChange: (val: number | null) => void;
  onModeChange: (mode: TravelMode) => void;
  filteredPois: PoiItem[];
  favoriteIds: string[];
  presetRoutes: PresetRoute[];
  userLocation: LatLng | null;
  sortByDistance: boolean;
  onToggleSortByDistance: () => void;
  onRequestLocate: () => void;
  isDrawMode: boolean;
  isAddPinMode: boolean;
  onToggleDrawMode: () => void;
  onToggleAddPinMode: () => void;
  freehandCount: number;
  onClearFreehand: () => void;
  onAddPoiToRoute: (poi: PoiItem) => void;
  onRemovePoiFromRouteList: (poi: PoiItem) => void;
  onRemoveStop: (uid: string) => void;
  onToggleStopChecked: (uid: string) => void;
  onSetStopAsStart: (uid: string) => void;
  onSetStopAsEnd: (uid: string) => void;
  onMoveStop: (index: number, direction: -1 | 1) => void;
  onReorderStops: (fromIndex: number, toIndex: number) => void;
  onUpdateStop: (uid: string, patch: Partial<RouteStop>) => void;
  onImportPreset: (preset: PresetRoute) => void;
  onImportByCode?: (codeInput: string) => void;
  onSelectPoi: (poi: PoiItem) => void;
  onDeleteCustomPoi: (poiId: string) => void;
  onToggleFavorite: (poiId: string) => void;
  onClearRoute: () => void;
  onOpenPoster: () => void;
  onCopyCopywriting: () => void;
  onCopyWechatCopy?: () => void;
  onExportGpx: () => void;
  onExportJson: () => void;
  onFocusStop: (stop: RouteStop) => void;
  onMobileSheetOpenChange?: (isOpen: boolean) => void;
}

type PanelTab = 'route' | 'discover' | 'presets';

export const RoutePanel: React.FC<RoutePanelProps> = ({
  routeTitle,
  onRouteTitleChange,
  stops,
  summary,
  timeline,
  startTime,
  onStartTimeChange,
  includeLunch,
  onToggleLunch,
  onOptimizeOrder,
  travelMode,
  manualTotalCost,
  onManualTotalCostChange,
  onModeChange,
  filteredPois,
  favoriteIds,
  presetRoutes,
  userLocation,
  sortByDistance,
  onToggleSortByDistance,
  onRequestLocate,
  isDrawMode,
  isAddPinMode,
  onToggleDrawMode,
  onToggleAddPinMode,
  freehandCount,
  onClearFreehand,
  onAddPoiToRoute,
  onRemovePoiFromRouteList,
  onRemoveStop,
  onToggleStopChecked,
  onSetStopAsStart,
  onSetStopAsEnd,
  onMoveStop,
  onReorderStops,
  onUpdateStop,
  onImportPreset,
  onImportByCode,
  onSelectPoi,
  onDeleteCustomPoi,
  onToggleFavorite,
  onClearRoute,
  onOpenPoster,
  onCopyCopywriting,
  onCopyWechatCopy,
  onExportGpx,
  onExportJson,
  onFocusStop,
  onMobileSheetOpenChange,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('route');
  const [sheetState, setSheetState] = useState<'collapsed' | 'half' | 'full'>('half');
  const [showMobileTools, setShowMobileTools] = useState(false);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [editingStopUid, setEditingStopUid] = useState<string | null>(null);
  const [editingSegUid, setEditingSegUid] = useState<string | null>(null);
  const [navStopUid, setNavStopUid] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const mondayToday = isMondayToday();
  const [showNavMenu, setShowNavMenu] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [routeCatFilter, setRouteCatFilter] = useState<'all' | RouteCategory>('all');
  const [showBottomFade, setShowBottomFade] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const updateScrollFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setShowBottomFade(false);
      return;
    }
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowBottomFade(remaining > 8);
  }, []);

  useEffect(() => {
    onMobileSheetOpenChange?.(sheetState !== 'collapsed');
  }, [sheetState, onMobileSheetOpenChange]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollFade();
    const raf = requestAnimationFrame(updateScrollFade);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollFade) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateScrollFade);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollFade);
    };
  }, [activeTab, stops.length, filteredPois.length, sheetState, editingStopUid, editingSegUid, updateScrollFade]);

  const routeLinks = buildRouteLinks(stops, travelMode);
  const stopPoiIdSet = new Set(stops.map((s) => s.poiId));

  const autoTotalCost = Number(
    (timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1)
  );
  const displayTotalCost = manualTotalCost !== null ? manualTotalCost : autoTotalCost;
  const displayTotalCostText = Number.isInteger(displayTotalCost)
    ? String(displayTotalCost)
    : displayTotalCost.toFixed(1);
  const displayTransportCostText = Number.isInteger(timeline.totalTransportCost)
    ? String(timeline.totalTransportCost)
    : timeline.totalTransportCost.toFixed(1);

  const handleCycleMode = () => {
    const idx = TRANSPORT_OPTIONS.findIndex((o) => o.key === travelMode);
    const next = TRANSPORT_OPTIONS[(idx + 1) % TRANSPORT_OPTIONS.length];
    onModeChange(next.key);
  };

  const checkedCount = stops.filter((s) => s.checked).length;
  const allChecked = stops.length > 0 && checkedCount === stops.length;
  const progressPct = stops.length > 0 ? Math.round((checkedCount / stops.length) * 100) : 0;

  const handleDragStart = (index: number) => setDragIndex(index);
  const handleDrop = (targetIndex: number) => {
    if (dragIndex !== null && dragIndex !== targetIndex) {
      onReorderStops(dragIndex, targetIndex);
    }
    setDragIndex(null);
  };

  const activeCategoryBadges = (Object.keys(summary.categoryCounts) as StopCategory[]).filter(
    (k) => summary.categoryCounts[k] > 0
  );

  const renderContent = () => (
    <div className="flex flex-col flex-1 min-h-0">
      {/* 标签切换 */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="grid grid-cols-3 bg-[#EDE7DC]/80 p-1 rounded-full">
          {[
            { key: 'route' as PanelTab, label: `我的行程 (${stops.length})` },
            { key: 'discover' as PanelTab, label: `精选库 (${filteredPois.length})` },
            { key: 'presets' as PanelTab, label: `推荐 (${RECOMMENDED_ROUTES.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`py-1.5 rounded-full text-[12px] font-medium transition-all duration-200 cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-[#FFFDF9] text-[#2C2C2C] shadow-sm'
                  : 'text-[#6D665D] hover:text-[#2C2C2C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 手机端快捷工具条 */}
      <div className="px-4 pb-2 flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        <button
          type="button"
          onClick={handleCycleMode}
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-medium text-[#FAF7F0] bg-[#1E4D3B]"
          title="点击切换默认通勤方式"
        >
          <span>{TRANSPORT_META[travelMode].emoji}</span>
          <span>{TRANSPORT_META[travelMode].label}</span>
        </button>
        <button
          type="button"
          onClick={onToggleAddPinMode}
          className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-medium border ${
            isAddPinMode
              ? 'bg-[#3D3D3D] text-white border-[#3D3D3D]'
              : 'bg-white/70 text-[#4A453F] border-white'
          }`}
        >
          <MapPinPlus className="w-3.5 h-3.5" />
          点图加点
        </button>
        <button
          type="button"
          onClick={onToggleDrawMode}
          className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-medium border ${
            isDrawMode
              ? 'bg-[#C86D51] text-white border-[#C86D51]'
              : 'bg-white/70 text-[#4A453F] border-white'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          手绘路线
        </button>
        {freehandCount > 0 && (
          <button
            type="button"
            onClick={onClearFreehand}
            className="shrink-0 px-2.5 py-1.5 rounded-full text-[11.5px] text-[#B85A4A] bg-[#B85A4A]/10"
          >
            清手绘({freehandCount})
          </button>
        )}
      </div>

      {/* 固定在顶部的路线标题、墨绿汇总横幅与紧凑工具条（我的行程 Tab） */}
      {activeTab === 'route' && (
        <div className="px-3.5 pb-2.5 space-y-2 shrink-0 border-b border-[#1E4D3B]/10">
          {/* PC 端路线标题输入 */}
          <div className="hidden lg:flex items-center gap-1.5 pt-0.5">
            <input
              type="text"
              value={routeTitle}
              onChange={(e) => onRouteTitleChange(e.target.value)}
              placeholder="给这次沪逛起个名字…"
              className="flex-1 min-w-0 bg-transparent text-[16px] font-bold text-[#1E4D3B] font-serif-cn border-b border-transparent focus:border-[#1E4D3B]/45 outline-none py-0.5 truncate"
            />
            {stops.length > 0 && (
              <button
                type="button"
                onClick={onClearRoute}
                title="清空当前行程"
                className="text-[#8B8379] hover:text-[#B84A39] p-1 rounded-full cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 通栏深墨绿汇总横幅（3 等宽列 + 白色细竖线） */}
          <div className="bg-[#1E4D3B] text-white rounded-xl py-2.5 px-2 shadow-[0_4px_14px_rgba(30,77,59,0.16)]">
            <div className="grid grid-cols-3 divide-x divide-white/20 text-center tabular-nums">
              <div className="px-1">
                <div className="inline-flex items-center gap-1 text-[13px] font-bold">
                  <TrendingUp className="w-3 h-3 opacity-80 shrink-0" />
                  <span>{summary.totalDistanceKm} km</span>
                </div>
                <div className="text-[9.5px] text-white/70 mt-0.5">总里程</div>
              </div>
              <div className="px-1">
                <div className="inline-flex items-center gap-1 text-[13px] font-bold whitespace-nowrap">
                  <Clock className="w-3 h-3 opacity-80 shrink-0" />
                  <span>约 {timeline.totalMinutes > 0 ? formatDuration(timeline.totalMinutes) : '0m'}</span>
                </div>
                <div className="text-[9.5px] text-white/70 mt-0.5">总时长</div>
              </div>
              <div className="px-1">
                {editingBudget ? (
                  <input
                    type="number"
                    autoFocus
                    min={0}
                    defaultValue={displayTotalCost}
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      onManualTotalCostChange(val === '' ? null : Math.max(0, Number(val) || 0));
                      setEditingBudget(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = (e.target as HTMLInputElement).value.trim();
                        onManualTotalCostChange(val === '' ? null : Math.max(0, Number(val) || 0));
                        setEditingBudget(false);
                      }
                    }}
                    className="w-16 bg-white/95 text-[#1E4D3B] rounded px-1 py-0.5 text-[12px] font-bold outline-none text-center"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingBudget(true)}
                    title="点击手动微调总预算"
                    className="text-[13px] font-bold hover:underline cursor-pointer"
                  >
                    预计 ¥{displayTotalCostText}
                  </button>
                )}
                <div className="text-[9.5px] text-white/70 mt-0.5">
                  {manualTotalCost !== null ? '手动预算' : '交通+门票'}
                </div>
              </div>
            </div>
          </div>

          {/* 紧凑单行小胶囊：出发时间 / 顺路优化 / 午餐 */}
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#1E4D3B]/18 text-[11px] text-[#5C6B63] shrink-0">
              <Clock className="w-3 h-3 text-[#1E4D3B]" />
              <span>出发</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => onStartTimeChange(e.target.value || '09:30')}
                className="bg-transparent font-semibold text-[#1E2E28] outline-none tabular-nums cursor-pointer text-[11px]"
              />
            </label>

            <button
              type="button"
              onClick={onOptimizeOrder}
              disabled={stops.length < 3}
              title="固定起点，自动按距离与跨江最优顺序重排中间站点"
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[11px] font-medium hover:bg-[#173D2F] disabled:opacity-35 disabled:cursor-default transition-all cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3 h-3 text-[#E5A073]" />
              顺路优化
            </button>

            <button
              type="button"
              onClick={onToggleLunch}
              title={includeLunch ? '点击关闭午餐预留时段' : '点击开启午餐预留时段（60分钟）'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                includeLunch
                  ? 'bg-[#B84A39]/12 text-[#B84A39] border-[#B84A39]/30'
                  : 'bg-white text-[#5C6B63] border-[#1E4D3B]/18'
              }`}
            >
              <Utensils className="w-3 h-3" />
              午餐
            </button>
          </div>

          {/* 行程超载提醒条 */}
          {timeline.isOverloaded && timeline.overloadReason && (
            <div className="rounded-xl bg-[#D9824C]/12 border border-[#D9824C]/30 px-2.5 py-1.5 text-[10.5px] text-[#9A4E22] leading-snug">
              {timeline.overloadReason}
            </div>
          )}
        </div>
      )}

      {/* 内容独立纵向滚动区 + 底部渐隐遮罩 */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={scrollRef}
          onScroll={updateScrollFade}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll px-3 pt-3 pb-24 space-y-2.5"
        >
          {activeTab === 'route' && (
            <>

            {/* 空状态引导卡片 */}
            {stops.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#D3CBC0] bg-[#FAF7F1]/70 p-7 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#C86D51]/12 text-[#C86D51] flex items-center justify-center mx-auto mb-3">
                  <MapPin className="w-6 h-6" />
                </div>
                <p className="text-[14px] font-semibold text-[#2C2C2C]">开启你的今日上海漫游</p>
                <p className="text-[12px] text-[#7D766D] mt-1.5 leading-relaxed">
                  可从「精选库」挑心仪地点、点地图自由打点，或直接载入今日推荐路线
                </p>
                <button
                  type="button"
                  onClick={() => onImportPreset(presetRoutes[1] || presetRoutes[0])}
                  className="mt-4 w-full py-2.5 rounded-full bg-[#C86D51] text-white text-[12.5px] font-semibold cursor-pointer hover:bg-[#B0583E] transition-colors shadow-sm inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  一键载入今日推荐路线
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {timeline.entries.map((entry) => {
                  const { stop, index: idx, segmentAfter: seg, arriveText, leaveText, openConflict, insertLunchAfter, lunchStartText, lunchEndText } = entry;
                  const isEditing = editingStopUid === stop.uid;
                  const seqNum = String(idx + 1).padStart(2, '0');
                  const isFree = (stop.cost ?? 0) === 0;
                  const thumbSrc = ALL_POI_IMAGE_MAP.get(stop.poiId);
                  const nextStop = timeline.entries[idx + 1]?.stop;

                  return (
                    <div key={stop.uid}>
                      {/* 票根式站点卡片（朱砂红竖块 + 左右撕票缺口 + 拍立得缩略图 + 高德导航） */}
                      <div
                        draggable
                        onDragStart={() => handleDragStart(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDrop(idx)}
                        className={`rounded-[12px] border flex items-stretch relative overflow-visible shadow-[0_2px_10px_rgba(30,77,59,0.06)] transition-all ${
                          openConflict
                            ? 'bg-[#FFF9F6] border-[#B84A39]/45'
                            : stop.checked
                            ? 'bg-[#F5F2EB] border-[#1E4D3B]/15'
                            : 'bg-white border-[#1E4D3B]/14'
                        } ${dragIndex === idx ? 'opacity-50 scale-[0.98]' : ''}`}
                      >
                        <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#FAF7F0] z-10 pointer-events-none" />
                        <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#FAF7F0] border-l border-[#1E4D3B]/14 z-10 pointer-events-none" />

                        <button
                          type="button"
                          onClick={() => onToggleStopChecked(stop.uid)}
                          title={stop.checked ? '取消打卡' : '点击标记已打卡'}
                          className={`w-9 shrink-0 rounded-l-[11px] flex flex-col items-center justify-center text-white cursor-pointer select-none transition-colors ${
                            stop.checked ? 'bg-[#1E4D3B]' : 'bg-[#B84A39] hover:bg-[#A33D2E]'
                          }`}
                        >
                          {stop.checked ? (
                            <Check className="w-4 h-4 stroke-[2.6]" />
                          ) : (
                            <span className="font-mono text-[16px] font-bold leading-none">
                              {seqNum}
                            </span>
                          )}
                          <span className="text-[7px] tracking-[0.12em] opacity-80 mt-0.5 uppercase">
                            {idx === 0 && stops.length > 1
                              ? '起点'
                              : idx === stops.length - 1 && stops.length > 1
                              ? '终点'
                              : 'STOP'}
                          </span>
                        </button>

                        <div className="flex-1 min-w-0 p-2.5 flex flex-col gap-2">
                          <div className="flex items-start gap-2">
                            <div
                              className="flex-1 min-w-0 cursor-pointer"
                              onClick={() => onFocusStop(stop)}
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[14.5px] font-bold leading-tight truncate font-serif-cn ${
                                    stop.checked ? 'line-through text-[#8D857B]' : 'text-[#1E4D3B]'
                                  }`}
                                >
                                  {stop.name}
                                </span>
                                <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-[#F2F3F0] text-[#5E6B64] shrink-0">
                                  {stop.district}
                                </span>
                                {requiresReservation(stop.name) && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#B84A39]/12 text-[#B84A39] shrink-0">
                                    需预约
                                  </span>
                                )}
                              </div>

                              <div className="mt-1.5 flex items-center flex-wrap gap-1 text-[10px] tabular-nums">
                                <span className="inline-flex items-center gap-0.5 text-[#5E6B64] font-medium">
                                  <Clock className="w-2.5 h-2.5" />
                                  {arriveText}-{leaveText}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-full bg-[#B84A39]/12 text-[#B84A39] font-semibold">
                                  停留{stop.stayMinutes}分
                                </span>
                                <span className="px-1.5 py-0.5 rounded-full bg-[#EBF0E8] text-[#1E4D3B] font-semibold">
                                  {isFree ? '免费' : `¥${stop.cost}`}
                                </span>
                              </div>

                              {stop.note && !isEditing && (
                                <p className="mt-1 text-[10.5px] text-[#5E6B64] line-clamp-1">
                                  {stop.note}
                                </p>
                              )}
                              {openConflict && (
                                <p className="mt-1 text-[10px] font-medium text-[#B84A39] bg-[#B84A39]/10 rounded-lg px-1.5 py-0.5 leading-snug">
                                  {openConflict}
                                </p>
                              )}
                            </div>

                            <div className="w-[68px] shrink-0 flex flex-col items-center gap-1">
                              <div
                                className={`w-full bg-white p-0.5 rounded-[5px] border border-[#1E4D3B]/10 shadow-xs cursor-pointer ${
                                  idx % 2 === 0 ? 'rotate-[1.2deg]' : '-rotate-[1.2deg]'
                                }`}
                                onClick={() => onFocusStop(stop)}
                              >
                                <div className="aspect-[4/3] w-full rounded-[3px] overflow-hidden bg-[#F1EDE4]">
                                  <PoiImage
                                    src={thumbSrc}
                                    alt={stop.name}
                                    category={stop.category}
                                    className="w-full h-full"
                                  />
                                </div>
                              </div>
                              <div className="w-full flex items-center gap-1">
                                <a
                                  href={buildAmapNavUrl(stop.name, stop.lat, stop.lng, stop.nextMode ?? travelMode)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex-1 h-[22px] rounded-[6px] bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[9.5px] font-semibold inline-flex items-center justify-center whitespace-nowrap transition-colors"
                                  title="打开高德导航"
                                >
                                  ↗ 高德
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setEditingStopUid(isEditing ? null : stop.uid)}
                                  title="展开编辑 / 排序 / 删除"
                                  className={`w-[22px] h-[22px] rounded-[6px] border inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                                    isEditing
                                      ? 'bg-[#E8F0EC] border-[#1E4D3B] text-[#1E4D3B]'
                                      : 'bg-white border-[#1E4D3B]/20 text-[#5C6B63] hover:border-[#1E4D3B]'
                                  }`}
                                >
                                  <MoreHorizontal className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="border-t border-dashed border-[#1E4D3B]/18 pt-2 space-y-2">
                              <div className="flex items-center justify-between gap-1 flex-wrap">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onMoveStop(idx, -1)}
                                    disabled={idx === 0}
                                    className="px-1.5 py-0.5 rounded bg-[#F5F1E8] text-[#1E2E28] text-[10px] font-medium disabled:opacity-30 cursor-pointer inline-flex items-center gap-0.5"
                                  >
                                    <ArrowUp className="w-2.5 h-2.5" />上移
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onMoveStop(idx, 1)}
                                    disabled={idx === stops.length - 1}
                                    className="px-1.5 py-0.5 rounded bg-[#F5F1E8] text-[#1E2E28] text-[10px] font-medium disabled:opacity-30 cursor-pointer inline-flex items-center gap-0.5"
                                  >
                                    <ArrowDown className="w-2.5 h-2.5" />下移
                                  </button>
                                  {stops.length > 1 && idx !== 0 && (
                                    <button
                                      type="button"
                                      onClick={() => onSetStopAsStart(stop.uid)}
                                      className="px-1.5 py-0.5 rounded bg-[#EBF0E8] text-[#1E4D3B] text-[10px] font-medium cursor-pointer"
                                    >
                                      设起点
                                    </button>
                                  )}
                                  {stops.length > 1 && idx !== stops.length - 1 && (
                                    <button
                                      type="button"
                                      onClick={() => onSetStopAsEnd(stop.uid)}
                                      className="px-1.5 py-0.5 rounded bg-[#EBF0E8] text-[#1E4D3B] text-[10px] font-medium cursor-pointer"
                                    >
                                      设终点
                                    </button>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onRemoveStop(stop.uid)}
                                  className="px-1.5 py-0.5 rounded bg-[#B84A39]/12 text-[#B84A39] text-[10px] font-semibold cursor-pointer inline-flex items-center gap-0.5"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />移除
                                </button>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5">
                                <label className="text-[10px] text-[#5E6B64]">
                                  停留（分钟）
                                  <input
                                    type="number"
                                    min={0}
                                    value={stop.stayMinutes}
                                    onChange={(e) =>
                                      onUpdateStop(stop.uid, {
                                        stayMinutes: Math.max(0, Number(e.target.value) || 0),
                                      })
                                    }
                                    className="mt-0.5 w-full rounded bg-[#FAF7F0] border border-[#1E4D3B]/18 px-2 py-1 text-[11px] text-[#1E2E28] outline-none tabular-nums"
                                  />
                                </label>
                                <label className="text-[10px] text-[#5E6B64]">
                                  花费（元）
                                  <input
                                    type="number"
                                    min={0}
                                    value={stop.cost}
                                    onChange={(e) =>
                                      onUpdateStop(stop.uid, {
                                        cost: Math.max(0, Number(e.target.value) || 0),
                                      })
                                    }
                                    className="mt-0.5 w-full rounded bg-[#FAF7F0] border border-[#1E4D3B]/18 px-2 py-1 text-[11px] text-[#1E2E28] outline-none tabular-nums"
                                  />
                                </label>
                              </div>

                              <input
                                type="text"
                                value={stop.note}
                                placeholder="漫游备注：买杯咖啡、天桥拍夕阳…"
                                onChange={(e) => onUpdateStop(stop.uid, { note: e.target.value })}
                                className="w-full rounded bg-[#FAF7F0] border border-[#1E4D3B]/18 px-2 py-1 text-[11px] text-[#1E2E28] outline-none"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {insertLunchAfter && lunchStartText && lunchEndText && (
                        <div className="my-1.5 ml-3 rounded-xl bg-[#FFF6EC] border border-[#D9824C]/30 px-3 py-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Utensils className="w-3.5 h-3.5 text-[#D9824C] shrink-0" />
                            <div className="min-w-0 text-[10.5px]">
                              <span className="font-semibold text-[#9A4E22]">推荐午餐</span>
                              <span className="text-[#A86B43] ml-1.5 tabular-nums">
                                {lunchStartText}-{lunchEndText} · 60分
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={onToggleLunch}
                            className="text-[10px] text-[#A85A2A] hover:underline shrink-0 cursor-pointer"
                          >
                            关闭
                          </button>
                        </div>
                      )}

                      {seg && nextStop && (
                        <div className="py-1.5 pl-2 flex items-start gap-2 tabular-nums">
                          {seg.mode === 'metro' || seg.crossRiver ? (() => {
                            const g = getMetroGuide(stop, nextStop, seg.km, seg.crossRiver);
                            return (
                              <>
                                <span className="w-5 h-5 mt-1 rounded-full bg-[#1E4D3B] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                                  M
                                </span>
                                <div className="flex-1 min-w-0 space-y-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingSegUid((prev) => (prev === stop.uid ? null : stop.uid))
                                    }
                                    className="w-full text-left bg-[#F7F6F2] hover:bg-[#EFECE3] border border-[#1E4D3B]/14 rounded-[10px] px-2.5 py-2 space-y-1 transition-colors cursor-pointer"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1E2E28]">
                                        <span
                                          style={{ backgroundColor: g.lineColor }}
                                          className="w-4 h-4 rounded-full text-white text-[9.5px] font-bold flex items-center justify-center"
                                        >
                                          {g.lineNum}
                                        </span>
                                        地铁 {g.lineNum} 号线
                                      </span>
                                      <ChevronDown className={`w-3 h-3 text-[#5E6B64] transition-transform ${editingSegUid === stop.uid ? 'rotate-180' : ''}`} />
                                    </div>
                                    <div className="flex items-center gap-1 text-[10.5px] text-[#1E2E28]">
                                      <span className="font-semibold truncate">{g.fromStation}</span>
                                      <span className="px-1.5 py-[1px] rounded-full bg-[#B84A39]/12 text-[#B84A39] text-[9.5px] font-bold shrink-0">
                                        坐{g.stationCount}站→
                                      </span>
                                      <span className="font-semibold truncate">{g.toStation}</span>
                                    </div>
                                    <div className="text-[9.5px] text-[#5E6B64]">
                                      步行至站口约 {g.walkToMin} 分钟 · 全程约 {Math.max(g.walkToMin + g.stationCount * 3, seg.minutes)} 分钟 · ¥{Math.max(3, Math.round(seg.cost || 3))}
                                    </div>
                                  </button>
                                </div>
                              </>
                            );
                          })() : (
                            <>
                              <span className="w-5 h-5 mt-1 rounded-full bg-white border border-[#1E4D3B]/30 text-[#1E4D3B] flex items-center justify-center shrink-0">
                                <Footprints className="w-2.5 h-2.5" />
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingSegUid((prev) => (prev === stop.uid ? null : stop.uid))
                                }
                                title="点击单独切换这一段的交通方式"
                                className={`flex-1 min-w-0 h-[32px] px-2.5 rounded-[9px] border flex items-center justify-between gap-2 text-[11px] transition-colors cursor-pointer ${
                                  seg.suggestTransit
                                    ? 'bg-[#FFF6EC] border-[#D9824C]/45 text-[#9A4E22]'
                                    : 'bg-[#FAF7F0] border-[#1E4D3B]/18 text-[#1E2E28] hover:bg-white'
                                }`}
                              >
                                <span className="truncate font-medium">
                                  {seg.modeLabel}约 {seg.km} km · {seg.minutes} 分钟
                                  {seg.cost > 0 ? ` · ${seg.costText}` : ''}
                                </span>
                                <span className="text-[10px] text-[#5E6B64] shrink-0 inline-flex items-center gap-0.5">
                                  {nextStop.name.slice(0, 4)}方向 →
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {seg && editingSegUid === stop.uid && (
                        <div className="mb-1 ml-7 flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-[#FAF7F0] border border-[#1E4D3B]/35 shadow-sm">
                          {TRANSPORT_OPTIONS.map((opt) => {
                            const active = (stop.nextMode ?? travelMode) === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => {
                                  onUpdateStop(stop.uid, {
                                    nextMode: opt.key === travelMode ? undefined : opt.key,
                                  });
                                  setEditingSegUid(null);
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#1E4D3B] border-[#1E4D3B] text-[#FAF7F0]'
                                    : 'bg-white border-[#1E4D3B]/20 text-[#1F2924] hover:bg-[#E8F0EC]'
                                }`}
                              >
                                <span>{opt.emoji}</span>
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'discover' && (
          <div className="space-y-2.5 pt-0.5">
            {/* 附近距离排序开关 */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[11px] text-[#7A736A] tabular-nums">
                共 {filteredPois.length} 处精选地点
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!userLocation) {
                    onRequestLocate();
                  } else {
                    onToggleSortByDistance();
                  }
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border ${
                  sortByDistance && userLocation
                    ? 'bg-[#3B82F6] text-white border-[#3B82F6]'
                    : 'bg-[#FFFDF9]/85 text-[#5B544C] border-white hover:bg-white'
                }`}
              >
                <LocateFixed className="w-3 h-3" />
                {sortByDistance && userLocation ? '已按距离排序' : '离我最近排序'}
              </button>
            </div>

            {filteredPois.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF7F1]/60 border border-dashed border-[#D3CBC0] p-6 text-center text-[12.5px] text-[#7D766D]">
                当前筛选条件下暂无地点，试试切换行政区或清空搜索词。
              </div>
            ) : (
              filteredPois.map((poi) => {
                const inRoute = stopPoiIdSet.has(poi.id);
                const isFav = favoriteIds.includes(poi.id);
                const meta = poi.isCustom ? CATEGORY_META.custom : CATEGORY_META[poi.category];
                const badgeLabel = poi.isCustom
                  ? CUSTOM_KIND_META[poi.customKind || 'other'].shortLabel
                  : meta.shortLabel;
                const distKm = userLocation
                  ? haversineKm(userLocation, { lat: poi.lat, lng: poi.lng })
                  : null;

                return (
                  <div
                    key={poi.id}
                    className="rounded-2xl bg-[#FFFDF9]/92 border border-white/90 p-3 shadow-[0_2px_10px_rgba(44,38,32,0.04)] hover:border-black/10 transition-all"
                  >
                    <div className="flex items-start gap-2.5">
                      {/* 圆角实拍缩略图 */}
                      <button
                        type="button"
                        onClick={() => onSelectPoi(poi)}
                        className="w-[60px] h-[60px] rounded-xl overflow-hidden shrink-0 cursor-pointer"
                      >
                        <PoiImage
                          src={poi.imageUrl}
                          alt={poi.name}
                          category={poi.isCustom ? 'custom' : poi.category}
                          className="w-full h-full"
                          iconClassName="w-5 h-5 text-white/90"
                          showFallbackLabel={false}
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => onSelectPoi(poi)}
                          >
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[13.5px] font-semibold text-[#2C2C2C] truncate">
                                {poi.name}
                              </span>
                              <span
                                className="text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0"
                                style={{ color: meta.color, backgroundColor: meta.bgSoft }}
                              >
                                {badgeLabel}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-[#837B72] mt-0.5 tabular-nums truncate">
                              {poi.district}
                              {distKm !== null ? ` · 距你 ${distKm.toFixed(1)}km` : ''} · {poi.estimatedDuration} · {poi.priceText}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {poi.isCustom && (
                              <button
                                type="button"
                                onClick={() => onDeleteCustomPoi(poi.id)}
                                className="p-1 rounded-full cursor-pointer text-[#9A938A] hover:text-[#B85A4A] hover:bg-[#B85A4A]/10"
                                title="删除自定义点位"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(poi.id)}
                              className={`p-1 rounded-full cursor-pointer transition-colors ${
                                isFav
                                  ? 'text-[#B85A4A] bg-[#B85A4A]/10'
                                  : 'text-[#9A938A] hover:bg-black/5'
                              }`}
                              title={isFav ? '取消收藏' : '收藏'}
                            >
                              <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (inRoute) {
                                  onRemovePoiFromRouteList(poi);
                                } else {
                                  onAddPoiToRoute(poi);
                                }
                              }}
                              title={inRoute ? '点击从路线中移除' : '加入当前路线'}
                              className={`group/btn inline-flex items-center justify-center gap-0.5 min-w-[48px] px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-all ${
                                inRoute
                                  ? 'hover:!bg-[#B85A4A]/15 hover:!text-[#9E3F30]'
                                  : 'hover:opacity-90'
                              }`}
                              style={
                                inRoute
                                  ? { backgroundColor: meta.bgSoft, color: meta.color }
                                  : { backgroundColor: meta.color, color: '#FFFFFF' }
                              }
                            >
                              {inRoute ? (
                                <>
                                  <span className="group-hover/btn:hidden">已加</span>
                                  <span className="hidden group-hover/btn:inline">移除</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  加入
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <p
                          className="text-[11px] text-[#665F56] mt-1 leading-relaxed cursor-pointer line-clamp-2"
                          onClick={() => onSelectPoi(poi)}
                        >
                          {poi.description}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'presets' && (
          <div className="space-y-3 pt-0.5">
            {onImportByCode && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!shareCodeInput.trim()) return;
                  onImportByCode(shareCodeInput.trim());
                  setShareCodeInput('');
                  setActiveTab('route');
                }}
                className="rounded-2xl bg-[#F2EDE1] border border-dashed border-[#1E4D3B]/40 p-3 space-y-2"
              >
                <div className="text-[11.5px] font-bold text-[#1E4D3B]">
                  📋 粘贴口令抄作业
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={shareCodeInput}
                    onChange={(e) => setShareCodeInput(e.target.value)}
                    placeholder="输入 HG-... 口令或完整分享链接"
                    className="flex-1 min-w-0 rounded-full bg-white border border-[#1E4D3B]/30 px-3 py-1.5 text-[11.5px] font-mono text-[#1F2924] placeholder:font-sans placeholder:text-[#8E9690] outline-none focus:border-[#1E4D3B]"
                  />
                  <button
                    type="submit"
                    disabled={!shareCodeInput.trim()}
                    className="shrink-0 px-3.5 py-1.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[11.5px] font-semibold hover:bg-[#173D2F] disabled:opacity-40 cursor-pointer"
                  >
                    导入
                  </button>
                </div>
              </form>
            )}
            {/* 6 大分类筛选胶囊 */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setRouteCatFilter('all')}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                  routeCatFilter === 'all'
                    ? 'bg-[#1E4D3B] text-[#FAF7F0] border-[#1E4D3B]'
                    : 'bg-white text-[#1F2924] border-[#1E4D3B]/30 hover:border-[#1E4D3B]'
                }`}
              >
                全部 ({RECOMMENDED_ROUTES.length})
              </button>
              {ROUTE_CATEGORY_ORDER.map((cat) => {
                const count = RECOMMENDED_ROUTES.filter((r) => r.category === cat).length;
                const active = routeCatFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRouteCatFilter(cat)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : 'bg-white text-[#1F2924] border-[#1E4D3B]/25 hover:border-[#1E4D3B]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: ROUTE_CATEGORY_META[cat].color }
                        : undefined
                    }
                  >
                    {ROUTE_CATEGORY_META[cat].shortLabel} {count}
                  </button>
                );
              })}
            </div>

            {RECOMMENDED_ROUTES.filter(
              (r) => routeCatFilter === 'all' || r.category === routeCatFilter
            ).map((route) => {
              const catMeta = ROUTE_CATEGORY_META[route.category];
              const coverSrc = getRouteCoverImage(route, ALL_POIS);
              const converted = toPresetRoute(route, ALL_POIS);
              const fallbackPoiCat =
                route.category === 'park'
                  ? 'park'
                  : route.category === 'shopping'
                  ? 'shopping'
                  : route.category === 'citywalk'
                  ? 'citywalk'
                  : 'landmark';
              return (
                <div
                  key={route.id}
                  className="rounded-2xl bg-[#FFFDF9]/95 border-[1.2px] border-[#1E4D3B]/25 overflow-hidden shadow-[0_3px_12px_rgba(30,77,59,0.05)]"
                >
                  {/* 封面图（第一个 inCatalog: true 站点实拍图） */}
                  <div className="relative h-[108px] w-full overflow-hidden">
                    <PoiImage
                      src={coverSrc}
                      alt={route.name}
                      category={fallbackPoiCat}
                      className="w-full h-full"
                      iconClassName="w-7 h-7 text-white/90"
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1.5">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-xs"
                        style={{ backgroundColor: catMeta.color }}
                      >
                        {catMeta.label}
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#1F2924]/55 text-white backdrop-blur-xs">
                        {route.area}
                      </span>
                      {mondayToday && isMondayClosedRoute(route) && (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-[#B84A39] text-white shadow-xs">
                          今日闭馆
                        </span>
                      )}
                    </div>
                    <span className="absolute bottom-2 right-2 text-[9.5px] font-medium px-2 py-0.5 rounded-full bg-[#FAF7F0]/90 text-[#1E4D3B] border border-[#1E4D3B]/25">
                      {route.source.type}
                    </span>
                  </div>

                  <div className="p-3.5">
                    <h4 className="text-[13.5px] font-bold text-[#1F2924] leading-snug">
                      {route.name}
                    </h4>
                    <p className="mt-1 text-[11px] font-semibold text-[#B84A39] leading-snug">
                      {getRouteTagline(route)}
                    </p>

                    <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] font-semibold text-[#1E4D3B] tabular-nums">
                      <span>{formatDurationRange(route.durationHours)}</span>
                      <span className="text-[#9AA8A0]">·</span>
                      <span className="text-[#B84A39]">
                        {(() => {
                          const c = Math.round(computeRouteSummary(route, ALL_POIS).totalCost);
                          return c > 0 ? `约 ¥${c}` : '免费';
                        })()}
                      </span>
                      <span className="text-[#9AA8A0]">·</span>
                      <span className="text-[#5C6B63] font-medium">
                        {TRANSPORT_META[converted.travelMode]?.emoji}{' '}
                        {TRANSPORT_META[converted.travelMode]?.label}
                      </span>
                    </div>

                    {/* 站点标签链：inCatalog: false 只展示轻量文字标签 */}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {route.stops.map((s, idx) => (
                        <span
                          key={`${route.id}-s-${idx}`}
                          className={`text-[10px] px-1.5 py-0.5 rounded-md border ${
                            s.inCatalog
                              ? 'bg-[#E8F0EC] border-[#1E4D3B]/25 text-[#1E4D3B] font-medium'
                              : 'bg-[#F5F2EA] border-dashed border-[#8E9690]/45 text-[#6D7570]'
                          }`}
                        >
                          {s.name.split(/[（(/]/)[0]}
                        </span>
                      ))}
                    </div>

                    <p className="text-[11px] text-[#5C6B63] mt-2 leading-relaxed line-clamp-2">
                      {route.note}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        onImportPreset(converted);
                        setActiveTab('route');
                      }}
                      className="mt-2.5 w-full py-2 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12px] font-semibold hover:bg-[#173D2F] transition-colors cursor-pointer"
                    >
                      一键导入这条路线
                    </button>
                  </div>
                </div>
              );
            })}
            {/* 保留兼容旧 presetRoutes prop 引用 */}
            {presetRoutes.length === -1 && null}
          </div>
        )}
        </div>

        {/* 底部渐隐下滑提示遮罩（仅在内容超出且未滚到底部时显现） */}
        {showBottomFade && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#FAF7F0] via-[#FAF7F0]/80 to-transparent"
          />
        )}
      </div>

      {/* 底部操作区：打卡进度条 + 海报/导航/文案/GPX/JSON（含 iOS 安全区） */}
      <div className="shrink-0 p-3.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E6DFD3]/70 bg-[#FAF7F1]/92 space-y-2.5 rounded-b-3xl">
        {/* 预计结束时间 + 路线完成进度条 */}
        {stops.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#5B544C] tabular-nums bg-[#FFFDF9]/75 rounded-xl px-2.5 py-1.5 border border-white/80">
              <span>
                预计 <strong className="text-[#2C2C2C]">{timeline.endTimeText}</strong> 结束
              </span>
              <span className="text-[#7A736A]">
                总计 {formatDuration(timeline.totalMinutes)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-medium tabular-nums ${allChecked ? 'text-[#5F7A61]' : 'text-[#6A635A]'}`}>
                {allChecked
                  ? '🎉 全部打卡完成！快来生成纪念票根海报'
                  : `漫游进度 · 已完成 ${checkedCount}/${stops.length}`}
              </span>
              <span className="text-[10.5px] text-[#8A837A] tabular-nums">{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#E6DFD3] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: allChecked ? '#5F7A61' : summary.routeColor,
                }}
              />
            </div>
          </div>
        )}

        {showNavMenu && routeLinks && (
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE2D6] p-2.5 shadow-sm space-y-1.5">
            <p className="text-[10.5px] text-[#7A736A] leading-snug">{routeLinks.tip}</p>
            <div className="grid grid-cols-3 gap-1.5">
              <a
                href={routeLinks.amapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-[#2C2C2C] text-white text-[11px] font-medium hover:opacity-90"
              >
                高德 <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a
                href={routeLinks.baiduUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-[#5F7A61] text-white text-[11px] font-medium hover:opacity-90"
              >
                百度 <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a
                href={routeLinks.appleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-[#EDE7DC] text-[#2C2C2C] text-[11px] font-medium hover:bg-[#E2DBD0]"
              >
                苹果 <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onOpenPoster}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12.5px] font-semibold shadow-sm hover:bg-[#173D2F] disabled:opacity-40 cursor-pointer transition-all ${
              allChecked ? 'ring-2 ring-[#B84A39]/40 ring-offset-1' : ''
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            导出海报
          </button>
          <button
            type="button"
            disabled={!routeLinks}
            onClick={() => setShowNavMenu((v) => !v)}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#E8F0EC] border border-[#1E4D3B]/45 text-[#1E4D3B] text-[12.5px] font-semibold hover:bg-[#1E4D3B] hover:text-[#FAF7F0] disabled:opacity-40 cursor-pointer transition-all"
          >
            <Navigation className="w-4 h-4" />
            整线导航
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {onCopyWechatCopy && (
            <button
              type="button"
              disabled={stops.length === 0}
              onClick={onCopyWechatCopy}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-full bg-[#E8F0EC] border border-[#1E4D3B]/35 text-[11px] font-semibold text-[#1E4D3B] hover:bg-[#1E4D3B] hover:text-[#FAF7F0] disabled:opacity-40 cursor-pointer transition-colors"
              title="一键复制适合发到微信群的纯文本行程"
            >
              <Copy className="w-3 h-3" />
              复制行程文字
            </button>
          )}
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onCopyCopywriting}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-full bg-[#FFFDF9] border border-[#E5DEC9] text-[11px] font-medium text-[#4A453F] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <Copy className="w-3 h-3" />
            小红书文案
          </button>
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onExportGpx}
            className="px-2.5 py-1.5 rounded-full bg-[#FFFDF9] border border-[#E5DEC9] text-[11px] font-medium text-[#4A453F] hover:bg-white disabled:opacity-40 cursor-pointer inline-flex items-center gap-0.5"
          >
            <Download className="w-3 h-3" />
            GPX
          </button>
        </div>
      </div>
    </div>
  );

  /** 手机端完全独立的极简 3 段式抽屉（顶部 ≤ 88px / 报站线每站 ~58px / 底部单行双按钮） */
  const renderMobileSheet = () => {
    const isCollapsed = sheetState === 'collapsed';
    const firstDistrict = stops[0]?.district || '徐汇区';
    const getMobileTag = (stop: RouteStop, idx: number) => {
      if (stop.category === 'landmark') return '历史建筑';
      if (stop.category === 'park') return '公园绿地';
      if (stop.category === 'shopping') return '商圈漫游';
      return ['网红街区', '文艺小店', '生活气息', '梧桐慢行'][idx % 4];
    };
    return (
      <section
        className={`lg:hidden fixed left-0 right-0 bottom-0 z-20 bg-[#FAF7F0] border-t border-[#1E4D3B]/15 rounded-t-[20px] shadow-[0_-10px_30px_rgba(30,77,59,0.14)] flex flex-col overflow-hidden transition-all duration-300 ease-out ${
          isCollapsed ? 'h-[78px]' : sheetState === 'half' ? 'h-[62dvh]' : 'h-[92dvh]'
        }`}
      >
        {/* 顶部拖拽条 + 头部标题与邮戳区 */}
        <div className="shrink-0 px-4 pt-2 pb-2 bg-[#FAF7F0]">
          <div className="flex items-center justify-center mb-1.5 relative">
            <button
              type="button"
              onClick={() =>
                setSheetState((s) => (s === 'collapsed' ? 'half' : s === 'half' ? 'full' : 'collapsed'))
              }
              aria-label="切换抽屉高度"
              className="w-10 h-1 rounded-full bg-[#1E4D3B]/25 cursor-pointer"
            />
            <button
              type="button"
              onClick={() =>
                setSheetState((s) => (s === 'collapsed' ? 'half' : s === 'half' ? 'full' : 'collapsed'))
              }
              className="absolute right-0 px-2 py-0.5 rounded-full bg-[#EBF0E8] text-[#1E4D3B] text-[10px] font-semibold cursor-pointer inline-flex items-center gap-0.5"
            >
              {sheetState === 'full' ? (
                <>收起 <ChevronDown className="w-2.5 h-2.5" /></>
              ) : sheetState === 'half' ? (
                <>全屏 <ChevronUp className="w-2.5 h-2.5" /></>
              ) : (
                <>展开 <ChevronUp className="w-2.5 h-2.5" /></>
              )}
            </button>
          </div>

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B84A39]">
                <MapPin className="w-3 h-3" />
                <span>{firstDistrict} · 梧桐街区</span>
              </div>
              <h2 className="mt-0.5 text-[18px] font-extrabold text-[#1E4D3B] tracking-tight truncate font-serif-cn">
                {routeTitle || '我的沪逛行程'}
              </h2>
            </div>

            {!isCollapsed && (
              <div className="relative shrink-0">
                <svg
                  className="w-8 h-8 text-[#1E4D3B]/22 absolute -left-5 -top-1 pointer-events-none"
                  viewBox="0 0 36 36"
                  fill="none"
                >
                  <path
                    d="M18 32V11M18 20L11 14M18 17L25 12M18 11L15 5L18 8L21 5L18 11Z"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="w-[46px] h-[46px] rounded-full border border-[#B84A39]/55 text-[#B84A39]/80 flex flex-col items-center justify-center -rotate-6 bg-[#FAF7F0]/80 select-none shadow-[inset_0_0_0_2px_rgba(184,74,57,0.14)]">
                  <span className="text-[5.5px] font-bold tracking-[0.04em] leading-none">
                    SHANGHAI
                  </span>
                  <span className="w-6 h-[1px] bg-[#B84A39]/35 my-0.5" />
                  <span className="text-[5.5px] font-bold tracking-[0.04em] leading-none">
                    CITYWALK
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 极简三栏汇总行 + 出发时间与顺路优化行 */}
        {!isCollapsed && (
          <div className="shrink-0 px-4 bg-[#FAF7F0]">
            <div className="py-2 border-y border-[#1E4D3B]/10 grid grid-cols-3 divide-x divide-[#1E4D3B]/12 text-center tabular-nums">
              <div>
                <div className="text-[13.5px] font-bold text-[#1E4D3B]">{summary.totalDistanceKm} km</div>
                <div className="text-[10px] text-[#6B756F]">总里程</div>
              </div>
              <div>
                <div className="text-[13.5px] font-bold text-[#1E4D3B] whitespace-nowrap">
                  约 {timeline.totalMinutes > 0 ? formatDuration(timeline.totalMinutes) : '0分'}
                </div>
                <div className="text-[10px] text-[#6B756F]">预计用时</div>
              </div>
              <div>
                <div className="text-[13.5px] font-bold text-[#1E4D3B]">预计 ¥{displayTotalCostText}</div>
                <div className="text-[10px] text-[#6B756F]">人均花费</div>
              </div>
            </div>

            <div className="py-2 flex items-center justify-between gap-2 border-b border-[#1E4D3B]/8">
              <div>
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1E2E28] cursor-pointer">
                  <Clock className="w-3.5 h-3.5 text-[#1E4D3B]" />
                  <span>出发时间</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => onStartTimeChange(e.target.value || '09:30')}
                    className="bg-transparent font-bold text-[#1E4D3B] outline-none tabular-nums cursor-pointer"
                  />
                </label>
                <div className="text-[9.5px] text-[#7D8680] pl-5">
                  {(() => {
                    const h = Number(startTime.split(':')[0] || 9);
                    if (h < 11) return `${startTime} 出发 · 晨光清静好逛`;
                    if (h < 14) return `${startTime} 出发 · 午间轻松漫步`;
                    if (h < 17) return `${startTime} 出发 · 午后光影正好`;
                    if (h < 19) return `${startTime} 出发 · 蓝调时刻正好`;
                    return `${startTime} 出发 · 夜间灯光氛围佳`;
                  })()}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOptimizeOrder}
                  disabled={stops.length < 3}
                  className="px-3 py-1.5 rounded-full bg-[#1E4D3B] text-white text-[11px] font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  顺路优化 ↗
                </button>
                <button
                  type="button"
                  onClick={onClearRoute}
                  title="重置路线"
                  className="w-7 h-7 rounded-full border border-[#1E4D3B]/20 bg-white flex items-center justify-center text-[#5E6B64] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 中间滚动列表：左 70% 信息 + 右 30% 实拍图（w-[96px] h-[58px]）+ 高德导航 ↗ */}
        {!isCollapsed && (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll px-4 py-2.5">
            {stops.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-[13px] font-semibold text-[#1F2924]">当前行程为空</p>
                <button
                  type="button"
                  onClick={() => onImportPreset(presetRoutes[1] || presetRoutes[0])}
                  className="mt-3 px-4 py-2 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12px] font-semibold cursor-pointer"
                >
                  载入推荐路线
                </button>
              </div>
            ) : (
              <div className="relative">
                {timeline.entries.map((entry) => {
                  const { stop, index: idx, segmentAfter: seg, arriveText, leaveText } = entry;
                  const isLast = idx === timeline.entries.length - 1;
                  const isEditing = editingStopUid === stop.uid;
                  const isFree = (stop.cost ?? 0) === 0;
                  const thumbSrc = ALL_POI_IMAGE_MAP.get(stop.poiId);
                  const nextStop = timeline.entries[idx + 1]?.stop;
                  const m = seg?.metroPlan;
                  const isMetro = Boolean(
                    nextStop &&
                      seg &&
                      seg.mode === 'metro' &&
                      seg.label !== '跨江轮渡' &&
                      m &&
                      !m.sameStation &&
                      m.stationCount > 0
                  );

                  return (
                    <div key={`m-${stop.uid}`} className="relative pb-3">
                      {!isLast && (
                        <span className="absolute left-[9.5px] top-6 bottom-0 border-l-[1.5px] border-dashed border-[#1E4D3B]/30 pointer-events-none" />
                      )}

                      <div className="flex items-start gap-2.5">
                        {/* 左 70% 信息区 */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleStopChecked(stop.uid)}
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10.5px] font-bold shrink-0 cursor-pointer z-10 ${
                                stop.checked ? 'bg-[#B84A39] text-white' : 'bg-[#1E4D3B] text-white'
                              }`}
                            >
                              {stop.checked ? '✓' : idx + 1}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStopUid(isEditing ? null : stop.uid)}
                              className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                            >
                              <span
                                className={`text-[14.5px] font-bold truncate ${
                                  stop.checked ? 'line-through text-[#8D857B]' : 'text-[#1E2E28]'
                                }`}
                              >
                                {stop.name}
                              </span>
                              <span className="px-1.5 py-[1px] rounded bg-[#EFECE3] text-[9.5px] text-[#5E6B64] shrink-0">
                                {getMobileTag(stop, idx)}
                              </span>
                            </button>
                          </div>

                          <div className="pl-7 mt-0.5 text-[11px] text-[#6B756F] tabular-nums">
                            {arriveText} - {leaveText} · 停留 {stop.stayMinutes} 分钟 ·{' '}
                            <span className={isFree ? 'text-[#1E4D3B]' : 'text-[#B84A39]'}>
                              {isFree ? '✓ 免费' : `¥${stop.cost}`}
                            </span>
                          </div>

                          {/* 点击站名原地展开编辑/排序/移除 */}
                          {isEditing && (
                            <div className="ml-7 mt-1.5 p-2 rounded-lg bg-white border border-[#1E4D3B]/18 space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5 text-[10px] text-[#5C6B63]">
                                <label>
                                  停留(分)
                                  <input
                                    type="number"
                                    min={0}
                                    value={stop.stayMinutes}
                                    onChange={(e) =>
                                      onUpdateStop(stop.uid, { stayMinutes: Math.max(0, Number(e.target.value) || 0) })
                                    }
                                    className="mt-0.5 w-full rounded bg-[#FAF7F0] border border-[#1E4D3B]/20 px-1.5 py-0.5 text-[11px] text-[#1F2924] outline-none"
                                  />
                                </label>
                                <label>
                                  花费(元)
                                  <input
                                    type="number"
                                    min={0}
                                    value={stop.cost}
                                    onChange={(e) =>
                                      onUpdateStop(stop.uid, { cost: Math.max(0, Number(e.target.value) || 0) })
                                    }
                                    className="mt-0.5 w-full rounded bg-[#FAF7F0] border border-[#1E4D3B]/20 px-1.5 py-0.5 text-[11px] text-[#1F2924] outline-none"
                                  />
                                </label>
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => onMoveStop(idx, -1)}
                                  className="px-1.5 py-0.5 rounded bg-[#EBF0E8] text-[#1E4D3B] text-[10px] disabled:opacity-35 cursor-pointer"
                                >
                                  ↑上移
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === stops.length - 1}
                                  onClick={() => onMoveStop(idx, 1)}
                                  className="px-1.5 py-0.5 rounded bg-[#EBF0E8] text-[#1E4D3B] text-[10px] disabled:opacity-35 cursor-pointer"
                                >
                                  ↓下移
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveStop(stop.uid)}
                                  className="ml-auto px-1.5 py-0.5 rounded bg-[#B84A39]/12 text-[#B84A39] text-[10px] font-semibold cursor-pointer"
                                >
                                  移除
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 站间交通指引 */}
                          {seg && nextStop && (
                            <div className="pl-7 mt-1.5">
                              {isMetro && m ? (
                                <div className="rounded-lg bg-[#F5EFE2] border border-[#C89B54]/30 px-2 py-1.5 space-y-0.5">
                                  <div className="flex items-start flex-wrap gap-1 text-[10.5px] font-semibold text-[#1E2E28] leading-snug">
                                    <span className="w-3.5 h-3.5 rounded-full bg-[#1E4D3B] text-white text-[8px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                      M
                                    </span>
                                    <span
                                      style={{ backgroundColor: m.lineColor }}
                                      className="px-1 py-[0.5px] rounded text-white text-[9px] font-bold shrink-0"
                                    >
                                      {m.lineLabel}
                                    </span>
                                    <span className="break-words">
                                      {m.fromStation} → {m.toStation}（坐 {m.stationCount} 站）
                                    </span>
                                  </div>
                                  <div className="text-[9.5px] text-[#6B6559] pl-4">
                                    步行至站口约 {m.walkToStationMin} 分钟 · 全程约 {m.totalMinutes} 分钟 · ¥{m.cost}
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-start gap-1 text-[10.5px] text-[#5E6B64]">
                                  <Footprints className="w-3 h-3 mt-0.5 text-[#1E4D3B] shrink-0" />
                                  <div className="leading-tight">
                                    <div className="font-medium text-[#2C3531]">
                                      步行 {Math.round(seg.km * 1000)}m · 约 {seg.minutes} 分钟
                                    </div>
                                    <div className="text-[9.5px] text-[#7D8680]">
                                      沿{nextStop.name.slice(0, 4)}方向 · 梧桐大道
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 右 30% 圆角实拍小图（w-[96px] h-[58px]）+ 高德导航 ↗ */}
                        <div className="w-[96px] shrink-0 flex flex-col gap-1.5">
                          <div
                            className="w-full h-[58px] rounded-md overflow-hidden bg-[#EFECE3] border border-[#1E4D3B]/10 cursor-pointer"
                            onClick={() => onFocusStop(stop)}
                          >
                            <PoiImage
                              src={thumbSrc}
                              alt={stop.name}
                              category={stop.category}
                              className="w-full h-full"
                            />
                          </div>
                          <a
                            href={buildAmapNavUrl(stop.name, stop.lat, stop.lng, stop.nextMode ?? travelMode)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-1 rounded-md bg-white border border-[#1E4D3B]/20 text-[#1E4D3B] text-[12px] font-semibold inline-flex items-center justify-center whitespace-nowrap"
                          >
                            高德导航 ↗
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 底部固定双层 4 按钮栏 + 安全距 */}
        {!isCollapsed && (
          <div className="shrink-0 px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] border-t border-[#1E4D3B]/10 bg-[#FAF7F0] space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={stops.length === 0}
                onClick={onOpenPoster}
                className="h-[46px] rounded-lg bg-[#1E4D3B] text-white text-[13.5px] font-bold disabled:opacity-40 cursor-pointer"
              >
                导出海报 ▾
              </button>
              <button
                type="button"
                disabled={!routeLinks}
                onClick={() => {
                  if (routeLinks?.amapUrl) window.open(routeLinks.amapUrl, '_blank', 'noopener,noreferrer');
                }}
                className="h-[46px] rounded-lg bg-white border border-[#1E4D3B]/35 text-[#1E4D3B] text-[13.5px] font-bold disabled:opacity-40 cursor-pointer"
              >
                整线导航
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={stops.length === 0}
                onClick={onCopyWechatCopy}
                className="h-[40px] rounded-lg bg-white border border-[#1E4D3B]/20 text-[12.5px] font-medium text-[#2C3531] disabled:opacity-40 cursor-pointer"
              >
                复制行程文字
              </button>
              <button
                type="button"
                disabled={stops.length === 0}
                onClick={onCopyCopywriting}
                className="h-[40px] rounded-lg bg-white border border-[#1E4D3B]/20 text-[12.5px] font-medium text-[#2C3531] disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <span className="px-1 py-[1px] rounded-[3px] bg-[#E23B3B] text-white text-[8.5px] font-bold leading-none">
                  小红书
                </span>
                <span>小红书文案</span>
              </button>
            </div>
            <div className="text-center text-[10px] text-[#7D8680]">
              已生成 {stops.length} 个站点 · 适合半日 Citywalk ♡
            </div>
          </div>
        )}
      </section>
    );
  };

  return (
    <>
      <DesktopRouteSidebar
        routeTitle={routeTitle}
        stops={stops}
        summary={summary}
        timeline={timeline}
        startTime={startTime}
        onStartTimeChange={onStartTimeChange}
        onOptimizeOrder={onOptimizeOrder}
        onClearRoute={onClearRoute}
        onFocusStop={onFocusStop}
        onOpenPoster={onOpenPoster}
        onOpenWholeRouteNav={() => {
          if (routeLinks?.amapUrl) window.open(routeLinks.amapUrl, '_blank', 'noopener,noreferrer');
        }}
        onCopyWechatCopy={onCopyWechatCopy}
        onCopyCopywriting={onCopyCopywriting}
        travelMode={travelMode}
        poiImageMap={ALL_POI_IMAGE_MAP}
      />

      {renderMobileSheet()}
    </>
  );
};

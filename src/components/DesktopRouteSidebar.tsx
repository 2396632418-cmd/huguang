import React from 'react';
import {
  ArrowUpRight,
  Clock,
  Flag,
  Footprints,
  MapPin,
  RotateCcw,
  TrainFront,
} from 'lucide-react';
import { planMetroLeg } from '../data/metroStations';
import { evaluateRouteSavvyMetrics } from '../utils/pitfalls';
import { RouteStop, RouteSummary, TravelMode } from '../types';
import { formatDuration } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';
import { buildAmapNavUrl } from '../utils/openAmap';
import { PoiImage } from './PoiImage';

interface DesktopRouteSidebarProps {
  routeTitle: string;
  stops: RouteStop[];
  summary: RouteSummary;
  timeline: ItineraryTimeline;
  startTime: string;
  onStartTimeChange: (time: string) => void;
  onOptimizeOrder: () => void;
  onClearRoute: () => void;
  onFocusStop: (stop: RouteStop) => void;
  onOpenPoster: () => void;
  onOpenWholeRouteNav: () => void;
  onCopyWechatCopy?: () => void;
  onCopyCopywriting: () => void;
  travelMode: TravelMode;
  poiImageMap: Map<string, string>;
}

/** 基于上海真实地铁站坐标匹配（杜绝编造不存在的地铁站名与 0 站收费） */
function getRealMetroPair(fromStop: RouteStop, toStop: RouteStop) {
  const plan = planMetroLeg(fromStop, toStop);
  return {
    lineLabel: plan.lineLabel,
    lineColor: plan.lineColor,
    fromStation: plan.fromStation,
    toStation: plan.toStation,
    count: plan.stationCount,
    isTransfer: plan.isTransfer,
    transferStation: plan.transferStation,
    transferLine: plan.transferLine,
    transferLineColor: plan.transferLineColor,
    firstLegStations: plan.firstLegStations,
    secondLegStations: plan.secondLegStations,
    tip: `步行至站口约 ${plan.walkToStationMin} 分钟 · 全程约 ${plan.totalMinutes} 分钟 · ¥${plan.cost}`,
  };
}

/** 轻量场景小标签（如 历史建筑 / 网红街区 / 文艺小店 / 生活气息） */
function getStopTag(stop: RouteStop, idx: number): string {
  if (stop.category === 'landmark') return '历史建筑';
  if (stop.category === 'park') return '公园绿地';
  if (stop.category === 'shopping') return '商圈漫游';
  const tags = ['网红街区', '文艺小店', '生活气息', '梧桐慢行'];
  return tags[idx % tags.length];
}

export const DesktopRouteSidebar: React.FC<DesktopRouteSidebarProps> = ({
  routeTitle,
  stops,
  summary,
  timeline,
  startTime,
  onStartTimeChange,
  onOptimizeOrder,
  onClearRoute,
  onFocusStop,
  onOpenPoster,
  onOpenWholeRouteNav,
  onCopyWechatCopy,
  onCopyCopywriting,
  travelMode,
  poiImageMap,
}) => {
  const firstDistrict = stops[0]?.district || '徐汇区';
  const totalCost = Math.round(timeline.totalTicketCost + timeline.totalTransportCost);
  const savvy = evaluateRouteSavvyMetrics(stops);

  return (
    <aside className="hidden lg:flex fixed top-[60px] left-0 bottom-0 w-[392px] z-20 bg-[#FAF7F0] border-r border-[#1E4D3B]/12 flex-col overflow-hidden">
      {/* 1. 头部标题与淡朱砂红邮戳区 */}
      <div className="px-5 pt-4 pb-2 flex items-start justify-between gap-2 shrink-0 relative">
        <div className="min-w-0 flex-1 pr-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B84A39]">
            <MapPin className="w-3 h-3" />
            <span>{firstDistrict} · 梧桐街区</span>
          </div>
          <h1 className="mt-1 text-[20px] font-extrabold text-[#1E4D3B] tracking-tight leading-snug whitespace-nowrap truncate font-serif-cn">
            {routeTitle || '我的沪逛漫游路线'}
          </h1>
        </div>

        {/* 右侧复古淡朱砂红邮戳（带梧桐叶细线简笔画，-6deg） */}
        <div className="relative shrink-0 pt-0.5">
          <svg
            className="w-9 h-9 text-[#1E4D3B]/22 absolute -left-6 -top-1 pointer-events-none"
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
          <div className="w-[56px] h-[56px] rounded-full border border-[#B84A39]/55 text-[#B84A39]/80 flex flex-col items-center justify-center -rotate-6 bg-[#FAF7F0]/75 select-none shadow-[inset_0_0_0_2px_rgba(184,74,57,0.16)]">
            <span className="text-[6px] font-bold tracking-[0.06em] leading-none">
              SHANGHAI
            </span>
            <span className="w-7 h-[1px] bg-[#B84A39]/35 my-0.5" />
            <span className="text-[6px] font-bold tracking-[0.05em] leading-none">
              CITYWALK
            </span>
          </div>
        </div>
      </div>

      {/* 2. 三栏简洁无框统计行 + 省心指标与闭馆避雷提醒 */}
      <div className="mx-5 py-2 border-y border-[#1E4D3B]/10 grid grid-cols-3 divide-x divide-[#1E4D3B]/12 text-center shrink-0 tabular-nums">
        <div className="px-1">
          <div className="text-[14px] font-bold text-[#1E4D3B]">{summary.totalDistanceKm} km</div>
          <div className="text-[10px] text-[#6B756F]">总里程</div>
        </div>
        <div className="px-1">
          <div className="text-[14px] font-bold text-[#1E4D3B] whitespace-nowrap">
            约 {timeline.totalMinutes > 0 ? formatDuration(timeline.totalMinutes) : '0分'}
          </div>
          <div className="text-[10px] text-[#6B756F]">预计用时</div>
        </div>
        <div className="px-1">
          <div className="text-[14px] font-bold text-[#1E4D3B]">预计 ¥{totalCost}</div>
          <div className="text-[10px] text-[#6B756F]">人均花费</div>
        </div>
      </div>

      {stops.length > 0 && (
        <div className="mx-5 mt-1.5 space-y-1 shrink-0">
          <div className="text-[10.5px] font-medium text-[#1E4D3B] bg-[#EBF0E8]/75 rounded-lg px-2.5 py-1 flex items-center justify-center gap-1.5 tabular-nums">
            <span>{savvy.closedStops.length === 0 ? '避开闭馆 ✓' : `含 ${savvy.closedStops.length} 处闭馆`}</span>
            <span className="opacity-40">·</span>
            <span>{savvy.isSmooth ? '顺路度高' : '跨区较多'}</span>
            <span className="opacity-40">·</span>
            <span>预计排队 {savvy.estQueueMinutes} 分钟</span>
          </div>
          {savvy.closedStops.length > 0 && (
            <div className="text-[10.5px] text-[#B84A39] bg-[#B84A39]/10 rounded-lg px-2.5 py-1 leading-snug">
              避雷提醒：行程中「{savvy.closedStops[0].name}」今日闭馆，建议调整至周二~周日前往
            </div>
          )}
        </div>
      )}

      {/* 3. 出发时间 & 顺路优化行 */}
      <div className="px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-[#1E4D3B]/8">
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
          <div className="text-[10px] text-[#7D8680] mt-0.5 pl-5">
            上午 {startTime} 出发 · 梧桐光影正好
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOptimizeOrder}
            disabled={stops.length < 3}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[11.5px] font-semibold disabled:opacity-40 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>顺路优化</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onClearRoute}
            title="重置路线"
            className="w-7 h-7 rounded-full border border-[#1E4D3B]/20 bg-white flex items-center justify-center text-[#5E6B64] hover:text-[#1E4D3B] hover:border-[#1E4D3B] cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4. 中间核心：一屏 5 站紧凑时间轴列表 */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll px-5 py-2.5">
        {stops.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[12.5px] text-[#6B756F]">
            点击地图或搜索添加你的第 1 个上海站点
          </div>
        ) : (
          <div className="relative">
            {timeline.entries.map((entry, idx) => {
              const { stop, segmentAfter: seg, arriveText, leaveText } = entry;
              const isLast = idx === timeline.entries.length - 1;
              const thumbSrc = poiImageMap.get(stop.poiId);
              const isFree = (stop.cost ?? 0) === 0;
              const nextStop = timeline.entries[idx + 1]?.stop;
              const metroPlan = seg?.metroPlan ?? (nextStop ? planMetroLeg(stop, nextStop) : null);
              const showMetro = Boolean(
                nextStop &&
                  seg &&
                  seg.mode === 'metro' &&
                  seg.label !== '跨江轮渡' &&
                  metroPlan &&
                  !metroPlan.sameStation &&
                  metroPlan.stationCount > 0
              );

              return (
                <div key={stop.uid} className="relative pb-2.5">
                  {/* 左侧串联虚线 */}
                  {!isLast && (
                    <span className="absolute left-[9.5px] top-6 bottom-0 border-l-[1.5px] border-dashed border-[#1E4D3B]/25 pointer-events-none" />
                  )}

                  {/* 站点主行（左 72% 信息 + 右 28% 缩略图与高德导航） */}
                  <div className="flex items-start gap-2.5">
                    <div className="flex-1 min-w-0">
                      <div
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={() => onFocusStop(stop)}
                      >
                        <span className="w-5 h-5 rounded-full bg-[#1E4D3B] text-white text-[11px] font-bold flex items-center justify-center shrink-0 z-10">
                          {idx + 1}
                        </span>
                        <span className="text-[14px] font-bold text-[#1E2E28] truncate">
                          {stop.name}
                        </span>
                        <span className="px-1.5 py-[1px] rounded bg-[#EFECE3] text-[9.5px] text-[#5E6B64] shrink-0">
                          {getStopTag(stop, idx)}
                        </span>
                      </div>

                      <div className="pl-7 mt-0.5 text-[11px] text-[#6B756F] tabular-nums truncate">
                        {arriveText} - {leaveText} · 停留 {stop.stayMinutes} 分钟 ·{' '}
                        <span className={isFree ? 'text-[#1E4D3B]' : 'text-[#B84A39]'}>
                          {isFree ? '✓ 免费' : `¥${stop.cost}`}
                        </span>
                      </div>

                      {/* 显式午餐/歇脚行，避免时间轴出现未标注空档 */}
                      {entry.insertLunchAfter && entry.lunchStartText && entry.lunchEndText && (
                        <div className="pl-7 mt-1.5">
                          <div className="inline-flex items-center gap-1.5 rounded-md bg-[#FBF4E4] border border-[#C89B54]/35 px-2 py-1 text-[10px] text-[#7D5E24] font-medium tabular-nums">
                            <span>🍜 午餐/歇脚</span>
                            <span>{entry.lunchStartText} - {entry.lunchEndText}</span>
                          </div>
                        </div>
                      )}

                      {/* 站间交通行 */}
                      {seg && nextStop && (
                        <div className="pl-7 mt-1.5">
                          {showMetro && metroPlan ? (() => {
                            const m = getRealMetroPair(stop, nextStop);
                            return (
                              <div className="rounded-lg bg-[#F5EFE2] border border-[#C89B54]/30 px-2.5 py-1.5 space-y-0.5">
                                <div className="flex items-start flex-wrap gap-1 text-[10.5px] text-[#1E2E28] font-medium leading-snug">
                                  <TrainFront className="w-3 h-3 text-[#1E4D3B] shrink-0 mt-0.5" />
                                  <span
                                    style={{ backgroundColor: m.lineColor }}
                                    className="px-1.5 py-[0.5px] rounded text-white text-[9px] font-bold shrink-0"
                                  >
                                    {m.lineLabel}
                                  </span>
                                  {m.isTransfer && m.transferLine && m.transferStation ? (
                                    <span className="break-words">
                                      {m.fromStation}（{m.firstLegStations}站）→ {m.transferStation}换乘
                                      <span
                                        style={{ backgroundColor: m.transferLineColor }}
                                        className="mx-1 px-1 py-[0.5px] rounded text-white text-[9px] font-bold"
                                      >
                                        {m.transferLine}
                                      </span>
                                      （{m.secondLegStations}站）→ {m.toStation}
                                    </span>
                                  ) : (
                                    <span className="break-words">
                                      {m.fromStation} → {m.toStation}（坐 {m.count} 站）
                                    </span>
                                  )}
                                </div>
                                <div className="text-[9.5px] text-[#6B6559] pl-4 leading-snug">
                                  {m.tip}
                                </div>
                              </div>
                            );
                          })() : (
                            <div className="flex items-start gap-1 text-[10.5px] text-[#5E6B64]">
                              <Footprints className="w-3 h-3 mt-0.5 text-[#1E4D3B] shrink-0" />
                              <div className="min-w-0 leading-tight">
                                <div className="font-medium text-[#2C3531]">
                                  {seg.label === '跨江轮渡'
                                    ? `⛴️ 跨江轮渡 · 约 ${seg.minutes} 分钟 · ${seg.costText}`
                                    : `${seg.label} ${Math.round(seg.km * 1000)}m · 约 ${seg.minutes} 分钟${seg.cost > 0 ? ` · ${seg.costText}` : ''}`}
                                </div>
                                <div className="text-[9.5px] text-[#7D8680] truncate">
                                  {seg.subTip || `沿${nextStop.name.slice(0, 6)}方向`}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 终点小红旗 */}
                      {isLast && (
                        <div className="pl-7 mt-1 inline-flex items-center gap-1 text-[10.5px] font-medium text-[#B84A39]">
                          <Flag className="w-3 h-3 fill-[#B84A39]" />
                          <span>终点 · 自由返程</span>
                        </div>
                      )}
                    </div>

                    {/* 右侧 30% 圆角实拍小图 + 高德导航 ↗ */}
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
                        className="w-full py-1 rounded-md bg-white border border-[#1E4D3B]/20 hover:border-[#1E4D3B] text-[#1E4D3B] text-[12px] font-semibold inline-flex items-center justify-center gap-0.5 transition-colors whitespace-nowrap"
                      >
                        <span>高德导航</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. 底部吸底操作栏（紧凑 2 行 4 按钮 + 居中手账提示） */}
      <footer className="px-5 py-3 border-t border-[#1E4D3B]/10 bg-[#FAF7F0] space-y-2 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onOpenPoster}
            className="h-9 rounded-lg bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
          >
            导出海报 ▾
          </button>
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onOpenWholeRouteNav}
            className="h-9 rounded-lg bg-white border border-[#1E4D3B]/28 hover:border-[#1E4D3B] text-[#1E4D3B] text-[12px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
          >
            整线导航
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onCopyWechatCopy}
            className="h-8 rounded-lg bg-white border border-[#1E4D3B]/20 hover:border-[#1E4D3B]/60 text-[#2C3531] text-[11.5px] font-medium disabled:opacity-40 cursor-pointer transition-colors"
          >
            复制行程文字
          </button>
          <button
            type="button"
            disabled={stops.length === 0}
            onClick={onCopyCopywriting}
            className="h-8 rounded-lg bg-white border border-[#1E4D3B]/20 hover:border-[#1E4D3B]/60 text-[#2C3531] text-[11.5px] font-medium disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <span className="px-1 py-[1px] rounded-[3px] bg-[#E23B3B] text-white text-[8px] font-bold leading-none">
              小红书
            </span>
            <span>小红书文案</span>
          </button>
        </div>

        <div className="flex items-center justify-between text-[10px] text-[#7D8680] pt-0.5">
          <span>已生成 {stops.length} 个站点 · 适合半日 Citywalk ♡</span>
          <a
            href="#/share/current"
            className="font-semibold text-[#1E4D3B] hover:text-[#B84A39] whitespace-nowrap"
          >
            一起逛 · 群投票 →
          </a>
        </div>
      </footer>
    </aside>
  );
};

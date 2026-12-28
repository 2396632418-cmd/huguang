import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Footprints,
  Heart,
  MapPin,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { PoiItem, RouteStop, TravelMode } from '../types';
import { formatDuration } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';
import { openAmapNavigation } from '../utils/openAmap';
import { PoiImage } from './PoiImage';

interface RouteTicketViewProps {
  routeId?: string;
  routeTitle: string;
  subtitle?: string;
  stops: RouteStop[];
  allPois: PoiItem[];
  timeline: ItineraryTimeline;
  travelMode: TravelMode;
  totalDistanceKm: number;
  isFavorite: boolean;
  onBack: () => void;
  onToggleFavorite: () => void;
  onShare: () => void;
  onOpenPoster: () => void;
  onCopyWechatCopy: () => void;
  onCopyXiaohongshuCopy: () => void;
  onToast: (msg: string) => void;
}

/** 根据行政区生成英文邮戳文字 */
function getStampEnglish(district: string): string {
  if (district.includes('虹口')) return 'HONGKOU WALK';
  if (district.includes('徐汇')) return 'XUHUI WALK';
  if (district.includes('黄浦')) return 'HUANGPU WALK';
  if (district.includes('静安')) return 'JINGAN WALK';
  if (district.includes('浦东')) return 'PUDONG WALK';
  if (district.includes('杨浦')) return 'YANGPU WALK';
  if (district.includes('长宁')) return 'CHANGNING WALK';
  return 'SHANGHAI WALK';
}

export const RouteTicketView: React.FC<RouteTicketViewProps> = ({
  routeTitle,
  subtitle,
  stops,
  allPois,
  timeline,
  travelMode,
  totalDistanceKm,
  isFavorite,
  onBack,
  onToggleFavorite,
  onShare,
  onOpenPoster,
  onCopyWechatCopy,
  onCopyXiaohongshuCopy,
  onToast,
}) => {
  const [expanded, setExpanded] = useState(false);

  const poiMap = useMemo(() => {
    const m = new Map<string, PoiItem>();
    allPois.forEach((p) => m.set(p.id, p));
    return m;
  }, [allPois]);

  const stopEntries = timeline.entries;

  const totalCost = Math.round(timeline.totalTicketCost + timeline.totalTransportCost);
  const firstDistrict = stops[0]?.district || '上海市';
  const stampEn = getStampEnglish(firstDistrict);

  const displaySubtitle =
    subtitle ||
    (stops.length >= 2
      ? '老建筑 · 梧桐 · 甜点与旧时光，一条不赶路的半日线'
      : '收藏你独有的上海慢行路线');

  // 默认展示前 2 站完整票根卡，其余折叠为预告行
  const visibleCount = expanded || stopEntries.length <= 2 ? stopEntries.length : 2;
  const remainingCount = Math.max(0, stopEntries.length - visibleCount);
  const previewNextStop = remainingCount > 0 ? stopEntries[visibleCount]?.stop : null;

  const handleWholeRouteNavi = () => {
    const target = stops[0];
    if (!target) {
      onToast('当前路线暂无站点');
      return;
    }
    openAmapNavigation(target.name, target.lat, target.lng, travelMode);
    onToast(`已唤起高德导航至起点「${target.name}」`);
  };

  return (
    <div
      className="min-h-screen bg-[#FAF6EE] text-[#1E2E28]"
      style={{
        backgroundImage:
          'radial-gradient(rgba(30,77,59,0.035) 0.75px, transparent 0.75px)',
        backgroundSize: '12px 12px',
      }}
    >
      {/* 居中手账竖版容器（手机端 100% 全屏，PC 端精致票根列） */}
      <div className="max-w-[460px] mx-auto min-h-screen flex flex-col bg-[#FAF6EE] shadow-[0_0_60px_rgba(30,77,59,0.06)] relative">
        {/* ===== 一、顶部操作栏（48px） ===== */}
        <header className="h-12 px-4 flex items-center justify-between sticky top-0 z-30 bg-[#FAF6EE]/92 backdrop-blur-md">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回"
            className="w-9 h-9 rounded-full bg-white border border-[#1E4D3B]/12 shadow-[0_2px_8px_rgba(30,77,59,0.06)] flex items-center justify-center text-[#1E4D3B] hover:bg-[#EBF0E8] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4.5 h-4.5 stroke-[2]" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2ECD9] border border-[#EBF0E8] text-[12px] font-medium text-[#1E4D3B]">
            <Footprints className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>人文漫步 · 上海</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onShare}
              aria-label="分享路线"
              className="w-9 h-9 rounded-full bg-white border border-[#1E4D3B]/12 shadow-[0_2px_8px_rgba(30,77,59,0.06)] flex items-center justify-center text-[#1E4D3B] hover:bg-[#EBF0E8] transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 stroke-[1.8]" />
            </button>
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label="收藏路线"
              className={`w-9 h-9 rounded-full border shadow-[0_2px_8px_rgba(30,77,59,0.06)] flex items-center justify-center transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-[#B84A39] border-[#B84A39] text-white'
                  : 'bg-white border-[#1E4D3B]/12 text-[#1E4D3B] hover:bg-[#EBF0E8]'
              }`}
            >
              <Heart className={`w-4 h-4 stroke-[1.8] ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </header>

        {/* ===== 二、路线标题与邮戳区 ===== */}
        <section className="px-4 pt-2 pb-3 flex items-start justify-between gap-2 relative overflow-hidden">
          <div className="w-[72%] min-w-0 pr-1">
            <h1 className="text-[22px] sm:text-[24px] font-bold text-[#1E4D3B] leading-[1.28] tracking-tight font-serif-cn">
              {routeTitle}
            </h1>
            <p className="mt-1.5 text-[13px] text-[#5E6B64] leading-relaxed inline-flex items-center flex-wrap gap-1">
              <span>{displaySubtitle}</span>
              <span className="text-[#B84A39]/80 text-[13px] leading-none" aria-hidden="true">♡</span>
            </p>
          </div>

          {/* 右侧：梧桐细线小插画 + 朱砂红复古双环邮戳（76×76，-8deg） */}
          <div className="w-[28%] relative flex justify-end items-start pt-0.5 shrink-0">
            {/* 背景淡绿细线梧桐叶装饰 */}
            <svg
              className="absolute -top-2 right-12 w-12 h-12 text-[#1E4D3B]/18 pointer-events-none"
              viewBox="0 0 48 48"
              fill="none"
            >
              <path
                d="M24 42V14M24 26L14 18M24 22L34 16M24 32L16 27M24 14L20 6L24 10L28 6L24 14Z"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <div className="w-[76px] h-[76px] rounded-full border-[2px] border-[#B84A39]/80 text-[#B84A39] p-[3px] -rotate-8 bg-[#FAF6EE]/70 shadow-[inset_0_0_0_1px_rgba(184,74,57,0.3)] flex flex-col items-center justify-center text-center select-none shrink-0">
              <span className="text-[6px] font-bold tracking-[0.1em] leading-tight uppercase">
                {stampEn}
              </span>
              <svg className="w-6 h-6 my-0.5 text-[#B84A39]" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 20V7M12 13L8 10M12 11L16 8.5M12 7C9.5 7 8 5.2 8 3.8C10 3.8 11.2 4.8 12 6.2C12.8 4.8 14 3.8 16 3.8C16 5.2 14.5 7 12 7Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[6.5px] font-bold tracking-[0.06em] border-t border-[#B84A39]/45 pt-0.5 w-11">
                SHANGHAI·漫步
              </span>
            </div>
          </div>
        </section>

        {/* ===== 三、墨绿汇总数据横幅 ===== */}
        <section className="mx-4 py-3 px-4 rounded-[12px] bg-[#1E4D3B] text-white shadow-[0_6px_18px_rgba(30,77,59,0.18)]">
          <div className="grid grid-cols-3 divide-x divide-white/20 text-center">
            <div className="px-1">
              <div className="inline-flex items-center gap-1 text-[14.5px] font-bold tabular-nums">
                <TrendingUp className="w-3.5 h-3.5 opacity-85" />
                <span>{totalDistanceKm.toFixed(2)} km</span>
              </div>
              <div className="text-[10.5px] text-white/75 mt-0.5">总里程</div>
            </div>
            <div className="px-1">
              <div className="inline-flex items-center gap-1 text-[14.5px] font-bold tabular-nums">
                <Clock className="w-3.5 h-3.5 opacity-85" />
                <span>约 {formatDuration(timeline.totalMinutes)}</span>
              </div>
              <div className="text-[10.5px] text-white/75 mt-0.5">预计总时长</div>
            </div>
            <div className="px-1">
              <div className="inline-flex items-center gap-0.5 text-[14.5px] font-bold tabular-nums">
                <span>预计</span>
                <span className="opacity-85 ml-0.5">¥</span>
                <span>{totalCost}</span>
              </div>
              <div className="text-[10.5px] text-white/75 mt-0.5">交通+门票预估</div>
            </div>
          </div>
        </section>

        {/* ===== 四、中段：垂直时间轴 + 票根式站点 + 详细地铁/步行卡 ===== */}
        <main className="flex-1 px-4 pt-5 pb-32">
          <div className="relative pl-7">
            {/* 贯穿左侧的 1.5px 灰绿虚线时间轴 */}
            <div className="absolute left-[11px] top-4 bottom-6 border-l-[1.5px] border-dashed border-[#1E4D3B]/32" />

            {stopEntries.slice(0, visibleCount).map((entry, idx) => {
              const stop = entry.stop;
              const poi = poiMap.get(stop.poiId);
              const seqNum = String(idx + 1).padStart(2, '0');
              const isFree = (stop.cost ?? 0) === 0;
              const shortText =
                poi?.shortComment ||
                stop.note ||
                poi?.description?.slice(0, 34) ||
                `${stop.district}慢行打卡点，节奏舒缓适合停留拍照`;
              const nextStopEntry = stopEntries[idx + 1];
              const nextSeg = entry.segmentAfter;

              // 严格共用 timeline.entries[].segmentAfter 同一份段数据（禁止票根页二次计算）
              const metroPlan = nextSeg?.metroPlan;
              const showMetro = Boolean(
                nextSeg &&
                  nextSeg.mode === 'metro' &&
                  nextSeg.label !== '跨江轮渡' &&
                  metroPlan &&
                  !metroPlan.sameStation &&
                  metroPlan.stationCount > 0
              );

              return (
                <div key={stop.uid} className="mb-3.5 relative">
                  {/* 卡片角落点缀极小朱砂红星花 */}
                  {idx % 2 === 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 -right-1 text-[#B84A39]/75 text-[11px] font-serif-cn select-none pointer-events-none z-20"
                    >
                      *
                    </span>
                  )}

                  {/* 票根式站点卡片 */}
                  <article className="bg-white rounded-[12px] border border-[#1E4D3B]/12 shadow-[0_3px_12px_rgba(30,77,59,0.06)] flex items-stretch relative overflow-visible">
                    {/* 左右边缘极小半圆撕票缺口 */}
                    <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#FAF6EE] z-20 pointer-events-none" />
                    <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#FAF6EE] border-l border-[#1E4D3B]/12 z-20 pointer-events-none" />

                    {/* 左侧朱砂红竖向序号色块（w-[42px]，大号白字靠上，去掉 STOP 与多余红点） */}
                    <div className="w-[42px] shrink-0 bg-[#B84A39] text-white rounded-l-[11px] flex flex-col items-center justify-start pt-3.5 relative select-none">
                      <span className="font-mono text-[20px] font-bold tracking-tight leading-none">
                        {seqNum}
                      </span>
                    </div>

                    {/* 卡片主体：左 66% 内容 + 右 34% 拍立得与导航 */}
                    <div className="flex-1 min-w-0 p-3 flex gap-2.5 items-stretch">
                      <div className="w-[65%] min-w-0 flex flex-col justify-between gap-1.5">
                        <div>
                          <div className="flex items-center flex-wrap gap-1.5">
                            <h2 className="text-[19px] font-bold text-[#1E4D3B] leading-tight tracking-tight truncate font-serif-cn">
                              {stop.name}
                            </h2>
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#F2F3F0] text-[10px] font-medium text-[#5E6B64] shrink-0">
                              <MapPin className="w-2.5 h-2.5" />
                              {stop.district}
                            </span>
                          </div>

                          {/* 时间与停留/免费胶囊 */}
                          <div className="mt-1.5 flex items-center flex-wrap gap-1.5 text-[10.5px]">
                            <span className="inline-flex items-center gap-0.5 text-[#5E6B64] font-medium tabular-nums">
                              <Clock className="w-3 h-3" />
                              {entry.arriveText} - {entry.leaveText}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#B84A39]/12 text-[#B84A39] font-semibold">
                              停留 {stop.stayMinutes} 分钟
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EBF0E8] text-[#1E4D3B] font-semibold">
                              {isFree ? '免费' : `¥${stop.cost}`}
                            </span>
                          </div>
                        </div>

                        <p className="text-[12.5px] text-[#5E6B64] leading-[1.45] line-clamp-2">
                          {shortText}
                        </p>
                      </div>

                      {/* 右侧拍立得实拍小图框 + 深墨绿高德导航 */}
                      <div className="w-[35%] shrink-0 flex flex-col justify-between items-center gap-2">
                        <div
                          className={`w-full bg-white p-1 pb-2.5 rounded-[6px] border border-[#1E4D3B]/10 shadow-[0_3px_10px_rgba(30,77,59,0.12)] ${
                            idx % 2 === 0 ? 'rotate-[1.5deg]' : '-rotate-[1.5deg]'
                          }`}
                        >
                          <div className="aspect-[4/3] w-full rounded-[3px] overflow-hidden bg-[#F1EDE4]">
                            <PoiImage
                              src={poi?.imageUrl}
                              alt={stop.name}
                              category={stop.category}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="mt-1 text-center text-[8.5px] font-mono text-[#5E6B64] tracking-wider leading-none truncate">
                            {stop.name.slice(0, 4)} · NO.{seqNum}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openAmapNavigation(stop.name, stop.lat, stop.lng, nextSeg?.mode ?? travelMode)}
                          className="w-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[11px] font-semibold py-1.5 px-1.5 rounded-[8px] inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                        >
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                          <span>高德导航</span>
                        </button>
                      </div>
                    </div>
                  </article>

                  {/* 显式午餐/歇脚块，消除时间轴未标注空档 */}
                  {entry.insertLunchAfter && entry.lunchStartText && entry.lunchEndText && (
                    <div className="mt-3 relative">
                      <span className="absolute -left-[28px] top-2.5 w-4.5 h-4.5 rounded-full bg-[#FBF4E4] border border-[#C89B54]/60 text-[10px] flex items-center justify-center z-10">
                        🍜
                      </span>
                      <div className="px-3 py-2 rounded-[10px] bg-[#FBF4E4] border border-[#C89B54]/35 flex items-center justify-between gap-2 text-[12px] text-[#7D5E24] font-medium">
                        <span>午餐 / 歇脚（60 分钟）</span>
                        <span className="tabular-nums text-[11px]">{entry.lunchStartText} - {entry.lunchEndText}</span>
                      </div>
                    </div>
                  )}

                  {/* 站间交通：统一消费 nextSeg（与地图页 100% 同步） */}
                  {nextStopEntry && nextStopEntry.stop && nextSeg && (
                    <div className="mt-3 relative">
                      {showMetro && metroPlan ? (() => {
                        const lineNum = metroPlan.lineLabel.replace('号线', '');
                        return (
                          <>
                            <span className="absolute -left-[29px] top-4 w-5 h-5 rounded-full bg-[#1E4D3B] text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#FAF6EE] z-10">
                              M
                            </span>
                            <div className="bg-[#F7F6F2] rounded-[12px] border border-[#1E4D3B]/12 px-3 py-2.5 space-y-2">
                              {/* 第 1 行：线路 */}
                              <div className="flex items-center gap-2">
                                <span
                                  style={{ backgroundColor: metroPlan.lineColor }}
                                  className="w-5 h-5 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                                >
                                  {lineNum}
                                </span>
                                <span className="text-[12.5px] font-bold text-[#1E2E28]">
                                  地铁 {metroPlan.lineLabel}
                                </span>
                                {metroPlan.isTransfer && metroPlan.transferLine && (
                                  <span
                                    style={{ backgroundColor: metroPlan.transferLineColor || '#1E4D3B' }}
                                    className="px-1.5 py-0.5 rounded text-white text-[9.5px] font-bold"
                                  >
                                    换乘 {metroPlan.transferLine}
                                  </span>
                                )}
                              </div>

                              {/* 第 2 行：起止站与坐几站 */}
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="min-w-0">
                                  <div className="text-[12px] font-bold text-[#1E2E28] truncate">
                                    ● {metroPlan.fromStation}
                                  </div>
                                  <span className="inline-block mt-0.5 px-1.5 py-[1px] rounded bg-[#EBF0E8] text-[#1E4D3B] text-[9px] font-semibold">
                                    上车
                                  </span>
                                </div>

                                <div className="flex-1 flex items-center gap-1 min-w-[78px]">
                                  <span className="flex-1 border-t border-dashed border-[#B84A39]/55" />
                                  <span className="px-2 py-0.5 rounded-full bg-[#B84A39]/12 text-[#B84A39] text-[10px] font-bold whitespace-nowrap">
                                    {metroPlan.isTransfer
                                      ? `${metroPlan.firstLegStations}+${metroPlan.secondLegStations} 站 →`
                                      : `坐 ${metroPlan.stationCount} 站 →`}
                                  </span>
                                  <span className="flex-1 border-t border-dashed border-[#B84A39]/55" />
                                </div>

                                <div className="min-w-0 text-right">
                                  <div className="text-[12px] font-bold text-[#1E2E28] truncate">
                                    ○ {metroPlan.toStation}
                                  </div>
                                  <span className="inline-block mt-0.5 px-1.5 py-[1px] rounded bg-[#EBF0E8] text-[#1E4D3B] text-[9px] font-semibold">
                                    下车
                                  </span>
                                </div>
                              </div>

                              {/* 第 3 行：步行至站口、全程分钟、票价（严格与时间线一致，无 ¥3 下限） */}
                              <div className="text-[11px] text-[#5E6B64]">
                                步行至站口约 {metroPlan.walkToStationMin} 分钟 · 全程约 {nextSeg.minutes} 分钟 · ¥{nextSeg.cost}
                              </div>

                              {/* 第 4 行（跨线换乘必显） */}
                              {metroPlan.isTransfer && metroPlan.transferStation && metroPlan.transferLine && (
                                <div className="pt-1.5 border-t border-dashed border-[#1E4D3B]/15 flex items-center justify-between text-[11px]">
                                  <span className="px-2 py-0.5 rounded-full bg-[#F5EBCE] text-[#8E6421] font-semibold">
                                    换乘 {metroPlan.transferLine} →
                                  </span>
                                  <span className="text-[#5E6B64]">
                                    {metroPlan.transferStation} · 站内换乘
                                  </span>
                                </div>
                              )}
                            </div>
                          </>
                        );
                      })() : (
                        <>
                          <span className="absolute -left-[28px] top-2.5 w-4.5 h-4.5 rounded-full bg-white border border-[#1E4D3B]/35 text-[#1E4D3B] flex items-center justify-center z-10">
                            <Footprints className="w-2.5 h-2.5" />
                          </span>
                          <div className="min-h-[44px] py-2 px-3 rounded-[10px] bg-white/85 border border-[#1E4D3B]/12 flex items-center justify-between gap-2 text-[12px]">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#1E2E28]">
                              {nextSeg.label === '跨江轮渡' ? (
                                <>⛴️ 跨江轮渡 · {nextSeg.minutes} 分钟 · {nextSeg.costText}</>
                              ) : (
                                <>
                                  <Footprints className="w-3.5 h-3.5 text-[#1E4D3B]" />
                                  {nextSeg.label}约 {Math.round(nextSeg.km * 1000)} 米 · {nextSeg.minutes} 分钟{nextSeg.cost > 0 ? ` · ${nextSeg.costText}` : ''}
                                </>
                              )}
                            </span>
                            <span className="text-[11px] text-[#5E6B64] truncate">
                              {nextStopEntry.stop!.name}方向 →
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* 折叠/展开预告行（默认第 2 站后露出第 3 站标题半截 + 展开剩余 N 站 >） */}
            {previewNextStop && (
              <div className="mt-2 relative">
                <span className="absolute -left-[22px] top-3.5 w-3 h-3 rounded-full bg-[#B84A39]/50 border-2 border-[#FAF6EE] z-10" />
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="w-full h-11 rounded-[12px] bg-white/75 border border-[#1E4D3B]/14 flex items-center justify-between pr-3 overflow-hidden hover:bg-white transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 h-full">
                    <span className="w-11 h-full bg-[#B84A39]/75 text-white font-mono text-[15px] font-bold flex items-center justify-center">
                      {String(visibleCount + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[15px] font-bold text-[#1E4D3B]/75 truncate font-serif-cn">
                      {previewNextStop.name}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-[#1E4D3B] shrink-0">
                    展开剩余 {remainingCount} 站
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            )}
          </div>
        </main>

        {/* ===== 五、底部固定双层操作栏（吸底 sticky bottom-0） ===== */}
        <footer className="sticky bottom-0 z-30 bg-[#FAF6EE]/96 backdrop-blur-md border-t border-[#1E4D3B]/12 px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] space-y-2">
          {/* 第 1 行：主操作双等宽大按钮（52px） */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenPoster}
              className="h-[52px] rounded-[12px] bg-[#1E4D3B] hover:bg-[#163A2C] text-white flex flex-col items-center justify-center leading-tight transition-colors cursor-pointer shadow-xs"
            >
              <span className="text-[14px] font-bold">导出海报</span>
              <span className="text-[9px] tracking-[0.16em] opacity-75 mt-0.5 font-mono">
                POSTER
              </span>
            </button>
            <button
              type="button"
              onClick={handleWholeRouteNavi}
              className="h-[52px] rounded-[12px] bg-white hover:bg-[#EBF0E8]/60 text-[#1E4D3B] border-[1.5px] border-[#1E4D3B] flex flex-col items-center justify-center leading-tight transition-colors cursor-pointer"
            >
              <span className="text-[14px] font-bold">整线导航</span>
              <span className="text-[9px] tracking-[0.16em] text-[#5E6B64] mt-0.5 font-mono">
                ROUTE NAVI
              </span>
            </button>
          </div>

          {/* 第 2 行：次操作双等宽轻量按钮（40px） */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onCopyWechatCopy}
              className="h-[40px] rounded-[10px] bg-white hover:bg-[#EBF0E8]/50 border border-[#1E4D3B]/16 text-[12.5px] font-semibold text-[#1E2E28] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <span>复制行程文字</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#5E6B64]" />
            </button>
            <button
              type="button"
              onClick={onCopyXiaohongshuCopy}
              className="h-[40px] rounded-[10px] bg-white hover:bg-[#EBF0E8]/50 border border-[#1E4D3B]/16 text-[12.5px] font-semibold text-[#1E2E28] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="w-4 h-4 rounded-[4px] bg-[#E23B3B] text-white text-[9px] font-bold flex items-center justify-center leading-none shrink-0">
                书
              </span>
              <span>小红书文案</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#5E6B64]" />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

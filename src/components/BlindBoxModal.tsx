import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Dices,
  MapPin,
  RefreshCw,
  Route,
  Sparkles,
  Ticket,
  Timer,
  Wallet,
  X,
} from 'lucide-react';
import { planMetroLeg } from '../data/metroStations';
import { CATEGORY_META, LatLng, PoiItem, RouteStop } from '../types';
import {
  BlindBoxArea,
  BlindBoxBudget,
  BlindBoxMood,
  BlindBoxResult,
  BlindBoxTime,
  BlindBoxWeather,
  drawBlindBoxRoute,
  rerollSingleBlindBoxStop,
} from '../utils/blindBox';
import { formatDuration, haversineKm } from '../utils/geo';
import { buildItineraryTimeline } from '../utils/itinerary';
import { TRANSPORT_META } from '../utils/transport';
import { PoiImage } from './PoiImage';

interface BlindBoxModalProps {
  open: boolean;
  allPois: PoiItem[];
  userLocation: LatLng | null;
  initialSeed?: {
    area: BlindBoxArea;
    time: BlindBoxTime;
    budget: BlindBoxBudget;
    mood: BlindBoxMood;
    weather?: BlindBoxWeather;
    autoRoll?: boolean;
  } | null;
  onClose: () => void;
  onAcceptRoute: (result: BlindBoxResult) => void;
}

const SHUFFLE_TEXTS = [
  '正在避开热门拥挤路段…',
  '正在搭配顺路的上海街角与绿地…',
  '正在为你解锁今日慢行方案…',
];

const CAT_EMOJI: Record<string, string> = {
  landmark: '🏛️',
  park: '🌳',
  shopping: '🛍️',
  citywalk: '📍',
  cafe: '☕',
};

export const BlindBoxModal: React.FC<BlindBoxModalProps> = ({
  open,
  allPois,
  userLocation,
  initialSeed,
  onClose,
  onAcceptRoute,
}) => {
  const [area, setArea] = useState<BlindBoxArea>('puxi-core');
  const [time, setTime] = useState<BlindBoxTime>('4h');
  const [budget, setBudget] = useState<BlindBoxBudget>('under100');
  const [mood, setMood] = useState<BlindBoxMood>('casual');
  const [weather, setWeather] = useState<BlindBoxWeather>('sunny');
  const [rolling, setRolling] = useState(false);
  const [shuffleIdx, setShuffleIdx] = useState(0);
  const [result, setResult] = useState<BlindBoxResult | null>(null);
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [cardKey, setCardKey] = useState(0);
  const [rerollFlipId, setRerollFlipId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setRolling(false);
      setActiveStopId(null);
      return;
    }
    if (initialSeed) {
      setArea(initialSeed.area);
      setTime(initialSeed.time);
      setBudget(initialSeed.budget);
      setMood(initialSeed.mood);
      setWeather(initialSeed.weather ?? 'sunny');
      if (initialSeed.autoRoll) {
        setRolling(true);
        setResult(null);
        setActiveStopId(null);
        setShuffleIdx(0);
        const t1 = window.setTimeout(() => setShuffleIdx(1), 220);
        const t2 = window.setTimeout(() => {
          const next = drawBlindBoxRoute(allPois, {
            area: initialSeed.area,
            time: initialSeed.time,
            budget: initialSeed.budget,
            mood: initialSeed.mood,
            weather: initialSeed.weather ?? 'sunny',
            userLocation,
          });
          setResult(next);
          setCardKey((k) => k + 1);
          setRolling(false);
        }, 480);
        return () => {
          window.clearTimeout(t1);
          window.clearTimeout(t2);
        };
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialSeed]);

  const metrics = useMemo(() => {
    if (!result || result.pois.length === 0) return null;
    const segDists: number[] = [];
    for (let i = 0; i < result.pois.length - 1; i++) {
      segDists.push(Number((haversineKm(result.pois[i], result.pois[i + 1]) * 1.28).toFixed(2)));
    }
    const stops: RouteStop[] = result.pois.map((poi) => ({
      uid: poi.id,
      poiId: poi.id,
      name: poi.name,
      district: poi.district,
      category: poi.category,
      lat: poi.lat,
      lng: poi.lng,
      stayMinutes: poi.durationMinutes,
      cost: poi.ticketPrice,
      note: '',
      checked: false,
    }));
    // 与 /map 的 App.tsx 复用同一个 buildItineraryTimeline，确保里程与总时长 100% 一致
    const timeline = buildItineraryTimeline(stops, allPois, {
      startTime: '09:30',
      mode: result.travelMode,
      includeLunch: true,
    });
    return {
      segDists,
      distKm: timeline.totalDistanceKm,
      totalMin: timeline.totalMinutes,
      totalCost: Math.round(timeline.totalTicketCost + timeline.totalTransportCost),
    };
  }, [result, allPois]);

  if (!open) return null;

  const activePoi = result?.pois.find((p) => p.id === activeStopId) ?? null;

  const handleRerollStop = (idx: number) => {
    if (!result) return;
    const next = rerollSingleBlindBoxStop(result, idx, allPois, {
      area,
      time,
      budget,
      mood,
      weather,
      userLocation,
    });
    const replaced = next.pois[idx];
    setResult(next);
    if (replaced) {
      setActiveStopId(replaced.id);
      setRerollFlipId(replaced.id);
      window.setTimeout(() => setRerollFlipId((cur) => (cur === replaced.id ? null : cur)), 420);
    }
  };

  const activePoiIndex = result ? result.pois.findIndex((p) => p.id === activeStopId) : -1;

  const triggerRoll = (isRedraw = false) => {
    setRolling(true);
    setActiveStopId(null);
    setShuffleIdx(0);
    const duration = isRedraw ? 420 : 720;
    const t1 = window.setTimeout(() => setShuffleIdx(1), Math.round(duration * 0.35));
    const t2 = window.setTimeout(() => setShuffleIdx(2), Math.round(duration * 0.7));
    window.setTimeout(() => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      const next = drawBlindBoxRoute(
        allPois,
        { area, time, budget, mood, weather, userLocation },
        result?.signature
      );
      setResult(next);
      setCardKey((k) => k + 1);
      setRolling(false);
    }, duration);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-enter"
      style={{ backgroundColor: 'rgba(24, 32, 27, 0.50)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        key={cardKey}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] relative street-card-enter pt-4"
      >
        {/* 悬浮于卡片正上方居中的复古米金丝带标签 */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-[#F5EEDB] border border-[#C89B54] shadow-sm text-[11.5px] font-bold tracking-[0.14em] text-[#6B532B] whitespace-nowrap">
          ✦ {result ? '今日盲盒路线 · 已解锁' : '今日盲盒路线 · 慢行抽卡'} ✦
        </div>

        {/* 左上角斜挂墨绿路牌角标 */}
        <div className="absolute top-1 left-4 z-20 -rotate-6 px-2.5 py-0.5 rounded-[4px] bg-[#1E4D3B] text-[#FAF7F0] text-[10.5px] font-bold tracking-[0.16em] shadow-md border border-[#FAF7F0]/40">
          今日漫游
        </div>

        {/* 卡片本体：暖米白 #FAF7F0 复古实体车票质感 + 左右半圆撕票缺口 + 水平虚线 */}
        <div className="rounded-2xl bg-[#FAF7F0] border border-[#1E4D3B]/15 shadow-[0_18px_48px_rgba(30,77,59,0.18)] relative overflow-visible">
          {/* 左右两侧中部撕票半圆缺口 */}
          <span className="absolute -left-2 top-[48%] -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-black/40 z-20 pointer-events-none" />
          <span className="absolute -right-2 top-[48%] -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-black/40 z-20 pointer-events-none" />

          {/* 顶部右侧倾斜 -8deg 朱砂红圆形复古邮戳 */}
          <div className="hidden sm:flex absolute top-3 right-12 z-20 w-[56px] h-[56px] rounded-full border border-[#B84A39]/75 text-[#B84A39] flex-col items-center justify-center -rotate-8 pointer-events-none bg-[#FAF7F0]/80 shadow-[inset_0_0_0_2px_rgba(184,74,57,0.18)] opacity-85">
            <span className="text-[6.5px] font-bold tracking-[0.08em] leading-none">SHANGHAI</span>
            <span className="w-7 h-[1px] bg-[#B84A39]/45 my-0.5" />
            <span className="text-[7px] font-bold tracking-widest leading-none">盲盒</span>
          </div>

          <div className="px-5 sm:px-6 pt-7 pb-5 max-h-[84vh] overflow-y-auto custom-scroll relative">
            {/* 关闭按钮 */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-[#1E4D3B]/8 hover:bg-[#1E4D3B]/16 flex items-center justify-center text-[#1E4D3B] cursor-pointer"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>

            {/* 未出结果：3 步轻决策配置区 */}
            {!result && !rolling && (
              <div className="space-y-4">
                <div className="text-center">
                  <h3 className="text-[22px] font-bold text-[#1F2924] font-serif-cn">
                    选 3 个小条件，解锁今日慢行路线
                  </h3>
                  <p className="text-[12px] text-[#5C6B63] mt-1">
                    为你随机搭配的上海慢行方案 · 避开折返、顺路好逛
                  </p>
                </div>

                <div>
                  <div className="text-[11.5px] font-semibold text-[#1E4D3B] mb-1.5">1. 我现在在哪</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['any', '不限 / 定位附近'],
                        ['puxi-core', '浦西核心'],
                        ['north', '北上海'],
                        ['pudong', '浦东'],
                        ['suburb', '近郊放空'],
                      ] as Array<[BlindBoxArea, string]>
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setArea(k)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border ${
                          area === k
                            ? 'bg-[#1E4D3B] text-[#FAF7F0] border-[#1E4D3B]'
                            : 'bg-white text-[#1F2924] border-[#C89B54]/45 hover:border-[#1E4D3B]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <div className="text-[11.5px] font-semibold text-[#1E4D3B] mb-1.5">2. 有多少时间</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['2h', '2 小时'],
                          ['4h', '半天 4h'],
                          ['6h', '一整天'],
                        ] as Array<[BlindBoxTime, string]>
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setTime(k)}
                          className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border ${
                            time === k
                              ? 'bg-[#1E4D3B] text-[#FAF7F0] border-[#1E4D3B]'
                              : 'bg-white text-[#1F2924] border-[#C89B54]/45 hover:border-[#1E4D3B]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11.5px] font-semibold text-[#1E4D3B] mb-1.5">3. 想花多少钱</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['free', '免费好逛'],
                          ['under100', '¥100内'],
                          ['any', '预算随意'],
                        ] as Array<[BlindBoxBudget, string]>
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setBudget(k)}
                          className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border ${
                            budget === k
                              ? 'bg-[#1E4D3B] text-[#FAF7F0] border-[#1E4D3B]'
                              : 'bg-white text-[#1F2924] border-[#C89B54]/45 hover:border-[#1E4D3B]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[11.5px] font-semibold text-[#1E4D3B] mb-1.5">
                    今日状态 <span className="font-normal text-[#8D857B]">（可选）</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['casual', '随便走走'],
                        ['sunny', '想晒太阳发呆'],
                        ['indoor', '室内避雨/吹空调'],
                      ] as Array<[BlindBoxMood, string]>
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setMood(k)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border ${
                          mood === k
                            ? 'bg-[#1E4D3B] text-[#FAF7F0] border-[#1E4D3B]'
                            : 'bg-white text-[#1F2924] border-[#C89B54]/45 hover:border-[#1E4D3B]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => triggerRoll(false)}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-[#1E4D3B] to-[#29634D] text-[#FAF7F0] text-[13.5px] font-bold hover:opacity-95 transition-opacity cursor-pointer inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(30,77,59,0.24)]"
                >
                  <Dices className="w-4 h-4" />
                  生成今日盲盒路线
                </button>
              </div>
            )}

            {/* 洗牌动画 */}
            {rolling && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl border-2 border-[#C89B54]/50 bg-[#F5EEDB] text-[#1E4D3B] flex items-center justify-center mx-auto">
                  <RefreshCw className="w-6 h-6 animate-spin" />
                </div>
                <p className="text-[14px] font-semibold text-[#1E4D3B]">
                  {SHUFFLE_TEXTS[shuffleIdx]}
                </p>
              </div>
            )}

            {/* 盲盒路线结果卡片 */}
            {result && !rolling && (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-[11px] tracking-[0.14em] text-[#7D766B]">
                    为你随机搭配的上海慢行方案
                  </p>
                  <h3 className="mt-1.5 text-2xl font-bold text-[#1F2924] font-serif-cn tracking-wide">
                    【{result.title}】
                  </h3>
                </div>

                {/* 带图标 + 距离小标签的横向串联胶囊 */}
                <div>
                  <div className="flex items-center justify-center flex-wrap gap-y-2 gap-x-1 py-1.5">
                    {result.pois.map((poi, idx) => {
                      const isActive = activeStopId === poi.id;
                      const segDist = metrics?.segDists[idx];
                      return (
                        <React.Fragment key={poi.id}>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveStopId((prev) => (prev === poi.id ? null : poi.id))
                            }
                            className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-all duration-200 cursor-pointer inline-flex items-center gap-1 ${
                              rerollFlipId === poi.id ? 'street-card-enter' : ''
                            } ${
                              isActive
                                ? 'bg-[#1E4D3B] text-[#FAF7F0] border-[#1E4D3B] shadow-md -translate-y-0.5'
                                : 'bg-white text-[#1F2924] border-[#C89B54]/55 hover:-translate-y-0.5 hover:border-[#1E4D3B]'
                            }`}
                          >
                            <span>{CAT_EMOJI[poi.category] || '📍'}</span>
                            <span>{poi.name.replace(/（.*?）/g, '')}</span>
                          </button>
                          {idx < result.pois.length - 1 && (() => {
                            const nextPoi = result.pois[idx + 1];
                            const isMetroSeg = (segDist ?? 0) >= 1.6 || result.travelMode === 'metro';
                            if (isMetroSeg && nextPoi) {
                              const m = planMetroLeg(poi, nextPoi);
                              if (!m.sameStation) {
                                return (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F5EFE2] border border-[#C89B54]/40 text-[#6B532B] tabular-nums">
                                    {m.lineLabel} · {m.stationCount}站
                                  </span>
                                );
                              }
                            }
                            return (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#5E6B64] tabular-nums px-0.5">
                                <span className="border-t border-dashed border-[#1E4D3B]/35 w-2" />
                                <span className="px-1 py-0.2 rounded bg-white border border-[#1E4D3B]/15">
                                  {segDist}km
                                </span>
                                <span className="border-t border-dashed border-[#1E4D3B]/35 w-2" />
                              </span>
                            );
                          })()}
                        </React.Fragment>
                      );
                    })}
                  </div>
                  <p className="text-center text-[10.5px] text-[#8E867B] mt-0.5">
                    点击上方任意站点胶囊，展开实拍图与地址简介
                  </p>
                </div>

                {/* 方式 A：弹窗内平滑展开的迷你站点详情卡片 */}
                <div
                  className={`overflow-hidden transition-all duration-300 ease-out ${
                    activePoi ? 'max-h-[260px] opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  {activePoi && (
                    <div className="rounded-2xl bg-white border border-[#1E4D3B]/30 p-3 shadow-sm relative flex gap-3 items-stretch">
                      <div className="flex items-center gap-1 absolute top-2.5 right-2.5">
                        {activePoiIndex >= 0 && (
                          <button
                            type="button"
                            onClick={() => handleRerollStop(activePoiIndex)}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#E8F0EC] hover:bg-[#1E4D3B] text-[#1E4D3B] hover:text-[#FAF7F0] border border-[#1E4D3B]/30 text-[10px] font-semibold transition-colors cursor-pointer"
                            title="只换掉这一站，重算距离和耗时"
                          >
                            换掉这站 ↻
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveStopId(null)}
                          className="w-6 h-6 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#5B544C] cursor-pointer"
                          aria-label="收起简介"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="w-[116px] sm:w-[132px] aspect-[4/3] rounded-lg overflow-hidden shrink-0 self-center">
                        <PoiImage
                          src={activePoi.imageUrl}
                          alt={activePoi.name}
                          category={activePoi.category}
                          className="w-full h-full"
                          iconClassName="w-6 h-6 text-white/90"
                          showFallbackLabel={false}
                        />
                      </div>

                      <div className="flex-1 min-w-0 pr-5 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-[14px] font-bold text-[#1F2924] truncate">
                              {activePoi.name}
                            </h4>
                            <span
                              className="text-[9.5px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                              style={{
                                color: CATEGORY_META[activePoi.category].color,
                                backgroundColor: CATEGORY_META[activePoi.category].bgSoft,
                              }}
                            >
                              {CATEGORY_META[activePoi.category].shortLabel}
                            </span>
                            <span className="text-[10px] text-[#5C6B63] inline-flex items-center gap-0.5">
                              <MapPin className="w-2.5 h-2.5" />
                              {activePoi.district}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11.5px] font-semibold text-[#1E4D3B] leading-snug line-clamp-2">
                            {activePoi.shortComment || activePoi.description}
                          </p>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-[#5C6B63] tabular-nums">
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5 text-[#1E4D3B]" />
                            {activePoi.openHours.split('（')[0]}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Ticket className="w-2.5 h-2.5 text-[#B84A39]" />
                            {activePoi.priceText}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Timer className="w-2.5 h-2.5 text-[#5B7C99]" />
                            {activePoi.estimatedDuration}
                          </span>
                          {activePoi.vibeTags?.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="px-1.5 py-0.2 rounded-full bg-[#E8F0EC] text-[#1E4D3B] font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 水平撕票虚线分隔 + 清爽无框三栏竖线指标 */}
                {metrics && (
                  <div className="pt-3 border-t border-dashed border-[#1E4D3B]/20 grid grid-cols-3 divide-x divide-[#1E4D3B]/12 text-center">
                    <div className="px-1">
                      <div className="text-[14px] font-bold text-[#1E4D3B] tabular-nums inline-flex items-center gap-1">
                        <Route className="w-3.5 h-3.5" />
                        {metrics.distKm} km
                      </div>
                      <div className="text-[10px] text-[#5C6B63] mt-0.5">里程</div>
                    </div>
                    <div className="px-1">
                      <div className="text-[13px] font-bold text-[#1E4D3B] tabular-nums inline-flex items-center gap-1">
                        <Timer className="w-3.5 h-3.5" />
                        {formatDuration(metrics.totalMin)}
                      </div>
                      <div className="text-[10px] text-[#5C6B63] mt-0.5">预计时长</div>
                    </div>
                    <div className="px-1">
                      <div className="text-[14px] font-bold text-[#B84A39] tabular-nums inline-flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5" />
                        ¥{metrics.totalCost}
                      </div>
                      <div className="text-[10px] text-[#5C6B63] mt-0.5">预计门票</div>
                    </div>
                  </div>
                )}

                {/* 推荐理由：浅米黄引号底框 + 左侧朱砂红竖条（动态替换里程文案） */}
                <div className="rounded-r-xl bg-[#F3EFE6] border-l-2 border-[#B84A39] px-3.5 py-2.5">
                  <p className="text-[12.5px] text-[#2C3531] leading-relaxed">
                    “ {result.recommendation.replace(
                      /(?:步行|官方全程)?约\s*\d+(?:\.\d+)?(?:\s*[-–~]\s*\d+(?:\.\d+)?)?\s*公里[，；、\s]*/g,
                      metrics ? `全程约 ${metrics.distKm} km，` : ''
                    )}
                  </p>
                </div>

                {/* 底部双按钮 */}
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onAcceptRoute(result)}
                    className="flex-1 py-2.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[13px] font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    出发！就走这条 →
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerRoll(true)}
                    className="px-4 py-2.5 rounded-full bg-white border border-[#1E4D3B]/35 text-[#1E4D3B] text-[12.5px] font-semibold hover:border-[#1E4D3B] transition-colors cursor-pointer inline-flex items-center justify-center gap-1 shrink-0"
                  >
                    换一条试试 ↻
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

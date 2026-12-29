import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CloudRain,
  Compass,
  Dices,
  DollarSign,
  Footprints,
  Heart,
  Landmark,
  MapPin,
  ShoppingBag,
  Star,
  Trees,
} from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import { SECRET_PICKS } from '../data/curatedSecrets';
import { getActiveSeasonalTopic } from '../data/seasonalTopics';
import {
  getRouteTagline,
  RECOMMENDED_ROUTES,
  ROUTE_CATEGORY_META,
  ROUTE_CATEGORY_ORDER,
  RouteCategory,
} from '../data/recommendedRoutes';
import { PoiCategory, PresetRoute } from '../types';
import {
  BlindBoxArea,
  BlindBoxBudget,
  BlindBoxMood,
  BlindBoxTime,
  BlindBoxWeather,
} from '../utils/blindBox';
import { isMondayClosedRoute, isMondayToday } from '../utils/alerts';
import {
  computeRouteSummary,
  formatDurationRange,
  getRouteCoverImage,
  toPresetRoute,
} from '../utils/routeMatcher';
import { fetchShanghaiWeather, ShanghaiLiveWeather } from '../utils/weather';
import {
  buildSpecificReason,
  collectCardId,
  getRouteRarity,
  loadCollectedCardIds,
  RARITY_META,
} from '../utils/cardAlbum';
import {
  drawHomeBlindBoxCandidate,
  HOME_AREA_OPTIONS,
  HOME_DURATION_OPTIONS,
  HomeAreaKey,
  HomeCandidateEntry,
  HomeDurationKey,
  isHomeComboAvailable,
} from '../utils/homeBlindBox';
import { PoiImage } from './PoiImage';

export interface HomeBlindBoxSeed {
  area: BlindBoxArea;
  time: BlindBoxTime;
  budget: BlindBoxBudget;
  mood: BlindBoxMood;
  weather: BlindBoxWeather;
  autoRoll?: boolean;
}

interface LandingPageProps {
  onEnterMap: () => void;
  onSelectCategory: (cat: PoiCategory) => void;
  onImportPreset: (preset: PresetRoute) => void;
  onOpenBlindBox: (seed?: HomeBlindBoxSeed) => void;
  onOpenStamps: () => void;
  onImportByCode: (codeInput: string) => void;
  favoriteRouteIds: string[];
  onToggleFavoriteRoute: (routeId: string) => void;
  passportCount?: number;
}

const AREA_OPTIONS = HOME_AREA_OPTIONS;
const DURATION_OPTIONS = HOME_DURATION_OPTIONS;

/** 6 大场景代表路线卡（经典地标 / 公园绿地 / 商圈街区 / Citywalk / 看展博物 / 夜上海） */
const SHOWCASE_CARDS = [
  {
    routeId: 'route-01',
    filterCat: 'classic' as RouteCategory,
    title: '外滩晨光 · 经典地标线',
    coverSrc: '/images/landmark/外滩.jpg',
    badge: '经典地标',
    badgeBg: '#C88A3E',
    icon: 'landmark' as const,
    rating: '4.9',
    reviews: '2.3k',
    area: '黄浦区',
    scene: '首次来沪必去',
  },
  {
    routeId: 'route-20',
    filterCat: 'park' as RouteCategory,
    title: '世纪公园 · 骑行与野餐',
    coverSrc: '/images/park/世纪公园.jpg',
    badge: '公园绿地',
    badgeBg: '#2E6F56',
    icon: 'park' as const,
    rating: '4.8',
    reviews: '1.8k',
    area: '浦东新区',
    scene: '适合晒太阳放空',
  },
  {
    routeId: 'route-07',
    filterCat: 'shopping' as RouteCategory,
    title: '静安商圈 · 逛吃扫街线',
    coverSrc: '/images/citywalk/武康路 — 安福路.jpg',
    badge: '商圈街区',
    badgeBg: '#B84A39',
    icon: 'shopping' as const,
    rating: '4.7',
    reviews: '3.1k',
    area: '黄浦 / 静安',
    scene: '市井烟火与小店',
  },
  {
    routeId: 'route-11',
    filterCat: 'citywalk' as RouteCategory,
    title: '武康安福 · 梧桐慢走线',
    coverSrc: '/images/landmark/武康大楼.jpg',
    badge: 'Citywalk',
    badgeBg: '#5B7C99',
    icon: 'citywalk' as const,
    rating: '4.9',
    reviews: '2.7k',
    area: '徐汇区',
    scene: '梧桐光影出片',
  },
  {
    routeId: 'route-23',
    filterCat: 'exhibition' as RouteCategory,
    title: '西岸滨江 · 看展博物线',
    coverSrc: '/images/park/徐汇滨江（西岸自然艺术公园／滨江绿地）.jpg',
    badge: '看展博物',
    badgeBg: '#4A6B7C',
    icon: 'landmark' as const,
    rating: '4.9',
    reviews: '1.5k',
    area: '徐汇区',
    scene: '艺术与江风',
  },
  {
    routeId: 'route-27',
    filterCat: 'night' as RouteCategory,
    title: '外滩陆家嘴 · 夜上海线',
    coverSrc: '/images/landmark/外滩.jpg',
    badge: '夜上海',
    badgeBg: '#1E4D3B',
    icon: 'landmark' as const,
    rating: '4.9',
    reviews: '2.9k',
    area: '黄浦 / 浦东',
    scene: '蓝调时刻夜景',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onImportPreset,
  onOpenBlindBox,
  favoriteRouteIds,
  onToggleFavoriteRoute,
}) => {
  const [selectedArea, setSelectedArea] = useState<HomeAreaKey>('all');
  const [selectedDuration, setSelectedDuration] = useState<HomeDurationKey>('half');
  const [liveWeather, setLiveWeather] = useState<ShanghaiLiveWeather | null>(null);
  const [showAllRoutes, setShowAllRoutes] = useState(false);
  const [routeCat, setRouteCat] = useState<'all' | RouteCategory>('all');
  const mondayToday = useMemo(() => isMondayToday(), []);

  useEffect(() => {
    let active = true;
    fetchShanghaiWeather().then((w) => {
      if (!active) return;
      setLiveWeather(w);
    });
    return () => {
      active = false;
    };
  }, []);

  // 撤掉预置「今日第一张签」：初始未抽签状态（null），点击「摇一条路线」才翻牌揭晓
  const [rolledEntry, setRolledEntry] = useState<HomeCandidateEntry | null>(null);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [hasRolledOnce, setHasRolledOnce] = useState(false);
  const [ticketFlipping, setTicketFlipping] = useState(false);
  const [collectedIds, setCollectedIds] = useState<string[]>(() => loadCollectedCardIds());
  const [justOwned, setJustOwned] = useState(false);

  // 若切换片区后原时长组合候选不足 3 条，自动切回该片区首个可用时长
  const handleSelectArea = (nextArea: HomeAreaKey) => {
    setSelectedArea(nextArea);
    if (!isHomeComboAvailable(nextArea, selectedDuration, RECOMMENDED_ROUTES)) {
      const firstAvail = DURATION_OPTIONS.find((d) =>
        isHomeComboAvailable(nextArea, d.key, RECOMMENDED_ROUTES)
      );
      if (firstAvail) setSelectedDuration(firstAvail.key);
    }
    setSeenIds([]);
  };

  const handleSelectDuration = (nextDur: HomeDurationKey) => {
    if (!isHomeComboAvailable(selectedArea, nextDur, RECOMMENDED_ROUTES)) return;
    setSelectedDuration(nextDur);
    setSeenIds([]);
  };

  const ticketRoute = rolledEntry?.route ?? RECOMMENDED_ROUTES[0];
  const ticketCover = useMemo(() => getRouteCoverImage(ticketRoute, ALL_POIS), [ticketRoute]);
  const ticketPreset = useMemo(() => toPresetRoute(ticketRoute, ALL_POIS), [ticketRoute]);
  const ticketSummary = useMemo(
    () => computeRouteSummary(ticketRoute, ALL_POIS),
    [ticketRoute]
  );
  const ticketDurationText = useMemo(() => {
    const mins = rolledEntry?.totalMinutes ?? ticketSummary.totalMinutes;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? (m > 0 ? `${h}小时${m}分` : `${h}小时`) : `${m}分钟`;
  }, [rolledEntry, ticketSummary]);
  const ticketDistanceKm = useMemo(() => {
    return rolledEntry?.totalDistanceKm ?? ticketSummary.totalDistanceKm;
  }, [rolledEntry, ticketSummary]);
  const ticketTotalCost = useMemo(
    () => Math.round(ticketSummary.totalCost),
    [ticketSummary]
  );
  const ticketStops = useMemo(() => ticketRoute.stops.slice(0, 4), [ticketRoute]);
  const ticketShortArea = useMemo(() => ticketRoute.area.split(/[—\-/]/)[0].replace('区', '') || '上海', [ticketRoute]);
  const ticketRarity = useMemo(() => getRouteRarity(ticketRoute), [ticketRoute]);
  const ticketRarityMeta = RARITY_META[ticketRarity];
  const ticketReason = useMemo(() => {
    const areaLabel = AREA_OPTIONS.find((a) => a.key === selectedArea)?.label ?? '全部';
    const durationLabel = DURATION_OPTIONS.find((d) => d.key === selectedDuration)?.label ?? '随心走';
    return buildSpecificReason(ticketRoute, liveWeather, {
      areaLabel,
      durationLabel,
    });
  }, [ticketRoute, liveWeather, selectedArea, selectedDuration]);
  const isTicketFav = favoriteRouteIds.includes(ticketRoute.id);

  // 全量 29 条推荐路线（点击「查看全部分类 / 查看全部路线」展开）
  const filteredRecommended = useMemo(() => {
    const list =
      routeCat === 'all'
        ? RECOMMENDED_ROUTES
        : RECOMMENDED_ROUTES.filter((r) => r.category === routeCat);
    return list.map((route) => ({
      route,
      coverSrc: getRouteCoverImage(route, ALL_POIS),
      preset: toPresetRoute(route, ALL_POIS),
    }));
  }, [routeCat]);

  const canRoll = useMemo(
    () => isHomeComboAvailable(selectedArea, selectedDuration, RECOMMENDED_ROUTES),
    [selectedArea, selectedDuration]
  );

  const handleRoll = () => {
    if (ticketFlipping || !canRoll) return;
    const nextEntry = drawHomeBlindBoxCandidate(
      selectedArea,
      selectedDuration,
      seenIds,
      RECOMMENDED_ROUTES
    );
    if (!nextEntry) return;

    // 0.8s 3D 翻牌动画：先翻到票根卡背，中段切换新路线数据，再翻回正面揭晓
    setTicketFlipping(true);
    window.setTimeout(() => {
      const { ids, alreadyOwned } = collectCardId(nextEntry.route.id);
      setCollectedIds(ids);
      setJustOwned(alreadyOwned);
      setRolledEntry(nextEntry);
      setSeenIds((prev) => [...prev.slice(-10), nextEntry.route.id]);
      setHasRolledOnce(true);
    }, 380);
    window.setTimeout(() => {
      setTicketFlipping(false);
    }, 800);
  };

  const handleExpandAll = () => {
    setShowAllRoutes(true);
    window.setTimeout(() => {
      document.getElementById('all-curated-routes')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const weatherHeadline = liveWeather?.tempC !== null && liveWeather?.tempC !== undefined
    ? `上海 · ${liveWeather.label} ${liveWeather.tempC}℃`
    : '上海 · 降温 6℃';

  const weatherSub = liveWeather?.tempC !== null && liveWeather?.tempC !== undefined
    ? `${liveWeather.label}  ${Math.max(0, liveWeather.tempC - 3)}℃ / ${liveWeather.tempC + 3}℃`
    : '多云转晴  8℃ / 14℃';

  return (
    <div className="bg-[#FAF7F0] text-[#2C3531] view-enter">
      {/* ===== 首屏 Hero 黄金左右分栏 ===== */}
      <section className="max-w-[1240px] mx-auto px-6 py-6 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* 左栏（约 52% / 6 列偏宽） */}
          <div className="lg:col-span-6 space-y-4">
            {/* 1. 顶部小徽章 */}
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3EBD8] text-[#7D6644] text-[12px] font-medium">
              <span>✦</span>
              <span>上海周末 · 本地人都在用的路线工具</span>
            </div>

            {/* 2. 主标题 */}
            <h1 className="text-[48px] sm:text-[58px] lg:text-[64px] font-extrabold text-[#1E4D3B] tracking-tight leading-[1.08] font-serif-cn">
              今天去哪
              <span className="relative inline-block text-[#B84A39]">
                逛
                <svg
                  className="absolute left-[-4px] right-[-4px] -bottom-1.5 w-[calc(100%+8px)] h-[10px] pointer-events-none"
                  viewBox="0 0 80 12"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M3 8.5C24 2.5 52 2.2 77 7.2"
                    stroke="#B84A39"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              ？
            </h1>

            {/* 3. 副标题 */}
            <div className="text-[15px] text-[#6B756F] leading-[1.7]">
              <p>按天气和区域，为你推荐不踩雷的上海路线。</p>
              <p>少纠结，多出门，这个周末轻松出发。</p>
            </div>

            {/* 4. 实时天气胶囊条 */}
            <div className="inline-flex items-center flex-wrap gap-2.5 px-3.5 py-2 rounded-xl bg-white border border-[#1E4D3B]/14 shadow-[0_2px_10px_rgba(30,77,59,0.04)]">
              <CloudRain className="w-4 h-4 text-[#4A80B5] shrink-0" />
              <span className="text-[13px] font-bold text-[#2C3531]">{weatherHeadline}</span>
              <span className="text-[12px] text-[#6B756F] tabular-nums">{weatherSub}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F2F4F2] text-[11px] font-medium text-[#5C6B63]">
                适合 Citywalk
              </span>
            </div>

            {/* 5. 双行轻量筛选胶囊 */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center flex-wrap gap-2">
                <span className="w-[46px] text-[12.5px] font-medium text-[#6B756F] shrink-0">
                  按片区
                </span>
                {AREA_OPTIONS.map((item) => {
                  const active = selectedArea === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectArea(item.key)}
                      className={`px-3.5 py-1 rounded-full text-[12.5px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1E4D3B] text-white font-semibold shadow-xs'
                          : 'bg-transparent text-[#2C3531] hover:bg-[#1E4D3B]/6'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <span className="w-[46px] text-[12.5px] font-medium text-[#6B756F] shrink-0">
                  按时长
                </span>
                {DURATION_OPTIONS.map((item) => {
                  const available = isHomeComboAvailable(selectedArea, item.key, RECOMMENDED_ROUTES);
                  const active = selectedDuration === item.key && available;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!available}
                      title={!available ? '该片区+时长组合候选不足 3 条，暂不可选' : undefined}
                      onClick={() => handleSelectDuration(item.key)}
                      className={`px-3.5 py-1 rounded-full text-[12.5px] font-medium transition-all border ${
                        !available
                          ? 'border-transparent bg-transparent text-[#6B756F]/45 line-through cursor-not-allowed'
                          : active
                          ? 'border-[#B84A39] bg-white text-[#B84A39] font-semibold cursor-pointer'
                          : 'border-transparent bg-transparent text-[#2C3531] hover:bg-[#1E4D3B]/6 cursor-pointer'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. 主行动按钮行 + 手绘虚线箭头提示 */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                disabled={!canRoll}
                onClick={handleRoll}
                className={`bg-[#1E4D3B] hover:bg-[#163A2C] disabled:opacity-45 disabled:cursor-not-allowed text-white px-7 py-3.5 rounded-full text-[16px] font-semibold shadow-sm transition-all cursor-pointer inline-flex items-center gap-2 active:scale-[0.98]`}
              >
                <Dices className="w-[18px] h-[18px]" />
                <span>{hasRolledOnce ? '↻ 换一条试试' : '摇一条路线 →'}</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 text-[#6B756F]">
                <svg width="34" height="16" viewBox="0 0 34 16" fill="none">
                  <path
                    d="M2 10C10 4 20 4 30 9"
                    stroke="#8A948E"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                    strokeLinecap="round"
                  />
                  <path d="M26 5L31 9.5L25 11.5" stroke="#8A948E" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="text-[12px] italic text-[#6B756F]">
                  随机一条，专属你的上海
                </span>
              </div>
            </div>

            {/* 7. 底部社会认同区 */}
            <div className="flex items-center gap-3 pt-2">
              <div className="flex -space-x-2">
                {['#1E4D3B', '#B84A39', '#C88A3E'].map((bg, i) => (
                  <span
                    key={bg}
                    style={{ backgroundColor: bg }}
                    className="w-7 h-7 rounded-full border-2 border-[#FAF7F0] text-white text-[10px] font-bold flex items-center justify-center"
                  >
                    {['林', '陈', '周'][i]}
                  </span>
                ))}
              </div>
              <div className="leading-tight">
                <div className="text-[12.5px] font-semibold text-[#2C3531] flex items-center gap-2">
                  <span>12,430 人已摇到本周路线</span>
                  <a
                    href="#/my-routes"
                    className="text-[11px] font-semibold text-[#1E4D3B] bg-[#EBF0E8] px-2 py-0.5 rounded-full hover:underline"
                  >
                    已收集 {collectedIds.length}/{RECOMMENDED_ROUTES.length} 张卡
                  </a>
                </div>
                <div className="flex items-center gap-0.5 mt-0.5 text-[#B84A39]">
                  {[0, 1, 2, 3, 4].map((s) => (
                    <Star key={s} className="w-3 h-3 fill-[#B84A39]" />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 右栏（约 48% / 6 列）：复古实体车票盲盒卡（撤掉预置结果，点击才 0.8s 翻牌揭晓） */}
          <div className="lg:col-span-6 flip-scene">
            <div className={`flip-card ${ticketFlipping ? 'is-flipped' : ''}`}>
              {!rolledEntry ? (
                /* 未抽签待翻牌票根封面（无预置「今日第一张签」结果） */
                <div className="flip-face relative rounded-2xl bg-[#1E4D3B] border-2 border-[#C89B54] text-[#FAF7F0] p-6 sm:p-8 min-h-[430px] flex flex-col justify-between shadow-[0_20px_50px_rgba(30,77,59,0.18)] overflow-hidden">
                  <div className="w-full flex-1 rounded-xl border border-dashed border-[#C89B54]/60 flex flex-col items-center justify-center gap-4 text-center px-6 py-10">
                    <div className="w-14 h-14 rounded-2xl bg-[#C89B54]/20 border border-[#C89B54] flex items-center justify-center">
                      <Compass className="w-7 h-7 text-[#C89B54]" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[26px] font-black tracking-[0.2em] font-serif-cn">
                        沪逛 · 漫游签
                      </div>
                      <div className="text-[11px] font-mono tracking-[0.24em] text-[#C89B54] uppercase">
                        SHANGHAI CITYWALK TICKET
                      </div>
                    </div>
                    <p className="text-[13.5px] text-[#FAF7F0]/80 max-w-[280px] leading-relaxed">
                      选好左侧片区与时长，点击 <span className="text-[#FAF7F0] font-semibold">「摇一条路线」</span> 翻牌揭晓专属路线。
                    </p>
                    <button
                      type="button"
                      disabled={!canRoll}
                      onClick={handleRoll}
                      className="mt-2 px-6 py-2.5 rounded-full bg-[#C89B54] hover:bg-[#b88b43] disabled:opacity-45 text-white text-[13.5px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Dices className="w-4 h-4" />
                      <span>立即翻牌</span>
                    </button>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[10.5px] font-mono tracking-[0.12em] text-[#FAF7F0]/60">
                    <span>严格单区 · 避开周一闭馆</span>
                    <span>已收集 {collectedIds.length}/{RECOMMENDED_ROUTES.length}</span>
                  </div>
                </div>
              ) : (
              /* 已抽签正面票面 */
              <div
                className={`flip-face relative bg-white rounded-2xl overflow-hidden flex ${ticketRarityMeta.borderClass}`}
              >
                {/* 主票面 */}
                <div className="flex-1 min-w-0 flex flex-col">
                  {/* 上半部实拍封面图 */}
                  <div className="relative h-[200px] w-full overflow-hidden">
                    <PoiImage
                      src={ticketCover}
                      alt={ticketRoute.name}
                      category={ticketRoute.category === 'night' ? 'landmark' : ticketRoute.category === 'exhibition' ? 'landmark' : ticketRoute.category === 'classic' ? 'landmark' : ticketRoute.category}
                      priority
                      className="w-full h-full"
                    />
                    {/* 左上角稀有度角标 + 已拥有/新卡提示 */}
                    <div className="absolute top-3.5 left-3.5 flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-xs ${ticketRarityMeta.badgeClass}`}
                      >
                        {ticketRarityMeta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 text-[11px] font-semibold text-[#2C3531] shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#B84A39]" />
                        {justOwned ? '已拥有' : '新卡解锁'}
                      </span>
                    </div>
                  {/* 右上角半透明圆底收藏爱心 */}
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteRoute(ticketRoute.id)}
                    aria-label="收藏路线"
                    className={`absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
                      isTicketFav
                        ? 'bg-[#B84A39] text-white'
                        : 'bg-black/25 text-white hover:bg-black/40'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isTicketFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* 下半部白色票面信息区（p-6） */}
                <div className="p-6 relative">
                  {/* 标题行与邮戳同行放置，彻底杜绝邮戳遮挡下方推荐理由 */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-[#C88A3E]">
                        {ticketRoute.area} · {ROUTE_CATEGORY_META[ticketRoute.category].shortLabel}
                      </div>
                      <h2 className="mt-1 text-[21px] sm:text-[23px] font-bold text-[#1E4D3B] tracking-tight font-serif-cn leading-snug">
                        {ticketRoute.name}
                      </h2>
                    </div>
                    {/* 倾斜 -8deg 圆形朱砂红复古邮戳（独立占位，绝不压字） */}
                    <div className="hidden sm:flex shrink-0 w-[54px] h-[54px] rounded-full border-[1.8px] border-[#B84A39]/80 text-[#B84A39] flex-col items-center justify-center -rotate-8 pointer-events-none bg-[#FAF7F0] shadow-[0_0_0_2.5px_rgba(184,74,57,0.12)]">
                      <span className="text-[8.5px] font-bold tracking-widest">上海</span>
                      <span className="w-6 h-[1px] bg-[#B84A39]/60 my-0.5" />
                      <span className="text-[8.5px] font-bold tracking-widest">{ticketShortArea.slice(0, 2)}</span>
                    </div>
                  </div>

                  {/* 动态水平节点轨迹条 */}
                  <div className="mt-4 flex items-center justify-between gap-1 text-[11px] font-medium text-[#2C3531]">
                    {ticketStops.map((st, idx) => {
                      const isFirst = idx === 0;
                      const isLast = idx === ticketStops.length - 1;
                      const shortName = st.name.replace(/[（(/&].*$/, '').slice(0, 6);
                      return (
                        <React.Fragment key={`${st.name}-${idx}`}>
                          <div className="flex flex-col items-center gap-1 shrink-0">
                            {isFirst ? (
                              <span className="w-4 h-4 rounded-full bg-[#1E4D3B] text-white flex items-center justify-center">
                                <MapPin className="w-2.5 h-2.5" />
                              </span>
                            ) : isLast ? (
                              <span className="w-4 h-4 rounded-full bg-[#B84A39] text-white flex items-center justify-center">
                                <MapPin className="w-2.5 h-2.5" />
                              </span>
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#1E4D3B]" />
                            )}
                            <span className="whitespace-nowrap">{shortName}</span>
                          </div>
                          {!isLast && (
                            <div className="flex-1 border-t border-dashed border-[#1E4D3B]/35 -mt-4" />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* 三栏等宽指标行 */}
                  <div className="mt-5 grid grid-cols-3 divide-x divide-[#1E4D3B]/12 text-center tabular-nums">
                    <div className="px-1">
                      <div className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2C3531]">
                        <Clock className="w-3.5 h-3.5 text-[#1E4D3B]" />
                        约 {ticketDurationText}
                      </div>
                      <div className="text-[10.5px] text-[#6B756F] mt-0.5">全程时长</div>
                    </div>
                    <div className="px-1">
                      <div className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2C3531]">
                        <DollarSign className="w-3.5 h-3.5 text-[#C88A3E]" />
                        {ticketTotalCost > 0 ? `¥${ticketTotalCost}` : '¥0'}
                      </div>
                      <div className="text-[10.5px] text-[#6B756F] mt-0.5">实际预估</div>
                    </div>
                    <div className="px-1">
                      <div className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2C3531]">
                        <Footprints className="w-3.5 h-3.5 text-[#1E4D3B]" />
                        {ticketDistanceKm} km
                      </div>
                      <div className="text-[10.5px] text-[#6B756F] mt-0.5">路线距离</div>
                    </div>
                  </div>

                  {/* 动态推荐理由（无印章遮挡，完整显示） */}
                  <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-[#FAF6EC] text-[12px] text-[#5C5346] leading-relaxed">
                    “ {ticketReason}
                  </div>

                  {/* 虚线上方票号 + 墨绿按钮 */}
                  <div className="mt-4 pt-3.5 border-t border-dashed border-[#1E4D3B]/20 flex items-center justify-between gap-2 relative">
                    <span className="font-mono text-[10.5px] tracking-[0.08em] text-[#6B756F]">
                      NO. {ticketRoute.id.replace(/^(route-|hx-)/, '').toUpperCase()} · SHANGHAI
                    </span>

                    <button
                      type="button"
                      onClick={() => onImportPreset(ticketPreset)}
                      className="px-4 py-2 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12.5px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      查看完整路线 →
                    </button>
                  </div>
                </div>
              </div>

              {/* 右侧竖向票边（28px） */}
              <div className="hidden sm:flex w-[28px] shrink-0 bg-[#F8F4EA] border-l border-dashed border-[#1E4D3B]/20 items-center justify-center relative">
                {/* 复古撕票半圆缺口 */}
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#FAF7F0] border border-[#1E4D3B]/15" />
                <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#FAF7F0] border border-[#1E4D3B]/15" />
                <span
                  className="font-mono text-[8.5px] font-semibold tracking-[0.2em] text-[#8A8276] whitespace-nowrap select-none"
                  style={{ writingMode: 'vertical-rl' }}
                >
                  SHANGHAI WEEKEND ROUTE ✈
                </span>
              </div>
              </div>
              )}

              {/* 卡背：沪逛票根图案（0.8s 翻牌动画背面） */}
              <div className="flip-face flip-face-back rounded-2xl bg-[#1E4D3B] border-2 border-[#C89B54] text-[#FAF7F0] flex flex-col items-center justify-center p-8 shadow-2xl">
                <div className="w-full h-full rounded-xl border border-dashed border-[#C89B54]/65 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-12 h-12 rounded-xl bg-[#C89B54]/20 border border-[#C89B54] flex items-center justify-center">
                    <Compass className="w-6 h-6 text-[#C89B54]" />
                  </div>
                  <div className="text-[22px] font-black tracking-[0.2em] font-serif-cn">
                    沪逛 · 漫游签
                  </div>
                  <div className="text-[11px] font-mono tracking-[0.24em] text-[#C89B54] uppercase">
                    SHANGHAI CITYWALK TICKET
                  </div>
                  <div className="mt-2 text-[12px] text-[#FAF7F0]/75">
                    正在为你避开人流与闭馆场馆…
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 季节限定专题横条（2026-2027 跨年夜限定） ===== */}
      {(() => {
        const topic = getActiveSeasonalTopic();
        return (
          <section className="max-w-[1240px] mx-auto px-6 pt-2 pb-3">
            <div className="relative rounded-2xl bg-[#FBF4E4] border border-[#B84A39]/35 px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_20px_rgba(184,74,57,0.08)] overflow-hidden">
              <div className="min-w-0 pr-2">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#B84A39] text-white text-[10.5px] font-bold tracking-wider">
                    {topic.badge}
                  </span>
                  <span className="text-[11px] font-mono text-[#8E6421]">{topic.period}</span>
                </div>
                <h2 className="mt-1.5 text-[18px] sm:text-[20px] font-bold text-[#1E4D3B] font-serif-cn">
                  {topic.title}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#5E5448] leading-relaxed">
                  {topic.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden md:flex w-[54px] h-[54px] rounded-full border border-[#B84A39]/55 text-[#B84A39]/80 flex-col items-center justify-center -rotate-8 text-[6.5px] font-bold tracking-wider bg-[#FAF7F0]/70">
                  <span>{topic.stampText.slice(0, 4)}</span>
                  <span className="w-7 h-[1px] bg-[#B84A39]/40 my-0.5" />
                  <span>SHANGHAI</span>
                </div>
                <a
                  href={`#/special/${topic.id}`}
                  className="px-4 py-2 rounded-full bg-[#B84A39] hover:bg-[#9E3E30] text-white text-[13px] font-semibold transition-colors whitespace-nowrap"
                >
                  查看专题 →
                </a>
              </div>
            </div>
          </section>
        );
      })()}

      {/* ===== 中段「想怎么逛？」六列分类代表卡片网格 ===== */}
      <section className="max-w-[1240px] mx-auto px-6 py-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-[22px] font-bold text-[#1E4D3B]">想怎么逛？</h2>
          <button
            type="button"
            onClick={handleExpandAll}
            className="text-[13px] font-semibold text-[#1E4D3B] hover:text-[#B84A39] transition-colors cursor-pointer"
          >
            查看全部分类 →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SHOWCASE_CARDS.map((card) => {
            const route = RECOMMENDED_ROUTES.find((r) => r.id === card.routeId) || RECOMMENDED_ROUTES[0];
            const coverSrc = card.coverSrc || getRouteCoverImage(route, ALL_POIS);
            const liveSummary = computeRouteSummary(route, ALL_POIS);
            return (
              <article
                key={card.filterCat}
                onClick={() => {
                  setRouteCat(card.filterCat);
                  setShowAllRoutes(true);
                  window.setTimeout(() => {
                    document.getElementById('all-curated-routes')?.scrollIntoView({ behavior: 'smooth' });
                  }, 80);
                }}
                className="group bg-white rounded-[12px] border border-[#1E4D3B]/14 overflow-hidden cursor-pointer transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <PoiImage
                    src={coverSrc}
                    alt={card.title}
                    category={card.icon === 'park' ? 'park' : card.icon === 'shopping' ? 'shopping' : card.icon === 'citywalk' ? 'citywalk' : 'landmark'}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                  />
                  {/* 左下角仅保留 1 个分类小角标 */}
                  <span
                    style={{ backgroundColor: card.badgeBg }}
                    className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold text-white shadow-xs"
                  >
                    {card.badge}
                  </span>
                </div>

                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[14px] font-bold text-[#2C3531] truncate">
                      {card.title}
                    </h3>
                    <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C88A3E] tabular-nums">
                      {card.rating} ★ <span className="text-[#6B756F] font-normal">({card.reviews})</span>
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#6B756F] truncate">
                    <span className="inline-flex items-center gap-0.5">
                      <Compass className="w-3 h-3" /> {liveSummary.durationText}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="w-3 h-3" /> {card.area}
                    </span>
                    <span className="truncate">{card.scene}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between gap-4">
          <a
            href="#/rankings"
            className="text-[13px] font-semibold text-[#B84A39] hover:underline"
          >
            查看人气榜单 & 投票 PK →
          </a>
          <button
            type="button"
            onClick={handleExpandAll}
            className="text-[13px] font-semibold text-[#1E4D3B] hover:text-[#B84A39] transition-colors cursor-pointer"
          >
            查看全部路线 →
          </button>
        </div>
      </section>

      {/* ===== 「反算法 · 私藏」频道（去网红化：本地人二次回访清单） ===== */}
      <section className="max-w-[1240px] mx-auto px-6 py-6">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <div className="text-[11px] font-mono tracking-[0.14em] text-[#B84A39] uppercase">
              ANTI-ALGORITHM //
            </div>
            <h2 className="mt-0.5 text-[22px] font-bold text-[#1E4D3B] font-serif-cn">
              反算法 · 私藏清单
            </h2>
            <p className="text-[12.5px] text-[#6B756F] mt-0.5">
              不推网红、只推本地人真正会去第二次的地方
            </p>
          </div>
          <a
            href="#/rankings"
            className="text-[12.5px] font-semibold text-[#1E4D3B] hover:text-[#B84A39] shrink-0"
          >
            去榜单投票 →
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SECRET_PICKS.map((pick) => (
            <article
              key={pick.id}
              onClick={() => {
                const targetPoi = ALL_POIS.find((p) => p.id === pick.poiId);
                if (targetPoi) {
                  onImportPreset({
                    id: pick.id,
                    title: pick.title,
                    subtitle: targetPoi.name,
                    description: pick.whySecondVisit,
                    coverTag: pick.sceneTag,
                    travelMode: 'walk',
                    poiIds: [targetPoi.id],
                  });
                }
              }}
              className="group bg-[#FAF8F2] rounded-2xl border border-[#1E4D3B]/16 overflow-hidden cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <PoiImage
                  src={pick.coverSrc}
                  alt={pick.title}
                  category="citywalk"
                  className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                />
                {/* 朱砂红「私藏」印章角标 */}
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded-[4px] border-[1.5px] border-[#B84A39] bg-[#FAF7F0]/92 text-[#B84A39] text-[10.5px] font-bold -rotate-6 shadow-xs">
                  {pick.stampLabel}
                </span>
                <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#1E4D3B]/88 text-white text-[10.5px] font-medium">
                  {pick.sceneTag}
                </span>
              </div>
              <div className="p-3.5">
                <h3 className="text-[14.5px] font-bold text-[#1E4D3B] line-clamp-1 font-serif-cn">
                  {pick.title}
                </h3>
                <p className="mt-1 text-[12px] text-[#5E6B64] line-clamp-2 leading-relaxed">
                  {pick.whySecondVisit}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B756F]">
                  <span>{pick.district}</span>
                  <span className="text-[#B84A39] font-medium">最佳：{pick.bestTime}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ===== 可展开的全量 29 条精选推荐路线库 ===== */}
      {showAllRoutes && (
        <section id="all-curated-routes" className="max-w-[1240px] mx-auto px-6 pt-4 pb-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4">
            <button
              type="button"
              onClick={() => setRouteCat('all')}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
                routeCat === 'all'
                  ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                  : 'bg-white text-[#2C3531] border-[#1E4D3B]/20'
              }`}
            >
              全部 ({RECOMMENDED_ROUTES.length})
            </button>
            {ROUTE_CATEGORY_ORDER.map((cat) => {
              const meta = ROUTE_CATEGORY_META[cat];
              const count = RECOMMENDED_ROUTES.filter((r) => r.category === cat).length;
              const active = routeCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setRouteCat(cat)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-white text-[#2C3531] border-[#1E4D3B]/20'
                  }`}
                  style={active ? { backgroundColor: meta.color } : undefined}
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredRecommended.map(({ route, coverSrc, preset }) => {
              const meta = ROUTE_CATEGORY_META[route.category];
              const isFav = favoriteRouteIds.includes(route.id);
              return (
                <article
                  key={route.id}
                  onClick={() => onImportPreset(preset)}
                  className="group bg-white rounded-[12px] border border-[#1E4D3B]/14 overflow-hidden cursor-pointer hover:shadow-md transition-all"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <PoiImage src={coverSrc} alt={route.name} category="citywalk" className="w-full h-full" />
                    <span
                      style={{ backgroundColor: meta.color }}
                      className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                    >
                      {meta.shortLabel}
                    </span>
                    {mondayToday && isMondayClosedRoute(route) && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#B84A39] text-white text-[10px] font-bold">
                        今日闭馆
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavoriteRoute(route.id);
                      }}
                      className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                        isFav ? 'bg-[#B84A39] text-white' : 'bg-black/30 text-white'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <div className="p-3">
                    <h3 className="text-[13.5px] font-bold text-[#2C3531] truncate">{route.name}</h3>
                    <p className="mt-1 text-[11px] text-[#6B756F] truncate">
                      {getRouteTagline(route)}
                    </p>
                    <div className="mt-1.5 flex justify-between text-[10.5px] text-[#1E4D3B] font-medium tabular-nums">
                      <span>{formatDurationRange(route.durationHours)} · {route.area}</span>
                      <span className="text-[#B84A39]">
                        {(() => {
                          const c = Math.round(computeRouteSummary(route, ALL_POIS).totalCost);
                          return c > 0 ? `约 ¥${c}` : '免费';
                        })()}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { ALL_POIS, getDistrictsForCategories } from './data/pois';
import { PRESET_ROUTES } from './data/presetRoutes';
import {
  CUSTOM_KIND_META,
  CustomKind,
  FreehandPath,
  LatLng,
  MAIN_CATEGORIES,
  MapStyle,
  MOOD_PRESETS,
  MoodKey,
  PoiCategory,
  PoiItem,
  PresetRoute,
  RouteStop,
  SavedRoute,
  SHANGHAI_TIPS,
  TravelMode,
} from './types';
import { BlindBoxResult } from './utils/blindBox';
import { GeocodeResult } from './utils/geocode';
import { haversineKm, summarizeRoute } from './utils/geo';
import { buildItineraryTimeline, insertStopOptimally, optimizeStopsOrder } from './utils/itinerary';
import {
  copyToClipboard,
  exportRouteToGpx,
  exportRouteToJson,
  generateWechatGroupCopy,
  generateXiaohongshuCopy,
} from './utils/export';
import {
  loadActiveRoute,
  loadCustomPois,
  loadFavoriteIds,
  saveActiveRoute,
  saveCustomPois,
  saveFavoriteIds,
} from './utils/storage';
import { LandingPage, HomeBlindBoxSeed } from './components/LandingPage';
import { MapCanvas } from './components/MapCanvas';
import { TopBar } from './components/TopBar';
import { RoutePanel } from './components/RoutePanel';
import { BottomDock } from './components/BottomDock';
import { PoiDetailCard } from './components/PoiDetailCard';
import { CustomPinModal, PinInsertRole } from './components/CustomPinModal';
import { PosterModal } from './components/PosterModal';
import { AiPreviewModal } from './components/AiPreviewModal';
import { BlindBoxModal } from './components/BlindBoxModal';
import { PassportModal } from './components/PassportModal';
import { SiteHeader } from './components/SiteHeader';
import { SiteFooter } from './components/SiteFooter';
import { MyRoutesPage } from './components/MyRoutesPage';
import { FaqPage } from './components/FaqPage';
import { AuthModal, loadMockUser, MockUser, saveMockUser } from './components/AuthModal';
import { RouteTicketView } from './components/RouteTicketView';
import { SpecialTopicPage } from './components/SpecialTopicPage';
import { ShareVotePage } from './components/ShareVotePage';
import { RankingsPage } from './components/RankingsPage';
import { ForumPage } from './components/ForumPage';
import { CuratedRoutesPage } from './components/CuratedRoutesPage';
import { RECOMMENDED_ROUTES } from './data/recommendedRoutes';
import { computeRouteSummary, toPresetRoute } from './utils/routeMatcher';
import { StampSvg } from './components/StampSvg';
import { Toast } from './components/Toast';
import { decodeRouteShare, encodeRouteCode } from './utils/routeShare';
import {
  loadPassport,
  PassportState,
  recordStampInPassport,
} from './utils/passport';

type ViewMode = 'home' | 'map' | 'routes' | 'my-routes' | 'faq' | 'route' | 'special' | 'share' | 'rankings' | 'forum';

function getInitialView(): ViewMode {
  const h = window.location.hash;
  if (h.startsWith('#/map')) return 'map';
  if (h.startsWith('#/routes')) return 'routes';
  if (h.startsWith('#/my-routes')) return 'my-routes';
  if (h.startsWith('#/faq')) return 'faq';
  if (h.startsWith('#/route')) return 'route';
  if (h.startsWith('#/special')) return 'special';
  if (h.startsWith('#/share')) return 'share';
  if (h.startsWith('#/rankings')) return 'rankings';
  if (h.startsWith('#/forum')) return 'forum';
  return 'home';
}

const FAV_ROUTES_KEY = 'huguang_fav_routes_v1';

function loadFavoriteRouteIds(): string[] {
  try {
    const raw = localStorage.getItem(FAV_ROUTES_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function createStopFromPoi(poi: PoiItem, customNote?: string): RouteStop {
  return {
    uid: `${poi.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    poiId: poi.id,
    name: poi.name,
    district: poi.district,
    category: poi.category,
    lat: poi.lat,
    lng: poi.lng,
    stayMinutes: poi.durationMinutes,
    cost: poi.ticketPrice,
    note: customNote ?? '',
    checked: false,
  };
}

function buildInitialRoute(): SavedRoute {
  const cached = loadActiveRoute();
  if (cached && Array.isArray(cached.stops) && cached.stops.length > 0) {
    return cached;
  }
  const preset = PRESET_ROUTES[1];
  const stops = preset.poiIds
    .map((id) => ALL_POIS.find((p) => p.id === id))
    .filter((p): p is PoiItem => Boolean(p))
    .map((poi) => createStopFromPoi(poi, preset.notes?.[poi.id]));

  return {
    id: `route-${Date.now()}`,
    title: preset.title,
    subtitle: preset.subtitle,
    travelMode: preset.travelMode,
    stops,
    freehandPaths: [],
    manualTotalCost: null,
    updatedAt: Date.now(),
    isPreset: true,
  };
}

export function App() {
  const [view, setView] = useState<ViewMode>(() => getInitialView());
  const initialRoute = useMemo(() => buildInitialRoute(), []);

  const [routeTitle, setRouteTitle] = useState(initialRoute.title);
  const [travelMode, setTravelMode] = useState<TravelMode>(initialRoute.travelMode);
  const [stops, setStops] = useState<RouteStop[]>(initialRoute.stops);
  const [freehandPaths, setFreehandPaths] = useState<FreehandPath[]>(
    initialRoute.freehandPaths || []
  );
  const [manualTotalCost, setManualTotalCost] = useState<number | null>(
    initialRoute.manualTotalCost ?? null
  );
  // 时间轴设置（优先从 localStorage 恢复，刷新不重置出发时间与午餐开关）
  const [startTime, setStartTime] = useState(initialRoute.startTime || '09:30');
  const [includeLunch, setIncludeLunch] = useState(
    typeof initialRoute.includeLunch === 'boolean' ? initialRoute.includeLunch : true
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteIds());
  const [customPois, setCustomPois] = useState<PoiItem[]>(() => loadCustomPois());
  const [pendingPinLatLng, setPendingPinLatLng] = useState<LatLng | null>(null);
  const [pendingPinDefaults, setPendingPinDefaults] = useState<{
    name: string;
    kind: CustomKind;
  }>({ name: '', kind: 'hotel' });

  // 分类（支持多选组合）、情绪场景与行政区二级筛选
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<PoiCategory[]>([]);
  const [activeMood, setActiveMood] = useState<MoodKey | null>(null);
  const [activeDistrict, setActiveDistrict] = useState<string>('all');
  const [blindBoxOpen, setBlindBoxOpen] = useState(false);
  const [blindBoxSeed, setBlindBoxSeed] = useState<HomeBlindBoxSeed | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true);
  const [passport, setPassport] = useState<PassportState>(() => loadPassport());
  const [favoriteRouteIds, setFavoriteRouteIds] = useState<string[]>(() => loadFavoriteRouteIds());
  const [authUser, setAuthUser] = useState<MockUser | null>(() => loadMockUser());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [stampFlashStop, setStampFlashStop] = useState<RouteStop | null>(null);
  const stampTimerRef = useRef<number | null>(null);

  // 实时定位与附近排序
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [sortByDistance, setSortByDistance] = useState(false);

  // 地图与弹窗状态
  const [mapStyle, setMapStyle] = useState<MapStyle>('sand');
  const [isDrawMode, setIsDrawMode] = useState(false);
  const [isAddPinMode, setIsAddPinMode] = useState(false);
  const [selectedPoi, setSelectedPoi] = useState<PoiItem | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');
  const [fitBoundsToken, setFitBoundsToken] = useState(1);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    token: number;
  } | null>(null);

  // 同步 Hash 路由
  const navigateTo = useCallback((next: ViewMode) => {
    setView(next);
    window.location.hash =
      next === 'map'
        ? '#/map'
        : next === 'routes'
        ? '#/routes'
        : next === 'my-routes'
        ? '#/my-routes'
        : next === 'faq'
        ? '#/faq'
        : next === 'route'
        ? '#/route/current'
        : next === 'forum'
        ? '#/forum'
        : next === 'rankings'
        ? '#/rankings'
        : '#/';
    if (next !== 'map') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleToggleFavoriteRoute = useCallback((routeId: string) => {
    setFavoriteRouteIds((prev) => {
      const exists = prev.includes(routeId);
      const next = exists ? prev.filter((id) => id !== routeId) : [routeId, ...prev];
      try {
        localStorage.setItem(FAV_ROUTES_KEY, JSON.stringify(next));
      } catch {
        // 忽略
      }
      showToast(exists ? '已取消收藏路线' : '已收藏至「我的自选」');
      return next;
    });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setView(getInitialView());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 上海游玩贴士轮播
  const [tipIndex, setTipIndex] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % SHANGHAI_TIPS.length);
    }, 7500);
    return () => window.clearInterval(id);
  }, []);

  // Toast 提示
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // 持久化当前路线（含打卡状态、出发时间、午餐开关）
  useEffect(() => {
    saveActiveRoute({
      id: initialRoute.id,
      title: routeTitle,
      travelMode,
      stops,
      freehandPaths,
      manualTotalCost,
      startTime,
      includeLunch,
      updatedAt: Date.now(),
    });
  }, [initialRoute.id, routeTitle, travelMode, stops, freehandPaths, manualTotalCost, startTime, includeLunch]);

  useEffect(() => {
    saveFavoriteIds(favoriteIds);
  }, [favoriteIds]);

  useEffect(() => {
    saveCustomPois(customPois);
  }, [customPois]);

  // 合并内置精选 + 用户自定义保存点位
  const combinedPois = useMemo(() => [...customPois, ...ALL_POIS], [customPois]);

  const availableDistricts = useMemo(
    () => getDistrictsForCategories(selectedCategories),
    [selectedCategories]
  );

  const syncDistrictForCategories = (nextCategories: PoiCategory[]) => {
    const nextDistricts = getDistrictsForCategories(nextCategories);
    if (activeDistrict !== 'all' && !nextDistricts.includes(activeDistrict)) {
      setActiveDistrict('all');
    }
  };

  const handleToggleCategory = (cat: PoiCategory) => {
    setSelectedCategories((prev) => {
      const exists = prev.includes(cat);
      let next = exists ? prev.filter((c) => c !== cat) : [...prev, cat];
      // 若 4 个主分类全部手动选中，则自动归并回「全部地点」激活状态
      if (next.length === MAIN_CATEGORIES.length) {
        next = [];
      }
      syncDistrictForCategories(next);
      return next;
    });
  };

  const handleSelectAllCategories = () => {
    setSelectedCategories([]);
    syncDistrictForCategories([]);
  };

  const summary = useMemo(
    () => summarizeRoute(stops, travelMode, manualTotalCost),
    [stops, travelMode, manualTotalCost]
  );

  // 完整垂直时间轴（含到离时间、智能午餐、跨江/远距交通合理性、闭馆/超载校验）
  const timeline = useMemo(
    () =>
      buildItineraryTimeline(stops, combinedPois, {
        startTime,
        mode: travelMode,
        includeLunch,
      }),
    [stops, combinedPois, startTime, travelMode, includeLunch]
  );

  const handleOptimizeOrder = () => {
    if (stops.length < 3) {
      showToast('至少需要 3 个站点才能顺路优化');
      return;
    }
    const next = optimizeStopsOrder(stops);
    const changed = next.some((s, idx) => s.uid !== stops[idx]?.uid);
    if (!changed) {
      showToast('当前站点顺序已是最优顺路排列');
      return;
    }
    setStops(next);
    setFitBoundsToken((n) => n + 1);
    showToast(`已顺路重排 ${next.length} 个站点，避免折返绕路 ⚡`);
  };

  // 多选分类（OR 并集）+ 本地情绪/场景筛选 + 自定义点位保留 + 可选距离排序
  const filteredPois = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const moodMeta = activeMood ? MOOD_PRESETS.find((m) => m.key === activeMood) : null;
    const list = combinedPois.filter((poi) => {
      if (poi.isCustom) {
        return !q || poi.name.toLowerCase().includes(q) || poi.district.toLowerCase().includes(q);
      }
      const catMatch =
        selectedCategories.length === 0 || selectedCategories.includes(poi.category);
      const moodMatch =
        !moodMeta ||
        moodMeta.matchTags.some((t) => poi.vibeTags?.includes(t));
      const distMatch = activeDistrict === 'all' || poi.district === activeDistrict;
      const queryMatch =
        !q ||
        poi.name.toLowerCase().includes(q) ||
        poi.district.toLowerCase().includes(q) ||
        poi.description.toLowerCase().includes(q) ||
        poi.highlights.some((h) => h.toLowerCase().includes(q));
      return catMatch && moodMatch && distMatch && queryMatch;
    });

    if (sortByDistance && userLocation) {
      return [...list].sort(
        (a, b) =>
          haversineKm(userLocation, { lat: a.lat, lng: a.lng }) -
          haversineKm(userLocation, { lat: b.lat, lng: b.lng })
      );
    }
    return list;
  }, [combinedPois, selectedCategories, activeMood, activeDistrict, searchQuery, sortByDistance, userLocation]);

  const handleRequestLocate = () => {
    if (!navigator.geolocation) {
      showToast('当前浏览器不支持地理定位');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setSortByDistance(true);
        setFocusTarget({ lat: loc.lat, lng: loc.lng, zoom: 14, token: Date.now() });
        setLocating(false);
        showToast('已定位到你的当前位置，并开启附近排序');
      },
      () => {
        setLocating(false);
        showToast('定位权限未开启或获取失败，请检查浏览器设置');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategories([]);
    setActiveMood(null);
    setActiveDistrict('all');
  };

  const handleToggleMood = (mood: MoodKey) => {
    setActiveMood((prev) => {
      const next = prev === mood ? null : mood;
      if (next === 'bike') {
        setTravelMode('bike');
        showToast('已切换「单车漫游」并联动骑行交通方式');
      }
      return next;
    });
  };

  const handleSelectMoodFromHome = (mood: MoodKey) => {
    setSelectedCategories([]);
    setActiveDistrict('all');
    setActiveMood(mood);
    if (mood === 'bike') setTravelMode('bike');
    navigateTo('map');
    const found = MOOD_PRESETS.find((m) => m.key === mood);
    if (found) showToast(`已筛选「${found.label}」`);
  };

  const handleAcceptBlindBox = (res: BlindBoxResult) => {
    const nextStops = res.pois.map((poi) => createStopFromPoi(poi));
    setRouteTitle(res.title);
    setTravelMode(res.travelMode);
    setStops(nextStops);
    setManualTotalCost(null);
    setSelectedPoi(null);
    setFocusTarget(null);
    setBlindBoxOpen(false);
    setFitBoundsToken((n) => n + 1);
    navigateTo('map');
    showToast(`🎲 已载入盲盒路线「${res.title}」`);
  };

  const handleAddPoiToRoute = (poi: PoiItem) => {
    if (stops.some((s) => s.poiId === poi.id)) {
      showToast(`「${poi.name}」已在行程中`);
      return;
    }
    const stop: RouteStop = poi.isCustom
      ? {
          uid: `${poi.id}-${Date.now()}`,
          poiId: poi.id,
          name: poi.name,
          district: poi.district,
          category: 'custom',
          customKind: poi.customKind || 'other',
          lat: poi.lat,
          lng: poi.lng,
          stayMinutes: poi.durationMinutes,
          cost: poi.ticketPrice,
          note: poi.description,
          checked: false,
        }
      : createStopFromPoi(poi);
    const { nextStops, insertedIndex } = insertStopOptimally(stops, stop);
    setStops(nextStops);
    showToast(`已顺路插入「${poi.name}」至第 ${insertedIndex + 1} 站`);
  };

  const handleQuickAddPoi = (poi: PoiItem, role: 'append' | 'start') => {
    const existing = stops.find((s) => s.poiId === poi.id);
    if (existing) {
      if (role === 'start') {
        handleSetStopAsStart(existing.uid);
      } else {
        showToast(`「${poi.name}」已在行程中`);
      }
      return;
    }
    const stop: RouteStop = poi.isCustom
      ? {
          uid: `${poi.id}-${Date.now()}`,
          poiId: poi.id,
          name: poi.name,
          district: poi.district,
          category: 'custom',
          customKind: poi.customKind || 'other',
          lat: poi.lat,
          lng: poi.lng,
          stayMinutes: poi.durationMinutes,
          cost: poi.ticketPrice,
          note: poi.description,
          checked: false,
        }
      : createStopFromPoi(poi);
    if (role === 'start') {
      setStops((prev) => [stop, ...prev]);
      showToast(`已将「${poi.name}」设为起点`);
    } else {
      const { nextStops, insertedIndex } = insertStopOptimally(stops, stop);
      setStops(nextStops);
      showToast(`已顺路插入「${poi.name}」至第 ${insertedIndex + 1} 站`);
    }
    setFocusTarget({ lat: poi.lat, lng: poi.lng, zoom: 15, token: Date.now() });
  };

  const handleQuickAddGeocode = (result: GeocodeResult, role: 'append' | 'start') => {
    const kind = result.suggestedKind;
    const poiId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const kindMeta = CUSTOM_KIND_META[kind];
    const newPoi: PoiItem = {
      id: poiId,
      name: result.name,
      district: result.district,
      category: 'cafe',
      customKind: kind,
      isCustom: true,
      lat: result.lat,
      lng: result.lng,
      ticketPrice: kindMeta.defaultCost,
      priceText: kindMeta.defaultCost > 0 ? `约 ¥${kindMeta.defaultCost}` : '自定义花费',
      openHours: '以实际为准',
      durationMinutes: kindMeta.defaultStay,
      estimatedDuration: `${kindMeta.defaultStay} 分钟`,
      bestTime: '按行程安排',
      highlights: [kindMeta.label, '自定义搜索地址', '已保存至本地'],
      description: result.address,
    };
    const newStop: RouteStop = {
      uid: `${poiId}-stop`,
      poiId,
      name: result.name,
      district: result.district,
      category: 'custom',
      customKind: kind,
      lat: result.lat,
      lng: result.lng,
      stayMinutes: kindMeta.defaultStay,
      cost: kindMeta.defaultCost,
      note: result.address,
      checked: false,
    };
    setCustomPois((prev) => [newPoi, ...prev]);
    if (role === 'start') {
      setStops((prev) => [newStop, ...prev]);
      showToast(`已将「${result.name}」设为起点并保存`);
    } else {
      const { nextStops, insertedIndex } = insertStopOptimally(stops, newStop);
      setStops(nextStops);
      showToast(`已顺路插入「${result.name}」至第 ${insertedIndex + 1} 站并保存`);
    }
    setFocusTarget({ lat: result.lat, lng: result.lng, zoom: 15, token: Date.now() });
  };

  const handleRemovePoiFromRouteList = (poi: PoiItem) => {
    setStops((prev) => prev.filter((s) => s.poiId !== poi.id));
    showToast(`已将「${poi.name}」移出路线`);
  };

  const handleRemovePoiFromRoute = (poiId: string) => {
    const currentIndex = stops.findIndex((s) => s.poiId === poiId);
    const nextStops = stops.filter((s) => s.poiId !== poiId);
    setStops(nextStops);

    if (nextStops.length === 0) {
      setSelectedPoi(null);
      showToast('已从路线移除（当前路线已空）');
      return;
    }

    const targetStop =
      currentIndex >= 0 && currentIndex < nextStops.length
        ? nextStops[currentIndex]
        : nextStops[nextStops.length - 1];

    const matchedPoi = combinedPois.find((p) => p.id === targetStop.poiId);
    const nextPoi: PoiItem = matchedPoi ?? {
      id: targetStop.poiId,
      name: targetStop.name,
      district: targetStop.district || '上海',
      category: targetStop.category === 'custom' ? 'cafe' : targetStop.category,
      customKind: targetStop.customKind,
      lat: targetStop.lat,
      lng: targetStop.lng,
      ticketPrice: targetStop.cost,
      priceText: targetStop.cost === 0 ? '自由消费' : `约 ¥${targetStop.cost}`,
      openHours: '自定义时间',
      durationMinutes: targetStop.stayMinutes,
      estimatedDuration: `${targetStop.stayMinutes} 分钟`,
      bestTime: '全天皆宜',
      highlights: ['私藏自定义点位', '可自由编辑备注', '支持导航跳转'],
      description: targetStop.note || '你在地图上自由添加的专属漫游点位。',
      isCustom: targetStop.category === 'custom',
    };

    setSelectedPoi(nextPoi);
    setFocusTarget({ lat: nextPoi.lat, lng: nextPoi.lng, zoom: 15, token: Date.now() });
    showToast(`已移除，已自动跳转至「${nextPoi.name}」`);
  };

  const handleMapAddPin = (latLng: LatLng) => {
    setPendingPinDefaults({ name: '', kind: 'hotel' });
    setPendingPinLatLng(latLng);
    setIsAddPinMode(false);
  };

  const handleConfirmCustomPin = (payload: {
    name: string;
    kind: CustomKind;
    cost: number;
    stayMinutes: number;
    note: string;
    role: PinInsertRole;
    latLng: LatLng;
  }) => {
    const poiId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const kindMeta = CUSTOM_KIND_META[payload.kind];
    const newPoi: PoiItem = {
      id: poiId,
      name: payload.name,
      district: '上海',
      category: 'cafe',
      customKind: payload.kind,
      isCustom: true,
      lat: payload.latLng.lat,
      lng: payload.latLng.lng,
      ticketPrice: payload.cost,
      priceText: payload.cost === 0 ? '无/自由消费' : `¥${payload.cost}`,
      openHours: '自定义时间',
      durationMinutes: payload.stayMinutes,
      estimatedDuration: `${payload.stayMinutes} 分钟`,
      bestTime: '按行程安排',
      highlights: [kindMeta.label, '自定义打点', '已保存至本地'],
      description: payload.note || `你标记的「${kindMeta.label}」位置，可随时修改或设起终点。`,
    };
    const newStop: RouteStop = {
      uid: `${poiId}-stop`,
      poiId,
      name: payload.name,
      district: '上海',
      category: 'custom',
      customKind: payload.kind,
      lat: payload.latLng.lat,
      lng: payload.latLng.lng,
      stayMinutes: payload.stayMinutes,
      cost: payload.cost,
      note: payload.note,
      checked: false,
    };
    setCustomPois((prev) => [newPoi, ...prev]);
    if (payload.role === 'start') {
      setStops((prev) => [newStop, ...prev]);
      showToast(`已将「${payload.name}」设为起点`);
    } else if (payload.role === 'end') {
      setStops((prev) => [...prev, newStop]);
      showToast(`已将「${payload.name}」设为终点`);
    } else {
      const { nextStops, insertedIndex } = insertStopOptimally(stops, newStop);
      setStops(nextStops);
      showToast(`已顺路插入「${payload.name}」至第 ${insertedIndex + 1} 站`);
    }
    setPendingPinLatLng(null);
    setFocusTarget({ lat: payload.latLng.lat, lng: payload.latLng.lng, zoom: 15, token: Date.now() });
  };

  const handleDeleteCustomPoi = (poiId: string) => {
    setCustomPois((prev) => prev.filter((p) => p.id !== poiId));
    setStops((prev) => prev.filter((s) => s.poiId !== poiId));
    if (selectedPoi?.id === poiId) setSelectedPoi(null);
    showToast('已删除该自定义点位');
  };

  const handleSetStopAsStart = (uid: string) => {
    setStops((prev) => {
      const idx = prev.findIndex((s) => s.uid === uid);
      if (idx <= 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      return [moved, ...next];
    });
    showToast('已设为路线起点');
  };

  const handleSetStopAsEnd = (uid: string) => {
    setStops((prev) => {
      const idx = prev.findIndex((s) => s.uid === uid);
      if (idx < 0 || idx === prev.length - 1) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      return [...next, moved];
    });
    showToast('已设为路线终点');
  };

  const handleAddFreehandPath = (points: LatLng[]) => {
    setFreehandPaths((prev) => [
      ...prev,
      { id: `fh-${Date.now()}`, points, createdAt: Date.now() },
    ]);
    showToast('已保存一段手绘漫步轨迹');
  };

  const handleClearFreehand = () => {
    setFreehandPaths([]);
    showToast('已清空手绘轨迹');
  };

  const handleRemoveStop = (uid: string) => {
    setStops((prev) => prev.filter((s) => s.uid !== uid));
    showToast('已移除该点位');
  };

  const handleToggleStopChecked = (uid: string) => {
    const target = stops.find((s) => s.uid === uid);
    const willCheck = target ? !target.checked : false;
    const nextStops = stops.map((s) => (s.uid === uid ? { ...s, checked: !s.checked } : s));
    setStops(nextStops);
    if (target) {
      const nextPassport = recordStampInPassport(passport, target.poiId, willCheck, {
        stops: nextStops,
        allPois: combinedPois,
        routeDistanceKm: summary.totalDistanceKm,
        routeTotalCost: Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1)),
      });
      setPassport(nextPassport);
    }
    if (target && willCheck) {
      setStampFlashStop(target);
      if (stampTimerRef.current) window.clearTimeout(stampTimerRef.current);
      stampTimerRef.current = window.setTimeout(() => setStampFlashStop(null), 1150);
    }
  };

  /** 通过口令 `HG-...` 或分享链接一键抄作业 */
  const handleImportByCode = (rawInput: string) => {
    const decoded = decodeRouteShare(rawInput, combinedPois);
    if (!decoded) {
      showToast('未识别到有效口令，请检查后重试');
      return;
    }
    const nextStops = decoded.pois.map((poi) => createStopFromPoi(poi));
    setRouteTitle(`抄作业 · ${decoded.pois[0].name.replace(/（.*?）/g, '')}线`);
    setTravelMode(decoded.mode);
    setStops(nextStops);
    setFreehandPaths([]);
    setManualTotalCost(null);
    setSelectedPoi(null);
    navigateTo('map');
    window.setTimeout(() => setFitBoundsToken(Date.now()), 120);
    showToast(`已成功导入同款路线（${nextStops.length} 站）✨`);
  };

  // 启动时检测 URL Hash 是否带 ?route=... 直达参数
  useEffect(() => {
    if (window.location.hash.includes('route=')) {
      const decoded = decodeRouteShare(window.location.hash, ALL_POIS);
      if (decoded) {
        const nextStops = decoded.pois.map((poi) => createStopFromPoi(poi));
        setRouteTitle(`分享路线 · ${decoded.pois[0].name.replace(/（.*?）/g, '')}线`);
        setTravelMode(decoded.mode);
        setStops(nextStops);
        setFreehandPaths([]);
        setManualTotalCost(null);
        setView('map');
        window.setTimeout(() => setFitBoundsToken(Date.now()), 260);
        showToast(`已自动载入好友分享路线（${nextStops.length} 站）`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMoveStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;
    setStops((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleReorderStops = (fromIndex: number, toIndex: number) => {
    setStops((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleUpdateStop = (uid: string, patch: Partial<RouteStop>) => {
    setStops((prev) => prev.map((s) => (s.uid === uid ? { ...s, ...patch } : s)));
  };

  const handleImportPreset = (preset: PresetRoute) => {
    const nextStops = preset.poiIds
      .map((id) => ALL_POIS.find((p) => p.id === id))
      .filter((p): p is PoiItem => Boolean(p))
      .map((poi) => {
        const stop = createStopFromPoi(poi, preset.notes?.[poi.id]);
        const presetStay = preset.stopStayMinutes?.[poi.id];
        if (typeof presetStay === 'number' && presetStay > 0) {
          stop.stayMinutes = presetStay;
        }
        return stop;
      });

    setRouteTitle(preset.title);
    setTravelMode(preset.travelMode);
    // 夜线默认 16:30 且无午餐；白天路线跨 11:30-13:30 默认开启午餐（不被旧状态 false 挡住），保留用户已选的白天出发时间
    if (preset.isNightRoute) {
      setStartTime(preset.defaultStartTime ?? '16:30');
      setIncludeLunch(false);
    } else if (nextStops.length >= 3) {
      setIncludeLunch(true);
    }
    setStops(nextStops);
    setManualTotalCost(null);
    setSelectedPoi(null);
    setFocusTarget(null);
    setFitBoundsToken((n) => n + 1);
    navigateTo('map');
    showToast(`已导入预设路线「${preset.title}」`);
  };

  const handleSelectCategoryFromHome = (cat: PoiCategory) => {
    setSelectedCategories([cat]);
    setActiveDistrict('all');
    navigateTo('map');
  };

  const handleToggleFavorite = (poiId: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(poiId);
      showToast(exists ? '已取消收藏' : '已加入我的收藏');
      return exists ? prev.filter((id) => id !== poiId) : [...prev, poiId];
    });
  };

  const handleClearRoute = () => {
    setStops([]);
    setFreehandPaths([]);
    setManualTotalCost(null);
    setRouteTitle('我的沪逛新路线');
    showToast('已清空当前行程');
  };

  const handleCopyCopywriting = async () => {
    const text = generateXiaohongshuCopy(routeTitle, stops, summary, travelMode);
    const ok = await copyToClipboard(text);
    showToast(ok ? '已复制小红书风格攻略文案！' : '复制失败，请检查剪贴板权限');
  };

  const handleExportGpx = () => {
    exportRouteToGpx(routeTitle || '沪逛路线', stops, freehandPaths);
    showToast('已导出 GPX 轨迹文件');
  };

  const handleExportJson = () => {
    exportRouteToJson(
      {
        id: initialRoute.id,
        title: routeTitle || '沪逛路线',
        travelMode,
        stops,
        freehandPaths,
        manualTotalCost,
        updatedAt: Date.now(),
      },
      summary
    );
    showToast('已导出 JSON 路线数据');
  };

  const handleFocusStop = (stop: RouteStop) => {
    setFocusTarget({ lat: stop.lat, lng: stop.lng, zoom: 15, token: Date.now() });
  };

  return (
    <>
      {view === 'share' ? (
        <ShareVotePage
          routeId={window.location.hash.replace(/^#\/share\/?/, '') || initialRoute.id}
          routeTitle={routeTitle}
          stops={stops}
          timeline={timeline}
          onBack={() => navigateTo('map')}
          onToast={showToast}
        />
      ) : view === 'route' ? (
        (() => {
          const hashRouteId = window.location.hash.replace(/^#\/route\/?/, '').split('?')[0];
          const matchedRecommended =
            hashRouteId && hashRouteId !== 'current'
              ? RECOMMENDED_ROUTES.find((r) => r.id === hashRouteId)
              : undefined;
          if (matchedRecommended) {
            const preset = toPresetRoute(matchedRecommended, ALL_POIS);
            const recStops: RouteStop[] = preset.poiIds
              .map((id) => ALL_POIS.find((p) => p.id === id))
              .filter((p): p is PoiItem => Boolean(p))
              .map((poi) => {
                const st = createStopFromPoi(poi, preset.notes?.[poi.id]);
                const stay = preset.stopStayMinutes?.[poi.id];
                if (typeof stay === 'number' && stay > 0) st.stayMinutes = stay;
                return st;
              });
            const recSummary = computeRouteSummary(matchedRecommended, ALL_POIS);
            const recStart = preset.defaultStartTime ?? (preset.isNightRoute ? '16:30' : '09:30');
            const recTimeline = buildItineraryTimeline(recStops, combinedPois, {
              startTime: recStart,
              mode: recSummary.travelMode,
              includeLunch: !preset.isNightRoute && recStops.length >= 4,
            });
            return (
              <RouteTicketView
                routeId={matchedRecommended.id}
                routeTitle={matchedRecommended.name}
                subtitle={matchedRecommended.note}
                stops={recStops}
                allPois={combinedPois}
                timeline={recTimeline}
                travelMode={recSummary.travelMode}
                totalDistanceKm={recTimeline.totalDistanceKm}
                isFavorite={favoriteRouteIds.includes(matchedRecommended.id)}
                onBack={() => navigateTo('routes')}
                onToggleFavorite={() => handleToggleFavoriteRoute(matchedRecommended.id)}
                onShare={async () => {
                  const code = encodeRouteCode(recStops, recSummary.travelMode, combinedPois);
                  const ok = await copyToClipboard(
                    code
                      ? `我在「沪逛」发现一套上海漫游路线「${matchedRecommended.name}」，输入口令 ${code} 即可抄作业！`
                      : `我在「沪逛」发现一套上海漫游路线「${matchedRecommended.name}」`
                  );
                  showToast(ok ? `已复制分享口令 ${code || ''}` : '复制失败，请检查剪贴板权限');
                }}
                onOpenPoster={() => {
                  handleImportPreset(preset);
                  setPosterOpen(true);
                }}
                onCopyWechatCopy={async () => {
                  const totalCost = Math.round(recTimeline.totalTicketCost + recTimeline.totalTransportCost);
                  const text = generateWechatGroupCopy(
                    matchedRecommended.name,
                    recStart,
                    recTimeline,
                    {
                      totalDistanceKm: recTimeline.totalDistanceKm,
                      travelMinutes: recTimeline.totalTransportMinutes,
                      stayMinutes: recTimeline.totalStayMinutes,
                      totalMinutes: recTimeline.totalMinutes,
                      autoCost: totalCost,
                      effectiveCost: totalCost,
                      stopCount: recStops.length,
                      categoryCounts: { landmark: 0, park: 0, shopping: 0, citywalk: 0, cafe: 0, custom: 0 },
                      routeColor: '#1E4D3B',
                    },
                    recSummary.travelMode
                  );
                  const ok = await copyToClipboard(text);
                  showToast(ok ? '已复制行程文字版！' : '复制失败，请检查剪贴板权限');
                }}
                onCopyXiaohongshuCopy={async () => {
                  const text = `📍 ${matchedRecommended.name}\n${matchedRecommended.note}\n全程约 ${recTimeline.totalDistanceKm} km · ${recStops.length} 站`;
                  const ok = await copyToClipboard(text);
                  showToast(ok ? '已复制小红书文案！' : '复制失败，请检查剪贴板权限');
                }}
                onToast={showToast}
              />
            );
          }
          return (
        <RouteTicketView
          routeId={initialRoute.id}
          routeTitle={routeTitle}
          subtitle={initialRoute.subtitle}
          stops={stops}
          allPois={combinedPois}
          timeline={timeline}
          travelMode={travelMode}
          totalDistanceKm={summary.totalDistanceKm}
          isFavorite={favoriteRouteIds.includes(initialRoute.id)}
          onBack={() => navigateTo('map')}
          onToggleFavorite={() => handleToggleFavoriteRoute(initialRoute.id)}
          onShare={async () => {
            const code = encodeRouteCode(stops, travelMode, combinedPois);
            const ok = await copyToClipboard(
              code
                ? `我在「沪逛」规划了一套上海漫游路线「${routeTitle}」，输入口令 ${code} 即可抄作业！`
                : `我在「沪逛」规划了上海漫游路线「${routeTitle}」`
            );
            showToast(ok ? `已复制分享口令 ${code || ''}` : '复制失败，请检查剪贴板权限');
          }}
          onOpenPoster={() => setPosterOpen(true)}
          onCopyWechatCopy={async () => {
            const text = generateWechatGroupCopy(routeTitle, startTime, timeline, summary, travelMode);
            const ok = await copyToClipboard(text);
            showToast(ok ? '已复制行程文字版！' : '复制失败，请检查剪贴板权限');
          }}
          onCopyXiaohongshuCopy={handleCopyCopywriting}
          onToast={showToast}
        />
          );
        })()
      ) : view !== 'map' ? (
        <div className="min-h-screen flex flex-col bg-[#F6F3EB] text-[#1F2924]">
          <SiteHeader
            activeNav={
              view === 'routes'
                ? 'presets'
                : view === 'my-routes'
                ? 'my-routes'
                : view === 'faq'
                ? 'faq'
                : view === 'forum'
                ? 'forum'
                : 'home'
            }
            user={authUser}
            onGoHome={() => navigateTo('home')}
            onGoPresets={() => navigateTo('routes')}
            onGoMap={() => navigateTo('map')}
            onGoForum={() => navigateTo('forum')}
            onGoMyRoutes={() => navigateTo('my-routes')}
            onGoFaq={() => navigateTo('faq')}
            onOpenAuth={(mode) => {
              setAuthInitialMode(mode);
              setAuthModalOpen(true);
            }}
            onLogout={() => {
              saveMockUser(null);
              setAuthUser(null);
              showToast('已退出登录');
            }}
          />

          <div className="flex-1">
            {view === 'home' && (
              <LandingPage
                onEnterMap={() => navigateTo('map')}
                onSelectCategory={handleSelectCategoryFromHome}
                onImportPreset={handleImportPreset}
                onOpenBlindBox={(seed) => {
                  setBlindBoxSeed(seed ?? null);
                  setBlindBoxOpen(true);
                }}
                onOpenStamps={() => setPassportOpen(true)}
                onImportByCode={handleImportByCode}
                favoriteRouteIds={favoriteRouteIds}
                onToggleFavoriteRoute={handleToggleFavoriteRoute}
                passportCount={passport.stampedPoiIds.length}
              />
            )}

            {view === 'routes' && (
              <CuratedRoutesPage
                favoriteRouteIds={favoriteRouteIds}
                onToggleFavoriteRoute={handleToggleFavoriteRoute}
                onOpenRouteDetail={(route) => {
                  setView('route');
                  window.location.hash = `#/route/${route.id}`;
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {view === 'my-routes' && (
              <MyRoutesPage
                favoritePoiIds={favoriteIds}
                allPois={combinedPois}
                onToggleFavoritePoi={handleToggleFavorite}
                onAddPoiToCurrentRoute={handleAddPoiToRoute}
                onBuildRouteFromPois={(selectedPois) => {
                  if (selectedPois.length === 0) return;
                  const rawStops = selectedPois.map((p) => createStopFromPoi(p));
                  const ordered =
                    rawStops.length >= 3 ? optimizeStopsOrder(rawStops) : rawStops;
                  const title =
                    ordered.length === 1
                      ? `${ordered[0].name}漫游`
                      : `自选 ${ordered.length} 站 · ${ordered[0].district}慢游线`;
                  setRouteTitle(title);
                  setStops(ordered);
                  setManualTotalCost(null);
                  setSelectedPoi(null);
                  setFocusTarget(null);
                  setFitBoundsToken((n) => n + 1);
                  navigateTo('map');
                  showToast(`已顺路排出 ${ordered.length} 个自选景点路线`);
                }}
                favoriteRouteIds={favoriteRouteIds}
                onToggleFavoriteRoute={handleToggleFavoriteRoute}
                currentRouteTitle={routeTitle}
                currentStops={stops}
                currentDistanceKm={summary.totalDistanceKm}
                currentCost={Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1))}
                passport={passport}
                onImportPreset={handleImportPreset}
                onGoMap={() => navigateTo('map')}
                onClearDraft={handleClearRoute}
              />
            )}

            {view === 'faq' && <FaqPage onToast={showToast} />}

            {view === 'special' && (
              <SpecialTopicPage
                topicId={window.location.hash.replace(/^#\/special\/?/, '') || 'new-year'}
                onBack={() => navigateTo('home')}
                onImportPreset={handleImportPreset}
              />
            )}

            {view === 'rankings' && (
              <RankingsPage onImportPreset={handleImportPreset} onToast={showToast} />
            )}

            {view === 'forum' && (
              <ForumPage onImportPreset={handleImportPreset} onToast={showToast} />
            )}
          </div>

          <SiteFooter
            onGoHome={() => navigateTo('home')}
            onGoMap={() => navigateTo('map')}
            onGoMyRoutes={() => navigateTo('my-routes')}
            onGoFaq={() => navigateTo('faq')}
            onToast={showToast}
          />
        </div>
      ) : (
        <main className="relative w-screen h-screen overflow-hidden bg-[#F7F4EE] view-enter">
          <MapCanvas
            pois={filteredPois}
            allPois={combinedPois}
            stops={stops}
            freehandPaths={freehandPaths}
            mapStyle={mapStyle}
            travelMode={travelMode}
            routeColor={summary.routeColor}
            selectedPoiId={selectedPoi?.id ?? null}
            userLocation={userLocation}
            locating={locating}
            isDrawMode={isDrawMode}
            isAddPinMode={isAddPinMode}
            fitBoundsToken={fitBoundsToken}
            focusTarget={focusTarget}
            onSelectPoi={(poi) => {
              setSelectedPoi(poi);
              setFocusTarget({ lat: poi.lat, lng: poi.lng, zoom: 15, token: Date.now() });
            }}
            onMapAddPin={handleMapAddPin}
            onAddFreehandPath={handleAddFreehandPath}
            onRequestLocate={handleRequestLocate}
          />

          <TopBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            allPois={combinedPois}
            selectedCategories={selectedCategories}
            onToggleCategory={handleToggleCategory}
            onSelectAllCategories={handleSelectAllCategories}
            activeMood={activeMood}
            onToggleMood={handleToggleMood}
            districts={availableDistricts}
            activeDistrict={activeDistrict}
            onDistrictChange={setActiveDistrict}
            onResetFilters={handleResetFilters}
            onGoHome={() => navigateTo('home')}
            onOpenAiPreview={() => {
              setAiInitialPrompt('');
              setAiModalOpen(true);
            }}
            onOpenBlindBox={() => setBlindBoxOpen(true)}
            onSelectCuratedPoi={(poi) => {
              setSelectedPoi(poi);
              setFocusTarget({ lat: poi.lat, lng: poi.lng, zoom: 15, token: Date.now() });
            }}
            onQuickAddPoi={handleQuickAddPoi}
            onQuickAddGeocode={handleQuickAddGeocode}
            totalCount={combinedPois.length}
            filteredCount={filteredPois.length}
            hideMobileFilters={mobileSheetOpen}
            onOpenAuth={() => {
              setAuthInitialMode('login');
              setAuthModalOpen(true);
            }}
            authLabel={authUser ? authUser.nickname : undefined}
          />

          {/* 桌面端右上角轻量票根详情入口（下移避开 60px 单行顶栏） */}
          <div className="hidden xl:flex fixed top-[76px] right-[128px] z-20 items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo('route')}
              className="px-3.5 py-1.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[11.5px] font-semibold shadow-sm cursor-pointer transition-colors"
            >
              票根详情 →
            </button>
          </div>

          <RoutePanel
            routeTitle={routeTitle}
            onRouteTitleChange={setRouteTitle}
            stops={stops}
            summary={summary}
            timeline={timeline}
            startTime={startTime}
            onStartTimeChange={setStartTime}
            includeLunch={includeLunch}
            onToggleLunch={() => setIncludeLunch((v) => !v)}
            onOptimizeOrder={handleOptimizeOrder}
            travelMode={travelMode}
            manualTotalCost={manualTotalCost}
            onManualTotalCostChange={setManualTotalCost}
            onModeChange={setTravelMode}
            filteredPois={filteredPois}
            favoriteIds={favoriteIds}
            presetRoutes={PRESET_ROUTES}
            userLocation={userLocation}
            sortByDistance={sortByDistance}
            onToggleSortByDistance={() => setSortByDistance((v) => !v)}
            onRequestLocate={handleRequestLocate}
            isDrawMode={isDrawMode}
            isAddPinMode={isAddPinMode}
            onToggleDrawMode={() => {
              setIsDrawMode((v) => !v);
              setIsAddPinMode(false);
            }}
            onToggleAddPinMode={() => {
              setIsAddPinMode((v) => !v);
              setIsDrawMode(false);
            }}
            freehandCount={freehandPaths.length}
            onClearFreehand={handleClearFreehand}
            onAddPoiToRoute={handleAddPoiToRoute}
            onRemovePoiFromRouteList={handleRemovePoiFromRouteList}
            onRemoveStop={handleRemoveStop}
            onToggleStopChecked={handleToggleStopChecked}
            onSetStopAsStart={handleSetStopAsStart}
            onSetStopAsEnd={handleSetStopAsEnd}
            onMoveStop={handleMoveStop}
            onReorderStops={handleReorderStops}
            onUpdateStop={handleUpdateStop}
            onImportPreset={handleImportPreset}
            onImportByCode={handleImportByCode}
            onSelectPoi={(poi) => {
              setSelectedPoi(poi);
              setFocusTarget({ lat: poi.lat, lng: poi.lng, zoom: 15, token: Date.now() });
            }}
            onDeleteCustomPoi={handleDeleteCustomPoi}
            onToggleFavorite={handleToggleFavorite}
            onClearRoute={handleClearRoute}
            onOpenPoster={() => setPosterOpen(true)}
            onCopyCopywriting={handleCopyCopywriting}
            onCopyWechatCopy={async () => {
              const text = generateWechatGroupCopy(routeTitle, startTime, timeline, summary, travelMode);
              const ok = await copyToClipboard(text);
              showToast(ok ? '已复制微信群文字版行程！' : '复制失败，请检查剪贴板权限');
            }}
            onExportGpx={handleExportGpx}
            onExportJson={handleExportJson}
            onFocusStop={handleFocusStop}
            onMobileSheetOpenChange={setMobileSheetOpen}
          />

          <BottomDock
            travelMode={travelMode}
            onModeChange={setTravelMode}
            isDrawMode={isDrawMode}
            onToggleDrawMode={() => {
              setIsDrawMode((v) => !v);
              setIsAddPinMode(false);
            }}
            isAddPinMode={isAddPinMode}
            onToggleAddPinMode={() => {
              setIsAddPinMode((v) => !v);
              setIsDrawMode(false);
            }}
            mapStyle={mapStyle}
            onMapStyleChange={setMapStyle}
            freehandCount={freehandPaths.length}
            onClearFreehand={handleClearFreehand}
            onFitBounds={() => setFitBoundsToken((n) => n + 1)}
          />

          <PoiDetailCard
            poi={selectedPoi}
            inRoute={selectedPoi ? stops.some((s) => s.poiId === selectedPoi.id) : false}
            isFavorite={selectedPoi ? favoriteIds.includes(selectedPoi.id) : false}
            onClose={() => setSelectedPoi(null)}
            onAddToRoute={handleAddPoiToRoute}
            onRemoveFromRoute={handleRemovePoiFromRoute}
            onToggleFavorite={handleToggleFavorite}
          />
        </main>
      )}

      {/* 海报弹窗（地图页与票根详情页共用） */}
      <PosterModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        title={routeTitle}
        stops={stops}
        freehandPaths={freehandPaths}
        summary={summary}
        timeline={timeline}
        allPois={combinedPois}
        travelMode={travelMode}
        onToggleStopChecked={handleToggleStopChecked}
        onCheckAllStops={() => {
          const nextStops = stops.map((s) => ({ ...s, checked: true }));
          setStops(nextStops);
          let nextPassport = passport;
          for (const s of nextStops) {
            nextPassport = recordStampInPassport(nextPassport, s.poiId, true, {
              stops: nextStops,
              allPois: combinedPois,
              routeDistanceKm: summary.totalDistanceKm,
              routeTotalCost: Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1)),
            });
          }
          setPassport(nextPassport);
          showToast('已一键盖满今日全部印章并同步护照 ✨');
        }}
        onSuccess={showToast}
      />

      {/* 自定义地点打点弹窗（右键地图 / 点图加点） */}
      <CustomPinModal
        open={Boolean(pendingPinLatLng)}
        latLng={pendingPinLatLng}
        defaultName={pendingPinDefaults.name}
        defaultKind={pendingPinDefaults.kind}
        onClose={() => setPendingPinLatLng(null)}
        onConfirm={handleConfirmCustomPin}
      />

      {/* “啪”电子盖章微动效浮层 */}
      {stampFlashStop && (
        <div className="fixed inset-0 z-[90] pointer-events-none flex items-center justify-center">
          <div className="stamp-slam bg-[#FAF7F1]/92 backdrop-blur-md rounded-3xl p-4 shadow-[0_20px_50px_rgba(44,44,44,0.2)] border border-white/80">
            <StampSvg
              poiId={stampFlashStop.poiId}
              name={stampFlashStop.name}
              category={stampFlashStop.category}
              dateText={`${String(new Date().getMonth() + 1).padStart(2, '0')}.${String(new Date().getDate()).padStart(2, '0')}`}
              checked
              rotationDeg={-6}
              size={112}
            />
          </div>
        </div>
      )}

      {/* 🎲 沪逛抽签 / 今日盲盒路线弹窗 */}
      <BlindBoxModal
        open={blindBoxOpen}
        allPois={combinedPois}
        userLocation={userLocation}
        initialSeed={blindBoxSeed}
        onClose={() => {
          setBlindBoxOpen(false);
          setBlindBoxSeed(null);
        }}
        onAcceptRoute={handleAcceptBlindBox}
      />

      {/* 16 区城市漫游护照弹窗 */}
      <PassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
        passport={passport}
        allPois={combinedPois}
        currentStops={stops}
        currentDistanceKm={summary.totalDistanceKm}
        currentCost={Number((timeline.totalTicketCost + timeline.totalTransportCost).toFixed(1))}
      />

      {/* 全局 AI 智能规划预告弹窗（首页与地图页共用） */}
      <AiPreviewModal
        open={aiModalOpen}
        initialPrompt={aiInitialPrompt}
        onClose={() => setAiModalOpen(false)}
        onTryPreset={() => handleImportPreset(PRESET_ROUTES[0])}
      />

      {/* 邮箱登录 / 注册模态框（前端模拟登录态） */}
      <AuthModal
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(user, msg) => {
          setAuthUser(user);
          showToast(msg);
        }}
      />

      <Toast message={toastMsg} />
    </>
  );
}

export default App;

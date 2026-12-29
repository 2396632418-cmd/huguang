import { getRouteTagline, RecommendedRoute } from '../data/recommendedRoutes';
import { PoiItem, PresetRoute, TravelMode } from '../types';
import { formatDuration, haversineKm } from './geo';
import { buildItineraryTimeline, isCrossHuangpuRiver } from './itinerary';

/** 推荐路线站点名称到 166 地点 ID 的精确别名映射（处理括号/斜杠/简称差异） */
const STOP_NAME_TO_ID: Record<string, string> = {
  '新天地&新天地时尚': 'xintiandi',
  '陆家嘴滨江/陆家嘴天桥环廊': 'lujiazui-riverside',
  '张园&丰盛里': 'zhangyuan-fengshengli',
  'TX淮海 | 年轻力中心': 'tx-huaihai',
  '大学路(五角场)': 'daxue-road',
  '武康路 - 安福路': 'wukang-road',
  '巨鹿路-富民路-长乐路(巨富长)': 'jufuchang',
  '苏河湾滨步道(四行仓库-蝴蝶湾-昌平路桥)': 'suhewan-walk',
  '莫干山路M50创意园': 'm50-art',
  '衡山路-永嘉路-建国西路': 'hengshan-road',
  '思南路&思南公馆(含南昌路、皋兰路)': 'sinan-mansions',
  '多伦路文化名人街/山阴路': 'duolun-road',
  '新华路-番禺路(上生·新所&幸福里)': 'xinhua-road',
  '龙美术馆(西岸馆)': 'long-museum',
  '徐汇滨江/西岸美术馆大道': 'xuhui-riverside',
  '世界会客厅周边': 'north-bund',
  // 补充 13 个高频点位别名映射
  '西岸美术馆': 'west-bund-museum',
  '油罐艺术中心': 'tank-shanghai',
  '愚谷邨': 'yugu-village',
  '岐山村': 'qishan-village',
  '愚园路公共市集': 'yuyuan-market',
  '巨鹿路158坊及周边酒吧街': 'julu-158',
  '延庆路': 'yanqing-road',
  '宋庆龄故居': 'soong-ching-ling',
  '放生桥': 'fangsheng-bridge',
  '北大街': 'beidajie-zhujiajiao',
  '大清邮局': 'qing-post-office',
  '课植园': 'kezhi-garden',
  '小巨蛋/彩虹桥': 'north-bund-egg',
};

/** 匹配单个推荐路线站点到 POI 库（即使原 JSON 标了 inCatalog:false，若补库存在也优先匹配） */
export function resolveStopPoi(
  stopName: string,
  inCatalog: boolean,
  allPois: PoiItem[]
): PoiItem | null {
  const aliasId = STOP_NAME_TO_ID[stopName];
  if (aliasId) {
    const found = allPois.find((p) => p.id === aliasId);
    if (found) return found;
  }
  if (!inCatalog) return null;
  const exact = allPois.find((p) => !p.isCustom && p.name === stopName);
  if (exact) return exact;
  // 容错：去掉空格与括号再匹配
  const norm = (s: string) => s.replace(/[\s（）()&/／|｜·—-]/g, '').toLowerCase();
  const target = norm(stopName);
  return allPois.find((p) => !p.isCustom && norm(p.name) === target) ?? null;
}

/** 格式化友好时长文案：「约 3 小时」或「约 2.5-3.5 小时」 */
export function formatDurationRange(range: [number, number]): string {
  const [min, max] = range;
  if (min === max) return `约 ${min} 小时`;
  return `约 ${min}-${max} 小时`;
}

/** 格式化友好预算文案：「¥0-70」或「免费」 */
export function formatBudgetRange(range: [number, number]): string {
  const [min, max] = range;
  if (min === 0 && max === 0) return '免费';
  return `¥${min}-${max}`;
}

/** 取第一个 inCatalog: true 且能匹配到的站点的封面图 */
export function getRouteCoverImage(
  route: RecommendedRoute,
  allPois: PoiItem[]
): string | undefined {
  for (const s of route.stops) {
    if (!s.inCatalog) continue;
    const poi = resolveStopPoi(s.name, true, allPois);
    if (poi?.imageUrl) return poi.imageUrl;
  }
  return undefined;
}

/** 单一数据源：动态计算推荐路线的真实里程、时长与花费（卡面与详情页 100% 一致） */
export interface ComputedRouteSummary {
  matchedPois: PoiItem[];
  travelMode: TravelMode;
  totalMinutes: number;
  durationText: string;
  totalDistanceKm: number;
  /** 总花费 = 各景点门票 + 各段跨江轮渡费 + 各段地铁/交通新票价之和 */
  totalCost: number;
  ticketCost: number;
  metroCost: number;
  ferryCost: number;
  costBreakdownText?: string;
  crossesRiver: boolean;
}

export function computeRouteSummary(
  route: RecommendedRoute,
  allPois: PoiItem[]
): ComputedRouteSummary {
  const seen = new Set<string>();
  const matchedPois: PoiItem[] = [];
  const stayMap: Record<string, number> = {};

  for (const s of route.stops) {
    const poi = resolveStopPoi(s.name, s.inCatalog, allPois);
    if (!poi || seen.has(poi.id)) continue;
    seen.add(poi.id);
    matchedPois.push(poi);
    stayMap[poi.id] = route.category === 'night' ? Math.min(s.stayMin, 50) : s.stayMin;
  }

  let dist = 0;
  let crossesRiver = false;
  for (let i = 0; i < matchedPois.length - 1; i++) {
    dist += haversineKm(matchedPois[i], matchedPois[i + 1]);
    if (isCrossHuangpuRiver(matchedPois[i], matchedPois[i + 1])) crossesRiver = true;
  }

  const travelMode: TravelMode =
    route.area.includes('青浦') || route.area.includes('松江') || dist > 5
      ? 'metro'
      : route.category === 'park' && dist > 3
      ? 'bike'
      : 'walk';

  // 仅真正的夜上海分类或短时夜景线判为夜线；全天白天经典线（如「外滩晨光—豫园—上博—南京路夜景线」）绝不误判
  const isNightRoute =
    route.category === 'night' ||
    (route.durationHours[1] <= 4 && /夜景|蓝调|夜色|夜生活/.test(route.name));

  const stops = matchedPois.map((p) => ({
    uid: p.id,
    poiId: p.id,
    name: p.name,
    district: p.district,
    category: p.category,
    lat: p.lat,
    lng: p.lng,
    stayMinutes: stayMap[p.id] ?? p.durationMinutes,
    cost: p.ticketPrice,
    note: '',
    checked: false,
  }));

  const timeline = buildItineraryTimeline(stops, allPois, {
    startTime: isNightRoute ? '16:30' : '09:30',
    mode: travelMode,
    includeLunch: !isNightRoute && stops.length >= 4,
  });

  let metroCost = 0;
  let ferryCost = 0;
  for (const e of timeline.entries) {
    const seg = e.segmentAfter;
    if (!seg || seg.cost <= 0) continue;
    if (seg.label === '跨江轮渡') {
      ferryCost += seg.cost;
    } else if (seg.mode === 'metro') {
      metroCost += seg.cost;
    }
  }
  const ticketCost = Math.round(timeline.totalTicketCost);
  const parts: string[] = [];
  if (metroCost > 0) parts.push(`地铁 ¥${Math.round(metroCost)}`);
  if (ferryCost > 0) parts.push(`轮渡 ¥${Math.round(ferryCost)}`);
  const costBreakdownText = parts.length > 0 ? `含${parts.join(' + ')}` : undefined;

  return {
    matchedPois,
    travelMode,
    totalMinutes: timeline.totalMinutes,
    durationText: formatDuration(timeline.totalMinutes),
    totalDistanceKm: timeline.totalDistanceKm,
    totalCost: Math.round(timeline.totalTicketCost + timeline.totalTransportCost),
    ticketCost,
    metroCost: Math.round(metroCost),
    ferryCost: Math.round(ferryCost),
    costBreakdownText,
    crossesRiver,
  };
}

/** 将一条 RecommendedRoute 转换为可一键导入地图页的 PresetRoute（保留去重后的 inCatalog 站点与建议时长） */
export function toPresetRoute(
  route: RecommendedRoute,
  allPois: PoiItem[]
): PresetRoute {
  const seen = new Set<string>();
  const poiIds: string[] = [];
  const notes: Record<string, string> = {};
  const stopStayMinutes: Record<string, number> = {};
  const matchedPois: PoiItem[] = [];

  // 仅真正的夜上海分类或短时夜景线判为夜线；全天白天经典线（如「外滩晨光—豫园—上博—南京路夜景线」）绝不误判
  const isNightRoute =
    route.category === 'night' ||
    (route.durationHours[1] <= 4 && /夜景|蓝调|夜色|夜生活/.test(route.name));

  for (const s of route.stops) {
    const poi = resolveStopPoi(s.name, s.inCatalog, allPois);
    if (!poi) continue;
    if (seen.has(poi.id)) continue;
    seen.add(poi.id);
    poiIds.push(poi.id);
    matchedPois.push(poi);
    const stay = isNightRoute ? Math.min(s.stayMin, 50) : s.stayMin;
    stopStayMinutes[poi.id] = stay;
    notes[poi.id] = `建议停留 ${stay} 分钟`;
  }

  let dist = 0;
  for (let i = 0; i < matchedPois.length - 1; i++) {
    dist += haversineKm(matchedPois[i], matchedPois[i + 1]);
  }
  const travelMode: TravelMode =
    route.area.includes('青浦') || route.area.includes('松江') || dist > 5
      ? 'metro'
      : route.category === 'park' && dist > 3
      ? 'bike'
      : 'walk';

  const subtitle = route.stops.map((s) => s.name.split(/[（(/]/)[0]).join(' → ');

  return {
    id: route.id,
    title: route.name,
    tagline: getRouteTagline(route),
    subtitle,
    description: route.note,
    coverTag: route.scenes[0] || route.area,
    travelMode,
    poiIds,
    notes,
    stopStayMinutes,
    isNightRoute,
    defaultStartTime: isNightRoute ? '16:30' : '09:30',
  };
}

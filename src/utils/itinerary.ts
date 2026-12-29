import { LatLng, PoiItem, RouteStop, TravelMode } from '../types';
import { MetroLegPlan, planMetroLeg } from '../data/metroStations';
import { gcj02ToWgs84, haversineKm } from './geo';
import { estimateTransport, TransportEstimate } from './transport';

const ROAD_FACTOR = 1.28;

/** 黄浦江中轴核心参考折线（原始 GCJ-02，统一转为 WGS-84 与站点坐标对齐） */
const HUANGPU_RIVER_POINTS: Array<[number, number]> = (
  [
    [31.02, 121.46],
    [31.10, 121.48],
    [31.15, 121.466],
    [31.18, 121.468],
    [31.205, 121.485],
    [31.225, 121.498],
    [31.240, 121.493],
    [31.250, 121.515],
    [31.265, 121.545],
    [31.290, 121.568],
    [31.340, 121.555],
    [31.395, 121.510],
  ] as Array<[number, number]>
).map(([lat, lng]) => {
  const w = gcj02ToWgs84(lat, lng);
  return [w.lat, w.lng];
});

/** 估算给定纬度处黄浦江河心经度（仅在中心城区 31.02~31.40 区间判断） */
function riverLngAtLat(lat: number): number | null {
  if (lat < 31.02 || lat > 31.40) return null;
  for (let i = 0; i < HUANGPU_RIVER_POINTS.length - 1; i++) {
    const [lat1, lng1] = HUANGPU_RIVER_POINTS[i];
    const [lat2, lng2] = HUANGPU_RIVER_POINTS[i + 1];
    if (lat >= lat1 && lat <= lat2) {
      const t = (lat - lat1) / (lat2 - lat1 || 1);
      return lng1 + t * (lng2 - lng1);
    }
  }
  return null;
}

/** 判断两点是否跨黄浦江（分别在浦西与浦东两侧） */
export function isCrossHuangpuRiver(a: LatLng, b: LatLng): boolean {
  const ra = riverLngAtLat(a.lat);
  const rb = riverLngAtLat(b.lat);
  if (ra === null || rb === null) return false;
  const sideA = a.lng > ra ? 'east' : 'west';
  const sideB = b.lng > rb ? 'east' : 'west';
  return sideA !== sideB;
}

export interface EvaluatedSegment extends TransportEstimate {
  crossRiver: boolean;
  suggestTransit: boolean;
  modeLabel: string;
  metroPlan?: MetroLegPlan;
}

/** 评估两点间交通段（步行 15 分钟内默认步行；禁止 0 站地铁收费；跨线带换乘站与换乘线） */
export function evaluateSegment(a: LatLng, b: LatLng, mode: TravelMode): EvaluatedSegment {
  const km = Number((haversineKm(a, b) * ROAD_FACTOR).toFixed(2));
  const crossRiver = isCrossHuangpuRiver(a, b);
  const walkMinutes = Math.max(1, Math.round((km * 1000) / 80));

  // 步行 15 分钟内且非跨江：默认步行，不许硬插地铁段
  if (!crossRiver && mode === 'metro' && walkMinutes <= 15) {
    const walkEst = estimateTransport(km, 'walk', false);
    return {
      ...walkEst,
      subTip: '步行 15 分钟内默认步行（无需进站乘地铁）',
      crossRiver: false,
      suggestTransit: false,
      modeLabel: `${walkEst.emoji} ${walkEst.label}`,
    };
  }

  // 跨黄浦江：禁止普通步行或骑行，自动转为 2 元轮渡或真实地铁过江
  if (crossRiver && (mode === 'walk' || mode === 'bike')) {
    if (km <= 3.5) {
      return {
        mode: 'metro',
        emoji: '⛴️',
        label: '跨江轮渡',
        km,
        minutes: 10,
        cost: 2,
        costText: '¥2',
        subTip: '金陵东路 ↔ 东昌路轮渡（或地铁2号线过江）',
        crossRiver: true,
        suggestTransit: true,
        modeLabel: '⛴️ 跨江轮渡',
        isEstimated: true,
      };
    }
    const plan = planMetroLeg(a, b);
    return {
      mode: 'metro',
      emoji: '🚇',
      label: '地铁过江',
      km,
      minutes: plan.totalMinutes,
      cost: plan.cost,
      costText: `¥${plan.cost}`,
      subTip: plan.summaryText,
      crossRiver: true,
      suggestTransit: true,
      modeLabel: plan.isTransfer
        ? `🚇 ${plan.lineLabel}→${plan.transferLine}`
        : `🚇 ${plan.lineLabel}`,
      isEstimated: false,
      metroPlan: plan,
    };
  }

  if (mode === 'metro') {
    const plan = planMetroLeg(a, b);
    // 禁止同站进出或坐 0 站收费：自动降级为步行 ¥0
    if (plan.sameStation || plan.stationCount === 0) {
      const walkEst = estimateTransport(km, 'walk', crossRiver);
      return {
        ...walkEst,
        subTip: '同站范围无需乘地铁，已自动切换步行（¥0）',
        crossRiver,
        suggestTransit: false,
        modeLabel: `${walkEst.emoji} ${walkEst.label}`,
      };
    }
    return {
      mode: 'metro',
      emoji: '🚇',
      label: '地铁',
      km,
      minutes: plan.totalMinutes,
      cost: plan.cost,
      costText: `¥${plan.cost}`,
      subTip: plan.summaryText,
      crossRiver,
      suggestTransit: false,
      modeLabel: plan.isTransfer
        ? `🚇 ${plan.lineLabel}→${plan.transferLine}`
        : `🚇 ${plan.lineLabel}`,
      isEstimated: false,
      metroPlan: plan,
    };
  }

  const est = estimateTransport(km, mode, crossRiver);
  const suggestTransit = mode === 'walk' && km > 2.5;

  return {
    ...est,
    crossRiver,
    suggestTransit,
    modeLabel: `${est.emoji} ${est.label}`,
  };
}

/**
 * Nearest Insertion 算法：将新站点插入到已有路线总距离（含跨江惩罚）最小的顺路位置
 * 严禁直接追加到数组末尾导致跨江折返
 */
export function insertStopOptimally(
  existingStops: RouteStop[],
  newStop: RouteStop
): { nextStops: RouteStop[]; insertedIndex: number } {
  if (existingStops.length === 0) {
    return { nextStops: [newStop], insertedIndex: 0 };
  }

  const pairCost = (a: LatLng, b: LatLng) => {
    const dist = haversineKm(a, b) * ROAD_FACTOR;
    const crossPenalty = isCrossHuangpuRiver(a, b) ? 8.0 : 0;
    return dist + crossPenalty;
  };

  const totalCost = (list: RouteStop[]) => {
    let sum = 0;
    for (let i = 0; i < list.length - 1; i++) {
      sum += pairCost(list[i], list[i + 1]);
    }
    return sum;
  };

  let bestIdx = existingStops.length;
  let bestCost = Infinity;

  for (let i = 0; i <= existingStops.length; i++) {
    const candidate = [
      ...existingStops.slice(0, i),
      newStop,
      ...existingStops.slice(i),
    ];
    const c = totalCost(candidate);
    if (c < bestCost) {
      bestCost = c;
      bestIdx = i;
    }
  }

  const nextStops = [
    ...existingStops.slice(0, bestIdx),
    newStop,
    ...existingStops.slice(bestIdx),
  ];
  return { nextStops, insertedIndex: bestIdx };
}

/**
 * 一键顺路智能排序（固定起点，Nearest Neighbor + 2-opt 微调）
 * 彻底消除跨江折返绕远路
 */
export function optimizeStopsOrder(stops: RouteStop[]): RouteStop[] {
  if (stops.length <= 2) return stops;

  const fixedStart = stops[0];
  const remaining = stops.slice(1);
  const ordered: RouteStop[] = [fixedStart];

  // Nearest Neighbor 贪心构建初始路线
  while (remaining.length > 0) {
    const curr = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestCost = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineKm(curr, remaining[i]);
      // 对跨江边施加小惩罚，优先逛完同一岸再过江
      const crossPenalty = isCrossHuangpuRiver(curr, remaining[i]) ? 2.2 : 0;
      const score = dist + crossPenalty;
      if (score < bestCost) {
        bestCost = score;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  // 2-opt 局部微调（覆盖到末尾站点，确保 3 站及以上也能真正重排到总路程最短顺序）
  const edgeCost = (a: RouteStop, b: RouteStop) =>
    haversineKm(a, b) + (isCrossHuangpuRiver(a, b) ? 2.2 : 0);
  const pathCost = (list: RouteStop[]) => {
    let sum = 0;
    for (let k = 0; k < list.length - 1; k++) {
      sum += edgeCost(list[k], list[k + 1]);
    }
    return sum;
  };

  let bestOrder = [...ordered];
  let bestScore = pathCost(bestOrder);
  let improved = true;
  let guard = 0;
  while (improved && guard < 40) {
    improved = false;
    guard++;
    for (let i = 1; i < bestOrder.length - 1; i++) {
      for (let j = i + 1; j < bestOrder.length; j++) {
        const candidate = [
          ...bestOrder.slice(0, i),
          ...bestOrder.slice(i, j + 1).reverse(),
          ...bestOrder.slice(j + 1),
        ];
        const score = pathCost(candidate);
        if (score + 0.01 < bestScore) {
          bestOrder = candidate;
          bestScore = score;
          improved = true;
        }
      }
    }
  }

  return bestOrder;
}

/** "09:30" -> 570 */
export function parseTimeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return 9 * 60 + 30;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

/** 570 -> "09:30"（超过 24h 显示次日标记） */
export function formatClock(totalMinutes: number): string {
  const nextDay = totalMinutes >= 24 * 60;
  const mod = ((Math.round(totalMinutes) % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = String(Math.floor(mod / 60)).padStart(2, '0');
  const m = String(mod % 60).padStart(2, '0');
  return nextDay ? `次日 ${h}:${m}` : `${h}:${m}`;
}

/** 检测预计到达时间是否与开放时间或周一闭馆冲突 */
export function checkOpenHoursConflict(
  arrivalMinutes: number,
  openHours: string | undefined,
  dayOfWeek: number = new Date().getDay()
): string | null {
  if (!openHours) return null;
  if (openHours.includes('全天开放')) return null;

  if (dayOfWeek === 1 && /周一闭馆|周一闭园/.test(openHours)) {
    return `⚠️ 今日周一可能闭馆（${openHours}）`;
  }
  if (dayOfWeek === 2 && /周二闭馆/.test(openHours)) {
    return `⚠️ 今日周二可能闭馆（${openHours}）`;
  }

  const rangeMatch = /(\d{1,2}):(\d{2})\s*[-–~]\s*(\d{1,2}):(\d{2})/.exec(openHours);
  if (!rangeMatch) return null;

  const openStart = Number(rangeMatch[1]) * 60 + Number(rangeMatch[2]);
  const openEnd = Number(rangeMatch[3]) * 60 + Number(rangeMatch[4]);
  const modArrival = arrivalMinutes % (24 * 60);

  if (modArrival < openStart || modArrival >= openEnd) {
    return `⚠️ 预计到达时可能已闭馆（开放：${rangeMatch[1].padStart(2, '0')}:${rangeMatch[2]}-${rangeMatch[3].padStart(2, '0')}:${rangeMatch[4]}）`;
  }
  return null;
}

export interface TimelineEntry {
  stop: RouteStop;
  index: number;
  arriveMinutes: number;
  leaveMinutes: number;
  arriveText: string;
  leaveText: string;
  segmentAfter: EvaluatedSegment | null;
  openConflict: string | null;
  insertLunchAfter: boolean;
  lunchStartText?: string;
  lunchEndText?: string;
}

export interface ItineraryTimeline {
  entries: TimelineEntry[];
  endMinutes: number;
  endTimeText: string;
  totalMinutes: number;
  totalTransportMinutes: number;
  totalStayMinutes: number;
  totalLunchMinutes: number;
  totalBufferMinutes: number;
  totalTicketCost: number;
  totalTransportCost: number;
  totalWalkKm: number;
  totalDistanceKm: number;
  hasLunchBreak: boolean;
  isOverloaded: boolean;
  overloadReason: string | null;
}

export function buildItineraryTimeline(
  stops: RouteStop[],
  allPois: PoiItem[],
  options: {
    startTime: string;
    mode: TravelMode;
    includeLunch: boolean;
    lunchMinutes?: number;
    dayOfWeek?: number;
  }
): ItineraryTimeline {
  const startMin = parseTimeToMinutes(options.startTime);
  const lunchDuration = options.lunchMinutes ?? 60;
  const dayOfWeek = options.dayOfWeek ?? new Date().getDay();

  if (stops.length === 0) {
    return {
      entries: [],
      endMinutes: startMin,
      endTimeText: formatClock(startMin),
      totalMinutes: 0,
      totalTransportMinutes: 0,
      totalStayMinutes: 0,
      totalLunchMinutes: 0,
      totalBufferMinutes: 0,
      totalTicketCost: 0,
      totalTransportCost: 0,
      totalWalkKm: 0,
      totalDistanceKm: 0,
      hasLunchBreak: false,
      isOverloaded: false,
      overloadReason: null,
    };
  }

  const lunchWindowStart = 11 * 60 + 30;
  const lunchWindowEnd = 13 * 60 + 30;
  const noonMin = 12 * 60;

  // 第一遍预排：算出每站不加午餐时的预计离开时刻与每段交通
  const preSegments: Array<EvaluatedSegment | null> = [];
  const preLeaves: number[] = [];
  let preCursor = startMin;
  for (let i = 0; i < stops.length; i++) {
    const stay = Math.max(0, Number(stops[i].stayMinutes) || 0);
    preCursor += stay;
    preLeaves.push(preCursor);
    if (i < stops.length - 1) {
      const segMode: TravelMode = stops[i].nextMode ?? options.mode;
      const seg = evaluateSegment(stops[i], stops[i + 1], segMode);
      preSegments.push(seg);
      preCursor += seg.minutes;
    } else {
      preSegments.push(null);
    }
  }

  // 若行程跨越 11:30-13:30 且未关闭午餐，挑选「最接近 12:00」的站点边界（非最后一站）插入 60 分钟午餐
  let bestLunchAfterIdx = -1;
  const tripCrossesLunch =
    options.includeLunch &&
    stops.length >= 2 &&
    startMin < lunchWindowEnd &&
    preCursor > lunchWindowStart;
  if (tripCrossesLunch) {
    let bestDiff = Infinity;
    for (let i = 0; i < stops.length - 1; i++) {
      const diff = Math.abs(preLeaves[i] - noonMin);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestLunchAfterIdx = i;
      }
    }
  }

  // 第二遍正式生成时间轴：在最接近 12:00 的边界插入午餐，后续站点整体顺延 lunchDuration 分钟
  let cursor = startMin;
  let lunchInserted = false;
  let totalLunchMinutes = 0;
  const totalBufferMinutes = 0;
  let totalWalkKm = 0;
  let totalDistanceKm = 0;
  let totalTransportMinutes = 0;
  let totalStayMinutes = 0;
  let totalTicketCost = 0;
  let totalTransportCost = 0;
  const entries: TimelineEntry[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const poiMeta = allPois.find((p) => p.id === stop.poiId);
    const arriveMinutes = cursor;
    const stay = Math.max(0, Number(stop.stayMinutes) || 0);
    totalStayMinutes += stay;
    totalTicketCost += Math.max(0, Number(stop.cost) || 0);
    const leaveMinutes = arriveMinutes + stay;
    const openConflict = checkOpenHoursConflict(arriveMinutes, poiMeta?.openHours, dayOfWeek);

    let insertLunchAfter = false;
    let lunchStartText: string | undefined;
    let lunchEndText: string | undefined;

    cursor = leaveMinutes;

    if (i === bestLunchAfterIdx && !lunchInserted) {
      lunchInserted = true;
      insertLunchAfter = true;
      lunchStartText = formatClock(cursor);
      cursor += lunchDuration;
      totalLunchMinutes += lunchDuration;
      lunchEndText = formatClock(cursor);
    }

    let segmentAfter: EvaluatedSegment | null = null;
    if (i < stops.length - 1) {
      const segMode: TravelMode = stop.nextMode ?? options.mode;
      segmentAfter = preSegments[i] ?? evaluateSegment(stop, stops[i + 1], segMode);
      totalDistanceKm += segmentAfter.km;
      totalTransportMinutes += segmentAfter.minutes;
      totalTransportCost += segmentAfter.cost;
      if (segMode === 'walk') {
        totalWalkKm += segmentAfter.km;
      }
      cursor += segmentAfter.minutes;
    }

    entries.push({
      stop,
      index: i,
      arriveMinutes,
      leaveMinutes,
      arriveText: formatClock(arriveMinutes),
      leaveText: formatClock(leaveMinutes),
      segmentAfter,
      openConflict,
      insertLunchAfter,
      lunchStartText,
      lunchEndText,
    });
  }

  const totalMinutes = cursor - startMin;
  const isOverloaded = totalMinutes > 8 * 60 || totalWalkKm > 12;
  const overloadReason = isOverloaded
    ? `今日行程较满（约 ${(totalMinutes / 60).toFixed(1)} 小时 / 步行 ${totalWalkKm.toFixed(1)} km），建议删减 1~2 站或切换地铁`
    : null;

  return {
    entries,
    endMinutes: cursor,
    endTimeText: formatClock(cursor),
    totalMinutes,
    totalTransportMinutes,
    totalStayMinutes,
    totalLunchMinutes,
    totalBufferMinutes,
    totalTicketCost: Number(totalTicketCost.toFixed(1)),
    totalTransportCost: Number(totalTransportCost.toFixed(1)),
    totalWalkKm: Number(totalWalkKm.toFixed(2)),
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
    hasLunchBreak: lunchInserted,
    isOverloaded,
    overloadReason,
  };
}

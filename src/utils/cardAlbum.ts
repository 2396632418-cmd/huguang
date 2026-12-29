import { ALL_POIS } from '../data/pois';
import { RecommendedRoute } from '../data/recommendedRoutes';
import { SEASONAL_TOPICS } from '../data/seasonalTopics';
import { isMondayClosedRoute, isMondayToday } from './alerts';
import { computeRouteSummary } from './routeMatcher';
import { ShanghaiLiveWeather } from './weather';

export type CardRarity = 'limited' | 'rare' | 'common';

const ALBUM_STORAGE_KEY = 'huguang_card_album_v1';

const LIMITED_ROUTE_IDS = new Set<string>(
  SEASONAL_TOPICS.flatMap((t) => (t.id === 'new-year' || t.id === 'sakura' || t.id === 'ginkgo' ? t.routeIds : []))
);

/** 计算路线卡稀有度：限定（仅季节/节日专题线） / 稀有（小众 Citywalk & 看展） / 普通 */
export function getRouteRarity(route: RecommendedRoute): CardRarity {
  if (LIMITED_ROUTE_IDS.has(route.id)) return 'limited';
  if (route.category === 'citywalk' || route.category === 'exhibition') return 'rare';
  return 'common';
}

export const RARITY_META: Record<
  CardRarity,
  { label: string; badgeClass: string; borderClass: string }
> = {
  limited: {
    label: '限定',
    badgeClass: 'bg-[#C89B54] text-white border border-[#FAF7F0]/70',
    borderClass: 'border-[2px] border-[#C89B54] shadow-[0_20px_50px_rgba(200,155,84,0.22)]',
  },
  rare: {
    label: '稀有',
    badgeClass: 'bg-[#1E4D3B] text-[#FAF7F0] border border-[#FAF7F0]/60',
    borderClass: 'border-[1.5px] border-[#1E4D3B]/45 shadow-[0_20px_50px_rgba(30,77,59,0.14)]',
  },
  common: {
    label: '普通',
    badgeClass: 'bg-[#F3EFE6] text-[#5E6B64] border border-[#1E4D3B]/15',
    borderClass: 'border border-[#1E4D3B]/15 shadow-[0_20px_50px_rgba(30,77,59,0.10)]',
  },
};

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export interface ReasonContext {
  areaLabel?: string;
  durationLabel?: string;
}

/**
 * 生成结合「当天星期 + 实时天气 + 片区 + 时长 + 起终点 + 站数 + 预算」的具体一句话
 * （严禁硬编心情与空泛套话）
 */
export function buildSpecificReason(
  route: RecommendedRoute,
  weather: ShanghaiLiveWeather | null,
  context?: ReasonContext
): string {
  const day = new Date().getDay();
  const dayLabel = WEEKDAY_NAMES[day];
  const monday = isMondayToday();
  const temp = weather?.tempC;
  const cond = weather?.condition ?? 'sunny';

  const firstStop = route.stops[0]?.name.replace(/[（(/&].*$/, '') || route.area;
  const secondStop = route.stops[1]?.name.replace(/[（(/&].*$/, '');
  const lastStop =
    route.stops[route.stops.length - 1]?.name.replace(/[（(/&].*$/, '') || route.area;
  const stopCount = route.stops.length;

  const targetArea =
    context?.areaLabel &&
    context.areaLabel !== '全部' &&
    !route.area.includes(context.areaLabel)
      ? `${context.areaLabel}（${route.area}）`
      : route.area;
  const stopSpanPhrase =
    firstStop === lastStop && secondStop
      ? `从「${firstStop}」出发经「${secondStop}」等共 ${stopCount} 站回到「${lastStop}」`
      : `从「${firstStop}」到「${lastStop}」共 ${stopCount} 站`;

  const durationPhrase =
    context?.durationLabel && context.durationLabel !== '随心走'
      ? `按${context.durationLabel}档`
      : `约 ${route.durationHours[0]}-${route.durationHours[1]} 小时`;

  const weatherClause =
    cond === 'rainy'
      ? `${dayLabel}上海有雨${typeof temp === 'number' ? ` ${temp}℃` : ''}`
      : cond === 'windy' || (typeof temp === 'number' && temp <= 10)
      ? `${dayLabel}上海 ${typeof temp === 'number' ? `${temp}℃` : ''}偏凉有风`
      : typeof temp === 'number'
      ? `${dayLabel}上海 ${temp}℃ ${weather?.label || '晴朗'}`
      : `${dayLabel}上海${weather?.label || '晴朗'}`;

  const mondayClause =
    monday && !isMondayClosedRoute(route) ? '，已避开周一闭馆场馆' : '';

  const actualCost = Math.round(computeRouteSummary(route, ALL_POIS).totalCost);
  const budgetClause = actualCost === 0 ? '预估 ¥0' : `预估约 ¥${actualCost}`;

  return `${weatherClause}${mondayClause}；${durationPhrase}，在${targetArea}${stopSpanPhrase}，${budgetClause}。`;
}

export function loadCollectedCardIds(): string[] {
  try {
    const raw = localStorage.getItem(ALBUM_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function collectCardId(routeId: string): {
  ids: string[];
  alreadyOwned: boolean;
} {
  const current = loadCollectedCardIds();
  if (current.includes(routeId)) {
    return { ids: current, alreadyOwned: true };
  }
  const next = [routeId, ...current];
  try {
    localStorage.setItem(ALBUM_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 忽略配额错误
  }
  return { ids: next, alreadyOwned: false };
}

import { RecommendedRoute } from '../data/recommendedRoutes';
import { PoiItem } from '../types';

const MONDAY_CLOSED_KEYWORDS = [
  '上海博物馆',
  '豫园',
  '四行仓库',
  '西岸美术馆',
  '油罐艺术中心',
  '龙美术馆',
  '鲁迅纪念馆',
  '多伦现代美术馆',
  '上海自然博物馆',
  '宋庆龄故居',
  '上海邮政博物馆',
  '刘海粟美术馆',
];

const RESERVATION_KEYWORDS = [
  '上海博物馆',
  '上博东馆',
  '上海自然博物馆',
  '共青国家森林公园',
  '上海天文馆',
  '上海科技馆',
  '上海市历史博物馆',
  '四行仓库',
  '浦东美术馆',
  '迪士尼',
  '广富林',
];

export function isMondayToday(now: Date = new Date()): boolean {
  return now.getDay() === 1;
}

export function isMondayClosedName(name: string): boolean {
  return MONDAY_CLOSED_KEYWORDS.some((kw) => name.includes(kw));
}

export function isMondayClosedRoute(route: RecommendedRoute): boolean {
  if (/周一闭馆/.test(route.note)) return true;
  return route.stops.some((s) => isMondayClosedName(s.name));
}

export function requiresReservation(poiOrName: PoiItem | string): boolean {
  if (typeof poiOrName === 'string') {
    return RESERVATION_KEYWORDS.some((kw) => poiOrName.includes(kw));
  }
  if (poiOrName.isCustom) return false;
  if (/需预约|提前预约|预约/.test(poiOrName.openHours || '') || /需预约|提前预约/.test(poiOrName.description || '')) {
    return true;
  }
  return RESERVATION_KEYWORDS.some((kw) => poiOrName.name.includes(kw));
}

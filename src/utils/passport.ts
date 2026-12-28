import { PoiItem, RouteStop } from '../types';
import { isCrossHuangpuRiver } from './itinerary';

const PASSPORT_KEY = 'huguang_passport_v1';

export const SHANGHAI_16_DISTRICTS = [
  '黄浦区',
  '徐汇区',
  '静安区',
  '长宁区',
  '虹口区',
  '杨浦区',
  '普陀区',
  '浦东新区',
  '闵行区',
  '宝山区',
  '嘉定区',
  '松江区',
  '青浦区',
  '金山区',
  '奉贤区',
  '崇明区',
] as const;

export interface PassportState {
  stampedPoiIds: string[];
  stampedAt: Record<string, number>;
  totalKm: number;
  recordedSignatures: string[];
  unlockedFlags: {
    rainyTrip: boolean;
    freeTrip: boolean;
    crossRiver: boolean;
    nightWalk: boolean;
    longWalk: boolean;
  };
}

const DEFAULT_PASSPORT: PassportState = {
  stampedPoiIds: [],
  stampedAt: {},
  totalKm: 0,
  recordedSignatures: [],
  unlockedFlags: {
    rainyTrip: false,
    freeTrip: false,
    crossRiver: false,
    nightWalk: false,
    longWalk: false,
  },
};

export function loadPassport(): PassportState {
  try {
    const raw = localStorage.getItem(PASSPORT_KEY);
    if (!raw) return DEFAULT_PASSPORT;
    const parsed = JSON.parse(raw) as Partial<PassportState>;
    return {
      stampedPoiIds: Array.isArray(parsed.stampedPoiIds) ? parsed.stampedPoiIds : [],
      stampedAt: parsed.stampedAt && typeof parsed.stampedAt === 'object' ? parsed.stampedAt : {},
      totalKm: typeof parsed.totalKm === 'number' ? parsed.totalKm : 0,
      recordedSignatures: Array.isArray(parsed.recordedSignatures) ? parsed.recordedSignatures : [],
      unlockedFlags: {
        rainyTrip: Boolean(parsed.unlockedFlags?.rainyTrip),
        freeTrip: Boolean(parsed.unlockedFlags?.freeTrip),
        crossRiver: Boolean(parsed.unlockedFlags?.crossRiver),
        nightWalk: Boolean(parsed.unlockedFlags?.nightWalk),
        longWalk: Boolean(parsed.unlockedFlags?.longWalk),
      },
    };
  } catch {
    return DEFAULT_PASSPORT;
  }
}

export function savePassport(state: PassportState): void {
  try {
    localStorage.setItem(PASSPORT_KEY, JSON.stringify(state));
  } catch {
    // 忽略隐私模式配额错误
  }
}

/** 打卡/取消打卡时同步记录护照与成就 */
export function recordStampInPassport(
  prev: PassportState,
  poiId: string,
  checked: boolean,
  context?: {
    stops: RouteStop[];
    allPois: PoiItem[];
    routeDistanceKm: number;
    routeTotalCost: number;
  }
): PassportState {
  const nextIds = new Set(prev.stampedPoiIds);
  const nextStampedAt = { ...prev.stampedAt };
  let nextTotalKm = prev.totalKm;
  const nextSigs = new Set(prev.recordedSignatures);
  const nextFlags = { ...prev.unlockedFlags };

  if (checked) {
    if (!nextIds.has(poiId)) {
      nextIds.add(poiId);
      nextStampedAt[poiId] = Date.now();
    }
  } else {
    nextIds.delete(poiId);
  }

  if (checked && context && context.stops.length > 0) {
    const checkedStops = context.stops.filter((s) => s.checked || s.poiId === poiId);
    const hasAllChecked = checkedStops.length === context.stops.length;

    // 里程累加：以整条路线签名去重
    if (hasAllChecked && context.routeDistanceKm > 0) {
      const sig = context.stops.map((s) => s.poiId).sort().join('|');
      if (!nextSigs.has(sig)) {
        nextSigs.add(sig);
        nextTotalKm = Number((nextTotalKm + context.routeDistanceKm).toFixed(1));
      }
      if (context.routeTotalCost === 0) {
        nextFlags.freeTrip = true;
      }
      if (context.routeDistanceKm > 8) {
        nextFlags.longWalk = true;
      }
    }

    // 跨黄浦江检测
    for (let i = 0; i < context.stops.length; i++) {
      for (let j = i + 1; j < context.stops.length; j++) {
        if (isCrossHuangpuRiver(context.stops[i], context.stops[j])) {
          nextFlags.crossRiver = true;
        }
      }
    }

    // 室内避雨 & 落日/夜景检测
    const poiMap = new Map(context.allPois.map((p) => [p.id, p]));
    const checkedPois = checkedStops
      .map((s) => poiMap.get(s.poiId))
      .filter((p): p is PoiItem => Boolean(p));

    if (hasAllChecked && checkedPois.some((p) => p.vibeTags?.includes('室内不怕下雨'))) {
      nextFlags.rainyTrip = true;
    }

    if (
      checkedPois.some(
        (p) =>
          p.vibeTags?.includes('落日出片') ||
          /18:|19:|20:|夜景|亮灯|落日|傍晚/.test(p.bestTime || '')
      )
    ) {
      nextFlags.nightWalk = true;
    }
  }

  const next: PassportState = {
    stampedPoiIds: Array.from(nextIds),
    stampedAt: nextStampedAt,
    totalKm: nextTotalKm,
    recordedSignatures: Array.from(nextSigs),
    unlockedFlags: nextFlags,
  };
  savePassport(next);
  return next;
}

export function getExplorerTitle(stampedCount: number): { title: string; nextHint: string } {
  if (stampedCount >= 26) {
    return { title: '上海通', nextHint: '已登顶最高漫游头衔，继续解锁16区全图鉴吧！' };
  }
  if (stampedCount >= 11) {
    return { title: '梧桐区街溜子', nextHint: `再盖 ${26 - stampedCount} 枚晋升「上海通」` };
  }
  if (stampedCount >= 4) {
    return { title: '街角探索者', nextHint: `再盖 ${11 - stampedCount} 枚晋升「梧桐区街溜子」` };
  }
  return { title: '马路新手', nextHint: `再盖 ${4 - stampedCount} 枚晋升「街角探索者」` };
}

export interface DistrictProgressItem {
  district: string;
  total: number;
  unlocked: number;
  percent: number;
}

export function getDistrictProgress(
  allPois: PoiItem[],
  stampedIds: string[]
): DistrictProgressItem[] {
  const stampedSet = new Set(stampedIds);
  const builtIn = allPois.filter((p) => !p.isCustom);

  return SHANGHAI_16_DISTRICTS.map((district) => {
    const items = builtIn.filter((p) => p.district === district);
    const total = items.length;
    const unlocked = items.filter((p) => stampedSet.has(p.id)).length;
    return {
      district,
      total,
      unlocked,
      percent: total > 0 ? Math.round((unlocked / total) * 100) : 0,
    };
  });
}

export interface AchievementBadge {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  unlocked: boolean;
}

export function getAchievements(
  passport: PassportState,
  currentStops: RouteStop[],
  currentDistanceKm: number,
  currentCost: number,
  allPois: PoiItem[]
): AchievementBadge[] {
  const hasCurrentCross = currentStops.some((a, i) =>
    currentStops.slice(i + 1).some((b) => isCrossHuangpuRiver(a, b))
  );
  const poiMap = new Map(allPois.map((p) => [p.id, p]));
  const currentHasNight = currentStops.some((s) => {
    const p = poiMap.get(s.poiId);
    return (
      p?.vibeTags?.includes('落日出片') ||
      /18:|19:|20:|夜景|亮灯|落日|傍晚/.test(p?.bestTime || '')
    );
  });

  return [
    {
      id: 'rainy',
      name: '听雨客',
      emoji: '🌧️',
      desc: '雨天/室内避雨模式完成 1 次路线打卡',
      unlocked: passport.unlockedFlags.rainyTrip,
    },
    {
      id: 'free',
      name: '0元冠军',
      emoji: '🥇',
      desc: '完成 1 条总花费为 ¥0 的路线',
      unlocked: passport.unlockedFlags.freeTrip || (currentStops.length >= 2 && currentCost === 0 && currentStops.every((s) => s.checked)),
    },
    {
      id: 'ferry',
      name: '摆渡人',
      emoji: '⛴️',
      desc: '生成并打卡 1 条跨黄浦江（浦西+浦东）路线',
      unlocked: passport.unlockedFlags.crossRiver || (hasCurrentCross && currentStops.some((s) => s.checked)),
    },
    {
      id: 'night',
      name: '夜行者',
      emoji: '🌆',
      desc: '行程包含 18:00 以后的落日/夜景推荐点',
      unlocked: passport.unlockedFlags.nightWalk || (currentHasNight && currentStops.some((s) => s.checked)),
    },
    {
      id: 'long',
      name: '日行万里',
      emoji: '🧭',
      desc: '单条路线总里程超过 8 km',
      unlocked: passport.unlockedFlags.longWalk || (currentDistanceKm > 8 && currentStops.some((s) => s.checked)),
    },
  ];
}

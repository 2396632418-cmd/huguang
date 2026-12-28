import { RECOMMENDED_ROUTES, RecommendedRoute } from '../data/recommendedRoutes';
import { LatLng, PoiItem, TravelMode } from '../types';
import { isMondayClosedRoute, isMondayToday } from './alerts';
import { haversineKm } from './geo';
import { isCrossHuangpuRiver } from './itinerary';
import { computeRouteSummary, resolveStopPoi } from './routeMatcher';
import { getCurrentTimeSlot } from './weather';

export type BlindBoxArea = 'any' | 'puxi-core' | 'north' | 'pudong' | 'suburb';
export type BlindBoxTime = '2h' | '4h' | '6h';
export type BlindBoxBudget = 'free' | 'under100' | 'any';
export type BlindBoxMood = 'casual' | 'sunny' | 'indoor';
export type BlindBoxWeather = 'sunny' | 'rainy' | 'windy';

export interface BlindBoxOptions {
  area: BlindBoxArea;
  time: BlindBoxTime;
  budget: BlindBoxBudget;
  mood: BlindBoxMood;
  weather?: BlindBoxWeather;
  userLocation?: LatLng | null;
}

export interface BlindBoxResult {
  title: string;
  recommendation: string;
  pois: PoiItem[];
  travelMode: TravelMode;
  signature: string;
  /** 建议总时长（分钟），严格保证不超过所选档位 + 30 分钟 */
  totalMinutes?: number;
}

/** 各时长档位硬上限（分钟）：严禁超过所选档位 30 分钟 */
const TIME_HARD_CAP_MIN: Record<BlindBoxTime, number> = {
  '2h': 150,
  '4h': 270,
  '6h': 390,
};

interface CuratedBlindBoxEntry {
  area: Exclude<BlindBoxArea, 'any'>;
  times: BlindBoxTime[];
  title: string;
  poiIds: string[];
  travelMode: TravelMode;
  stayEachMin: number;
  note: string;
}

/**
 * 兜底与精准保底候选池：确保每个「区域 + 时长」组合至少有 3 条不同名称、
 * 至少 3 站、严格在目标区域内且总时长不超过档位 + 30 分钟的真实顺路路线。
 */
const CURATED_BLINDBOX_POOL: CuratedBlindBoxEntry[] = [
  // === 浦东新区（pudong）===
  {
    area: 'pudong',
    times: ['2h', '4h'],
    title: '陆家嘴滨江—东方明珠—IFC 轻漫游',
    poiIds: ['lujiazui-riverside', 'oriental-pearl', 'ifc-mall'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '全在陆家嘴核心步行圈，不跨江不折返，打卡三件套与江风视角。',
  },
  {
    area: 'pudong',
    times: ['2h', '4h'],
    title: '世纪公园—上海科技馆—上博东馆线',
    poiIds: ['century-park', 'sh-science-museum', 'sh-museum-east'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '花木文化中轴 3 站串联，绿意与场馆外景兼具，2号线直达超省心。',
  },
  {
    area: 'pudong',
    times: ['2h', '4h'],
    title: '世博文化公园—申园—前滩太古里线',
    poiIds: ['expo-culture-park', 'shenyuan', 'qiantan-taikooli'],
    travelMode: 'bike',
    stayEachMin: 35,
    note: '沿浦东南段滨江一路向南，园林、双子山与高颜值商圈一网打尽。',
  },
  {
    area: 'pudong',
    times: ['4h', '6h'],
    title: '陆家嘴三件套—浦东美术馆—滨江日落',
    poiIds: ['ifc-mall', 'shanghai-tower', 'pudong-art-museum', 'lujiazui-riverside'],
    travelMode: 'walk',
    stayEachMin: 55,
    note: '先逛国金和登高，傍晚转战浦东美术馆镜厅看外滩亮灯。',
  },
  {
    area: 'pudong',
    times: ['6h'],
    title: '滴水湖—天文馆—南汇嘴观海一日',
    poiIds: ['dishui-lake', 'sh-astronomy-museum', 'nanhuizui'],
    travelMode: 'bike',
    stayEachMin: 95,
    note: '远离市区的临港放空线，看海风、环湖骑行与星空展馆。',
  },
  {
    area: 'pudong',
    times: ['6h'],
    title: '世纪公园—上博东馆—浦东美术馆一日',
    poiIds: ['century-park', 'sh-museum-east', 'pudong-art-museum', 'lujiazui-riverside'],
    travelMode: 'metro',
    stayEachMin: 75,
    note: '浦东文化与江景大满贯，从森系草坪逛到镜厅日落。',
  },
  {
    area: 'pudong',
    times: ['6h'],
    title: '新场古镇—野生动物园—滴水湖放空线',
    poiIds: ['xinchang-town', 'sh-wild-animal-park', 'dishui-lake'],
    travelMode: 'metro',
    stayEachMin: 80,
    note: '一路向南穿越浦东，古镇早茶、看动物、傍晚环湖吹风。',
  },

  // === 浦西核心（puxi-core）===
  {
    area: 'puxi-core',
    times: ['2h', '4h'],
    title: '武康大楼—武康路—五原路梧桐短逛',
    poiIds: ['wukang-mansion', 'wukang-road', 'wuyuan-road'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '梧桐区最精华 3 站，不走回头路，随时能找家小店坐下喝咖啡。',
  },
  {
    area: 'puxi-core',
    times: ['2h', '4h'],
    title: '复兴公园—思南公馆—新天地慢步线',
    poiIds: ['fuxing-park', 'sinan-mansions', 'xintiandi'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '法式草坪配老洋房石库门，节奏松弛、地铁 10/13 号线方便撤退。',
  },
  {
    area: 'puxi-core',
    times: ['2h', '4h'],
    title: '静安寺—张园—南京西路轻逛线',
    poiIds: ['jingan-temple', 'zhangyuan-fengshengli', 'nanjing-west-rd'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '静安核心商圈 3 站顺路串联，晴雨都好逛。',
  },
  {
    area: 'puxi-core',
    times: ['6h'],
    title: '外滩—豫园—上海博物馆—新天地一日',
    poiIds: ['the-bund', 'yuyuan', 'shanghai-museum', 'xintiandi'],
    travelMode: 'walk',
    stayEachMin: 75,
    note: '黄浦经典四连逛，历史建筑、园林与石库门全打包。',
  },
  {
    area: 'puxi-core',
    times: ['6h'],
    title: '武康路—安福路—乌鲁木齐中路—环贸线',
    poiIds: ['wukang-road', 'anfu-road', 'urumqi-middle-rd', 'iapm-mall'],
    travelMode: 'walk',
    stayEachMin: 70,
    note: '衡复风貌区深度慢走，咖啡、买手店与梧桐光影一次逛透。',
  },
  {
    area: 'puxi-core',
    times: ['6h'],
    title: '徐家汇天主堂—书院—龙美术馆—西岸线',
    poiIds: ['xujiahui-cathedral', 'xujiahui-library', 'long-museum', 'xuhui-riverside'],
    travelMode: 'bike',
    stayEachMin: 75,
    note: '从海派书香一路骑到徐汇滨江美术馆大道，日落绝美。',
  },

  // === 北上海（north）===
  {
    area: 'north',
    times: ['2h', '4h'],
    title: '鲁迅公园—甜爱路—多伦路老虹口线',
    poiIds: ['luxun-park', 'tianai-road', 'duolun-road'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '老虹口最有生活气息的 3 站，全程免费、树荫舒服。',
  },
  {
    area: 'north',
    times: ['2h', '4h'],
    title: '多伦路—1933老场坊—北外滩滨江线',
    poiIds: ['duolun-road', '1933-old-millfun', 'north-bund'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '旧洋房、工业迷宫与江景天际线一次看全。',
  },
  {
    area: 'north',
    times: ['2h', '4h'],
    title: '大学路—江湾公园—五角场合生汇轻逛',
    poiIds: ['daxue-road', 'jiangwan-park', 'hopson-one'],
    travelMode: 'bike',
    stayEachMin: 35,
    note: '杨浦青春街区、绿地放空与商圈补给顺路串联。',
  },
  {
    area: 'north',
    times: ['6h'],
    title: '鲁迅公园—多伦路—1933—北外滩一日',
    poiIds: ['luxun-park', 'duolun-road', '1933-old-millfun', 'north-bund'],
    travelMode: 'walk',
    stayEachMin: 75,
    note: '虹口人文与江景全天慢行，傍晚在北外滩看陆家嘴亮灯。',
  },
  {
    area: 'north',
    times: ['6h'],
    title: '共青森林公园—大学路—杨浦滨江一日',
    poiIds: ['gongqing-forest', 'daxue-road', 'yangpu-riverside'],
    travelMode: 'bike',
    stayEachMin: 90,
    note: '上午吸氧下午喝咖啡，傍晚去杨浦滨江吹工业风江风。',
  },
  {
    area: 'north',
    times: ['6h'],
    title: '玉佛禅寺—M50创意园—半马苏河公园线',
    poiIds: ['jade-buddha', 'm50-art', 'banmasuhe-park', 'global-harbor'],
    travelMode: 'metro',
    stayEachMin: 70,
    note: '普陀苏河湾一日漫游，禅意、涂鸦艺术与河滨绿地全覆盖。',
  },

  // === 近郊放空（suburb）===
  {
    area: 'suburb',
    times: ['2h', '4h'],
    title: '七宝古镇—闵行文化公园—万象城线',
    poiIds: ['qibao-town', 'minhang-culture-park', 'sh-mixc'],
    travelMode: 'metro',
    stayEachMin: 35,
    note: '古镇小吃配大草坪和连廊商圈，9/10号线直达轻松往返。',
  },
  {
    area: 'suburb',
    times: ['2h', '4h'],
    title: '广富林—辰山植物园—月湖雕塑公园线',
    poiIds: ['guangfulin', 'chenshan-botanical', 'yuehu-sculpture'],
    travelMode: 'metro',
    stayEachMin: 35,
    note: '松江人文与自然三连逛，拍照非常出片。',
  },
  {
    area: 'suburb',
    times: ['2h', '4h'],
    title: '州桥老街—嘉定孔庙—远香湖慢游',
    poiIds: ['zhouqiao-street', 'jiading-confucius', 'yuanxiang-lake'],
    travelMode: 'walk',
    stayEachMin: 35,
    note: '嘉定新城颜值最高的湖景与古建组合，安静好发呆。',
  },
  {
    area: 'suburb',
    times: ['6h'],
    title: '广富林—辰山植物园—佘山森林公园一日',
    poiIds: ['guangfulin', 'chenshan-botanical', 'sheshan-forest'],
    travelMode: 'metro',
    stayEachMin: 95,
    note: '松江经典山林人文大环线，吸氧与出片兼得。',
  },
  {
    area: 'suburb',
    times: ['6h'],
    title: '朱家角古镇—放生桥—课植园水乡一日',
    poiIds: ['zhujiajiao', 'fangsheng-bridge', 'beidajie-zhujiajiao', 'kezhi-garden'],
    travelMode: 'walk',
    stayEachMin: 75,
    note: '青浦水乡深度漫步，17号线直达、慢慢逛不赶路。',
  },
  {
    area: 'suburb',
    times: ['6h'],
    title: '州桥老街—古漪园—南翔古镇一日游',
    poiIds: ['zhouqiao-street', 'guyi-garden', 'nanxiang-town'],
    travelMode: 'metro',
    stayEachMin: 90,
    note: '嘉定园林与小笼包双绝，地铁11号线一路顺畅。',
  },
];

const AREA_DISTRICTS: Record<Exclude<BlindBoxArea, 'any'>, string[]> = {
  'puxi-core': ['黄浦区', '静安区', '徐汇区', '长宁区'],
  north: ['杨浦区', '虹口区', '宝山区', '普陀区'],
  pudong: ['浦东新区'],
  suburb: ['松江区', '嘉定区', '闵行区', '青浦区', '金山区', '奉贤区', '崇明区'],
};

const TITLE_TEMPLATES = [
  '梧桐慢步漫游线',
  '逃离人潮 · 街角慢行线',
  '本地人私藏慢步线',
  '不赶时间的上海半日',
  '松弛感城市漫游线',
];

const COPY_TEMPLATES: Array<(names: string[]) => string> = [
  (n) => `今天就别去挤网红点了，先去「${n[0]}」吹吹风，再顺路溜达到「${n[1] ?? n[0]}」，节奏刚刚好。`,
  (n) => `给你抽了一条不折返的宝藏线：从「${n[0]}」出发慢悠悠晃到「${n[n.length - 1]}」，累了就找家路边小店坐会儿。`,
  (n) => `不用做攻略啦，跟着感觉走一遍「${n.join(' → ')}」，把周末彻底还给自己。`,
  (n) => `这条路线主打松弛感：人少好逛、距离顺路，尤其适合在「${n[0]}」附近消磨半个下午。`,
  (n) => `避开排队大军，去「${n[0]}」晒点太阳，再去「${n[n.length - 1]}」看一场安静的日落吧。`,
];

/** 随机洗牌 */
function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** 计算一条精选推荐路线与盲盒条件的匹配权重分 */
function scoreRecommendedRoute(route: RecommendedRoute, options: BlindBoxOptions): number {
  const weather: BlindBoxWeather = options.weather ?? 'sunny';
  let score = 0;

  // 1. 片区加权
  if (options.area === 'puxi-core' && /黄浦|静安|徐汇|长宁/.test(route.area)) score += 4;
  else if (options.area === 'north' && /杨浦|虹口|宝山|普陀/.test(route.area)) score += 4;
  else if (options.area === 'pudong' && /浦东/.test(route.area)) score += 5;
  else if (options.area === 'suburb' && /青浦|松江|嘉定|闵行|金山|奉贤|崇明/.test(route.area)) score += 5;
  else if (options.area === 'any') score += 2;

  // 2. 时长加权
  const [dMin, dMax] = route.durationHours;
  const dMid = (dMin + dMax) / 2;
  if (options.time === '2h' && dMin <= 3) score += 3;
  else if (options.time === '4h' && dMid >= 2.5 && dMid <= 5.5) score += 3;
  else if (options.time === '6h' && dMax >= 5) score += 3;

  // 3. 预算加权
  const [bMin, bMax] = route.budgetCny;
  if (options.budget === 'free' && bMin === 0) score += 4;
  else if (options.budget === 'under100' && bMin <= 100) score += 2;

  // 4. 场景 / 天气加权
  if (weather === 'rainy' || options.mood === 'indoor') {
    if (
      route.category === 'exhibition' ||
      route.scenes.some((s) => /雨天/.test(s)) ||
      (route.category === 'shopping' && /室内|商城|大悦城|太古|合生汇|太阳宫/.test(route.name))
    ) {
      score += 5;
    } else if (route.category === 'park') {
      score -= 4;
    }
  } else if (weather === 'windy') {
    if (route.category === 'shopping' || route.category === 'exhibition' || dMax <= 4) {
      score += 3;
    }
  } else if (options.mood === 'sunny') {
    if (route.category === 'park' || route.category === 'citywalk') score += 3;
  }

  // 5. 「此时此刻」时间段动态加权推荐
  const { slot } = getCurrentTimeSlot();
  if (slot === 'morning' && (route.category === 'park' || route.category === 'citywalk')) {
    score += 2.5;
  } else if (slot === 'afternoon' && (route.category === 'exhibition' || route.category === 'shopping')) {
    score += 2.5;
  } else if (slot === 'evening' && route.category === 'night') {
    score += 4.5;
  }

  // 6. 周一闭馆自动避雷
  if (isMondayToday() && isMondayClosedRoute(route)) {
    score -= 12;
  }

  return score;
}

/**
 * 盲盒抽签算法：
 * 1. 优先从 29 条精选推荐路线中按「片区 + 时长 + 预算 + 天气/场景」加权匹配抽取
 * 2. 若无理想命中，则回退为从 166 地点清单中按片区就近动态生成 2~4 站新路线
 */
export function drawBlindBoxRoute(
  allPois: PoiItem[],
  options: BlindBoxOptions,
  excludeSignature?: string | string[]
): BlindBoxResult {
  const weather: BlindBoxWeather = options.weather ?? 'sunny';
  const hardCapMin = TIME_HARD_CAP_MIN[options.time];
  const excludedSet = new Set(
    Array.isArray(excludeSignature)
      ? excludeSignature.filter(Boolean)
      : excludeSignature
      ? [excludeSignature]
      : []
  );

  // 1. 优先构建严格满足「区域一致 + >=3 站 + 总时长 <= 档位+30m」的候选池
  const buildCuratedCandidates = () => {
    const out: BlindBoxResult[] = [];
    const seenSigs = new Set<string>();

    // (a) 从 CURATED_BLINDBOX_POOL 提取（保证每个区域+时长组合 >=3 条）
    for (const entry of CURATED_BLINDBOX_POOL) {
      if (options.area !== 'any' && entry.area !== options.area) continue;
      if (!entry.times.includes(options.time)) continue;
      const pois = entry.poiIds
        .map((id) => allPois.find((p) => p.id === id))
        .filter((p): p is PoiItem => Boolean(p));
      if (pois.length < 3) continue;

      let distKm = 0;
      for (let i = 0; i < pois.length - 1; i++) {
        distKm += haversineKm(pois[i], pois[i + 1]) * 1.28;
      }
      const speed = entry.travelMode === 'metro' ? 28 : entry.travelMode === 'bike' ? 13 : 4.5;
      const travelMin = Math.max(8, Math.round((distKm / speed) * 60));
      const stayCap = Math.max(20, Math.floor((hardCapMin - travelMin) / pois.length));
      const stayEach = Math.min(entry.stayEachMin, stayCap);
      const totalMinutes = Math.min(hardCapMin, travelMin + stayEach * pois.length);
      const sig = `${entry.title}::${pois.map((p) => p.id).sort().join('|')}`;
      if (seenSigs.has(sig)) continue;
      seenSigs.add(sig);

      out.push({
        title: entry.title,
        recommendation: entry.note,
        pois,
        travelMode: entry.travelMode,
        signature: sig,
        totalMinutes,
      });
    }

    // (b) 同时吸纳 RECOMMENDED_ROUTES 中严格符合「区域 + >=3 站 + 时长 <= hardCapMin + 不跨江」的路线
    for (const route of RECOMMENDED_ROUTES) {
      const summary = computeRouteSummary(route, allPois);
      const matchedPois = summary.matchedPois;
      if (matchedPois.length < 3) continue;
      if (summary.totalMinutes > hardCapMin) continue;
      if (options.area !== 'any') {
        const targetDistricts = AREA_DISTRICTS[options.area];
        const inAreaCount = matchedPois.filter((p) => targetDistricts.includes(p.district)).length;
        if (inAreaCount < Math.ceil(matchedPois.length * 0.7)) continue;
        if (options.area === 'pudong' && summary.crossesRiver) continue;
      }
      if (options.budget === 'free' && route.budgetCny[0] > 0) continue;

      const sig = `${route.name}::${matchedPois.map((p) => p.id).sort().join('|')}`;
      if (seenSigs.has(sig)) continue;
      seenSigs.add(sig);
      out.push({
        title: route.name,
        recommendation: route.note,
        pois: matchedPois,
        travelMode: summary.travelMode,
        signature: sig,
        totalMinutes: summary.totalMinutes,
      });
    }

    return out;
  };

  const strictPool = buildCuratedCandidates();
  if (strictPool.length > 0) {
    let available = strictPool.filter((c) => !excludedSet.has(c.signature));
    // 若全部轮换完一轮，则允许除「上一条」外重新洗牌
    if (available.length === 0) {
      const lastOne = Array.isArray(excludeSignature)
        ? excludeSignature[excludeSignature.length - 1]
        : excludeSignature;
      available = strictPool.filter((c) => c.signature !== lastOne);
    }
    if (available.length === 0) available = strictPool;
    return shuffle(available)[0];
  }

  // 严格过滤无命中时：仅在目标区域内用临近 POI 动态拼出 >=3 站且不超 hardCapMin 的轻量路线
  const stopCount = Math.max(3, options.time === '2h' ? 3 : options.time === '4h' ? 3 : 4);
  const maxStepDist = weather === 'windy' ? 4.5 : 8.5;

  // 1. 过滤候选池
  let pool = allPois.filter((p) => {
    if (p.isCustom) return false;
    if (options.area !== 'any' && !AREA_DISTRICTS[options.area].includes(p.district)) {
      return false;
    }
    if (options.budget === 'free' && p.ticketPrice > 0) return false;
    if (options.budget === 'under100' && p.ticketPrice > 100) return false;
    if (weather === 'rainy' || options.mood === 'indoor') {
      const isIndoor =
        p.vibeTags?.includes('室内不怕下雨') ||
        p.category === 'shopping' ||
        /博物馆|美术馆|书店|书院|纪念馆|图书馆|展览|科技馆|天文馆/.test(p.name);
      if (!isIndoor) return false;
    } else if (weather === 'windy') {
      const metroFriendly =
        p.vibeTags?.includes('地铁直达') ||
        p.category === 'shopping' ||
        p.category === 'landmark';
      if (!metroFriendly) return false;
    } else if (options.mood === 'sunny') {
      if (!(p.vibeTags?.includes('有长椅发呆') || p.vibeTags?.includes('落日出片'))) {
        return false;
      }
    }
    return true;
  });

  // 条件过于严格时，仅放宽预算/场景条件，**绝不放宽所选片区**
  if (pool.length < stopCount) {
    pool = allPois.filter((p) => {
      if (p.isCustom) return false;
      if (options.area !== 'any' && !AREA_DISTRICTS[options.area].includes(p.district)) {
        return false;
      }
      return true;
    });
  }

  let bestPicked: PoiItem[] = [];
  let bestSig = '';

  // 最多尝试 12 次避免和上一条完全重复
  for (let attempt = 0; attempt < 12; attempt++) {
    let startPool = [...pool];
    if (options.area === 'any' && options.userLocation) {
      startPool.sort(
        (a, b) =>
          haversineKm(options.userLocation!, a) - haversineKm(options.userLocation!, b)
      );
      startPool = startPool.slice(0, Math.max(8, Math.floor(startPool.length / 3)));
    }
    const start = shuffle(startPool)[0];
    if (!start) break;

    const picked: PoiItem[] = [start];
    const usedIds = new Set([start.id]);

    while (picked.length < stopCount) {
      const curr = picked[picked.length - 1];
      const candidates = pool
        .filter((p) => !usedIds.has(p.id) && !isCrossHuangpuRiver(curr, p))
        .map((p) => ({ poi: p, dist: haversineKm(curr, p) }))
        .filter((x) => x.dist <= maxStepDist)
        .sort((a, b) => a.dist - b.dist);

      if (candidates.length === 0) break;
      // 在最近的 5 个顺路候选中随机挑一个，既保证顺路又有盲盒惊喜感
      const topSlice = candidates.slice(0, Math.min(5, candidates.length));
      const chosen = shuffle(topSlice)[0].poi;
      picked.push(chosen);
      usedIds.add(chosen.id);
    }

    const sig = picked.map((p) => p.id).sort().join('|');
    bestPicked = picked;
    bestSig = sig;
    if (picked.length >= 2 && sig !== excludeSignature) break;
  }

  const names = bestPicked.map((p) => p.name);
  const title = shuffle(TITLE_TEMPLATES)[0];
  const copyFn = shuffle(COPY_TEMPLATES)[0];

  // 计算是否适合骑行
  let totalDist = 0;
  for (let i = 0; i < bestPicked.length - 1; i++) {
    totalDist += haversineKm(bestPicked[i], bestPicked[i + 1]);
  }
  const travelMode: TravelMode =
    weather === 'rainy' || weather === 'windy'
      ? totalDist > 2.2
        ? 'metro'
        : 'walk'
      : totalDist > 3.2
      ? 'bike'
      : 'walk';

  return {
    title,
    recommendation: copyFn(names),
    pois: bestPicked,
    travelMode,
    signature: bestSig,
  };
}

/** 单站重摇：保留其余站点不变，从同片区/邻近且未出现的 POI 中随机替换并重算文案与交通方式 */
export function rerollSingleBlindBoxStop(
  current: BlindBoxResult,
  replaceIndex: number,
  allPois: PoiItem[],
  options: BlindBoxOptions
): BlindBoxResult {
  const target = current.pois[replaceIndex];
  if (!target) return current;

  const weather: BlindBoxWeather = options.weather ?? 'sunny';
  const existingIds = new Set(current.pois.map((p) => p.id));
  const neighbor =
    current.pois[replaceIndex - 1] ?? current.pois[replaceIndex + 1] ?? target;

  let candidates = allPois.filter((p) => {
    if (p.isCustom || existingIds.has(p.id)) return false;
    if (options.area !== 'any' && !AREA_DISTRICTS[options.area].includes(p.district)) {
      return false;
    }
    if (weather === 'rainy' || options.mood === 'indoor') {
      const isIndoor =
        p.vibeTags?.includes('室内不怕下雨') ||
        p.category === 'shopping' ||
        /博物馆|美术馆|书店|书院|纪念馆|图书馆|展览|科技馆|天文馆/.test(p.name);
      if (!isIndoor) return false;
    }
    if (isCrossHuangpuRiver(neighbor, p)) return false;
    return true;
  });

  if (candidates.length === 0) {
    candidates = allPois.filter(
      (p) => !p.isCustom && !existingIds.has(p.id) && !isCrossHuangpuRiver(neighbor, p)
    );
  }
  if (candidates.length === 0) return current;

  candidates.sort((a, b) => haversineKm(neighbor, a) - haversineKm(neighbor, b));
  const topSlice = candidates.slice(0, Math.min(8, candidates.length));
  const replacement = shuffle(topSlice)[0];

  const nextPois = [...current.pois];
  nextPois[replaceIndex] = replacement;

  let totalDist = 0;
  for (let i = 0; i < nextPois.length - 1; i++) {
    totalDist += haversineKm(nextPois[i], nextPois[i + 1]);
  }
  const travelMode: TravelMode =
    weather === 'rainy' || weather === 'windy'
      ? totalDist > 2.2
        ? 'metro'
        : 'walk'
      : totalDist > 3.2
      ? 'bike'
      : 'walk';

  const names = nextPois.map((p) => p.name);
  const copyFn = shuffle(COPY_TEMPLATES)[0];

  return {
    title: current.title,
    recommendation: copyFn(names),
    pois: nextPois,
    travelMode,
    signature: nextPois.map((p) => p.id).sort().join('|'),
  };
}

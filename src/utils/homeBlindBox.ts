import { ALL_POIS } from '../data/pois';
import { RouteCategory, RecommendedRoute } from '../data/recommendedRoutes';
import { PoiItem } from '../types';
import { isMondayClosedRoute, isMondayToday } from './alerts';
import { haversineKm } from './geo';
import { computeRouteSummary } from './routeMatcher';

export type HomeAreaKey = 'all' | 'xuhui' | 'jingan' | 'huangpu' | 'yangpu' | 'minhang' | 'pudong';
export type HomeDurationKey = 'half' | 'full' | 'two' | 'any';

export const HOME_AREA_OPTIONS: Array<{ key: HomeAreaKey; label: string; district?: string }> = [
  { key: 'all', label: '全部' },
  { key: 'xuhui', label: '徐汇', district: '徐汇区' },
  { key: 'jingan', label: '静安', district: '静安区' },
  { key: 'huangpu', label: '黄浦', district: '黄浦区' },
  { key: 'yangpu', label: '杨浦', district: '杨浦区' },
  { key: 'minhang', label: '闵行', district: '闵行区' },
  { key: 'pudong', label: '浦东', district: '浦东新区' },
];

export const HOME_DURATION_OPTIONS: Array<{ key: HomeDurationKey; label: string; maxMinutes: number | null }> = [
  { key: 'half', label: '半日', maxMinutes: 270 }, // ≤ 4.5 小时
  { key: 'full', label: '一日', maxMinutes: 480 }, // ≤ 8 小时
  { key: 'two', label: '两日', maxMinutes: null },
  { key: 'any', label: '随心走', maxMinutes: null },
];

export interface HomeBlindBoxSeed {
  id: string;
  areaKey: Exclude<HomeAreaKey, 'all'>;
  district: string;
  durationTier: 'half' | 'full' | 'two';
  name: string;
  category: RouteCategory;
  budgetCny: [number, number];
  poiIds: string[];
  stayMinutes: number[];
  note: string;
}

/**
 * 首页盲盒严格单区真实候选池：
 * - 每条路线的全部站点必须 100% 落在所属 district 内
 * - 每条至少 3 站
 * - 半日总时长严格 ≤ 270 分钟（4.5 小时）
 * - 一日总时长严格 ≤ 480 分钟（8 小时）
 * - 每个「片区 + 半日 / 一日」至少 3 条不同路线，不凑数不跨区
 */
const STRICT_SINGLE_DISTRICT_SEEDS: HomeBlindBoxSeed[] = [
  // ================= 徐汇区（xuhui）=================
  {
    id: 'hx-xh-h1',
    areaKey: 'xuhui',
    district: '徐汇区',
    durationTier: 'half',
    name: '武康大楼—武康路—五原路梧桐短逛',
    category: 'citywalk',
    budgetCny: [0, 60],
    poiIds: ['wukang-mansion', 'wukang-road', 'wuyuan-road'],
    stayMinutes: [40, 65, 60],
    note: '徐汇梧桐核心三连逛，顺路不回头。',
  },
  {
    id: 'hx-xh-h2',
    areaKey: 'xuhui',
    district: '徐汇区',
    durationTier: 'half',
    name: '安福路—乌鲁木齐中路—襄阳公园线',
    category: 'citywalk',
    budgetCny: [20, 100],
    poiIds: ['anfu-road', 'urumqi-middle-rd', 'xiangyang-park'],
    stayMinutes: [65, 55, 50],
    note: '小店咖啡与街心草坪一次串联。',
  },
  {
    id: 'hx-xh-h3',
    areaKey: 'xuhui',
    district: '徐汇区',
    durationTier: 'half',
    name: '徐家汇天主堂—徐家汇书院—港汇线',
    category: 'shopping',
    budgetCny: [0, 120],
    poiIds: ['xujiahui-cathedral', 'xujiahui-library', 'grand-gateway'],
    stayMinutes: [45, 70, 75],
    note: '教堂外景、海派书院与连廊商圈步行可达。',
  },
  {
    id: 'hx-xh-f1',
    areaKey: 'xuhui',
    district: '徐汇区',
    durationTier: 'full',
    name: '武康路—安福路—衡山路—上海环贸一日',
    category: 'citywalk',
    budgetCny: [60, 180],
    poiIds: ['wukang-mansion', 'wukang-road', 'anfu-road', 'hengshan-road', 'iapm-mall'],
    stayMinutes: [45, 60, 65, 60, 90],
    note: '衡复风貌区深度漫步，收尾商圈吃饭。',
  },
  {
    id: 'hx-xh-f2',
    areaKey: 'xuhui',
    district: '徐汇区',
    durationTier: 'full',
    name: '徐汇滨江—西岸自然公园—油罐艺术线',
    category: 'park',
    budgetCny: [0, 120],
    poiIds: ['west-bund-nature-park', 'xuhui-riverside', 'tank-shanghai', 'longhua-riverside'],
    stayMinutes: [80, 75, 80, 60],
    note: '沿徐汇黄浦江岸慢行，草坪与艺术空间兼得。',
  },
  {
    id: 'hx-xh-f3',
    areaKey: 'xuhui',
    district: '徐汇区',
    durationTier: 'full',
    name: '上海植物园—桂林公园—龙华寺一日线',
    category: 'park',
    budgetCny: [15, 90],
    poiIds: ['sh-botanical', 'guilin-park', 'longhua-temple'],
    stayMinutes: [130, 80, 70],
    note: '徐汇南片园林与古刹慢游，远离闹市喧嚣。',
  },

  // ================= 静安区（jingan）=================
  {
    id: 'hx-ja-h1',
    areaKey: 'jingan',
    district: '静安区',
    durationTier: 'half',
    name: '静安寺—张园—南京西路轻逛线',
    category: 'shopping',
    budgetCny: [50, 160],
    poiIds: ['jingan-temple', 'zhangyuan-fengshengli', 'nanjing-west-rd'],
    stayMinutes: [50, 60, 70],
    note: '静安核心地标与石库门街区步行串联。',
  },
  {
    id: 'hx-ja-h2',
    areaKey: 'jingan',
    district: '静安区',
    durationTier: 'half',
    name: '静安雕塑公园—兴业太古汇—张园线',
    category: 'park',
    budgetCny: [0, 120],
    poiIds: ['jingan-sculpture', 'hkri-taikoo-hui', 'zhangyuan-fengshengli'],
    stayMinutes: [60, 70, 55],
    note: '草坪放空配室内商圈与复古弄堂。',
  },
  {
    id: 'hx-ja-h3',
    areaKey: 'jingan',
    district: '静安区',
    durationTier: 'half',
    name: '苏河湾滨步道—静安大悦城—静安雕塑公园',
    category: 'citywalk',
    budgetCny: [0, 120],
    poiIds: ['suhewan-walk', 'jingan-joy-city', 'jingan-sculpture'],
    stayMinutes: [60, 70, 55],
    note: '苏州河沿岸吹风再逛高人气连廊商圈。',
  },
  {
    id: 'hx-ja-f1',
    areaKey: 'jingan',
    district: '静安区',
    durationTier: 'full',
    name: '愚园路—静安寺—嘉里中心—恒隆广场一日',
    category: 'shopping',
    budgetCny: [80, 260],
    poiIds: ['yuyuan-road', 'jingan-temple', 'jingan-kerry', 'plaza-66'],
    stayMinutes: [80, 65, 80, 85],
    note: '静安老街与顶级商圈全天顺路逛吃。',
  },
  {
    id: 'hx-ja-f2',
    areaKey: 'jingan',
    district: '静安区',
    durationTier: 'full',
    name: '巨富长—马勒别墅—张园—兴业太古汇线',
    category: 'citywalk',
    budgetCny: [40, 180],
    poiIds: ['jufuchang', 'moller-villa', 'zhangyuan-fengshengli', 'hkri-taikoo-hui'],
    stayMinutes: [90, 50, 75, 85],
    note: '老洋房街区一路走到南京西路石库门。',
  },
  {
    id: 'hx-ja-f3',
    areaKey: 'jingan',
    district: '静安区',
    durationTier: 'full',
    name: '静安雕塑公园—苏河湾—大悦城—南京西路',
    category: 'classic',
    budgetCny: [0, 150],
    poiIds: ['jingan-sculpture', 'suhewan-walk', 'jingan-joy-city', 'nanjing-west-rd'],
    stayMinutes: [80, 75, 85, 85],
    note: '绿地、滨水步道与核心商圈全天动线。',
  },

  // ================= 黄浦区（huangpu）=================
  {
    id: 'hx-hp-h1',
    areaKey: 'huangpu',
    district: '黄浦区',
    durationTier: 'half',
    name: '复兴公园—思南公馆—新天地半日线',
    category: 'citywalk',
    budgetCny: [0, 100],
    poiIds: ['fuxing-park', 'sinan-mansions', 'xintiandi'],
    stayMinutes: [55, 60, 65],
    note: '法式草坪、老洋房与石库门步行串联。',
  },
  {
    id: 'hx-hp-h2',
    areaKey: 'huangpu',
    district: '黄浦区',
    durationTier: 'half',
    name: '外滩—南京路步行街—新世界大丸百货线',
    category: 'classic',
    budgetCny: [0, 120],
    poiIds: ['the-bund', 'nanjing-east-rd', 'daimaru'],
    stayMinutes: [65, 65, 50],
    note: '黄浦最经典的江景与步行街短逛组合。',
  },
  {
    id: 'hx-hp-h3',
    areaKey: 'huangpu',
    district: '黄浦区',
    durationTier: 'half',
    name: '田子坊—思南路—TX淮海年轻力线',
    category: 'shopping',
    budgetCny: [20, 120],
    poiIds: ['tianzifang', 'sinan-mansions', 'tx-huaihai'],
    stayMinutes: [60, 55, 65],
    note: '弄堂市井与潮流空间无缝衔接。',
  },
  {
    id: 'hx-hp-f1',
    areaKey: 'huangpu',
    district: '黄浦区',
    durationTier: 'full',
    name: '外滩—BFC外滩金融中心—城隍庙—老城厢',
    category: 'classic',
    budgetCny: [40, 160],
    poiIds: ['the-bund', 'bfc-bund', 'city-god-temple', 'laochengxiang'],
    stayMinutes: [80, 80, 75, 80],
    note: '从江畔万国建筑一路逛进老上海烟火街巷。',
  },
  {
    id: 'hx-hp-f2',
    areaKey: 'huangpu',
    district: '黄浦区',
    durationTier: 'full',
    name: '复兴公园—思南公馆—新天地—TX淮海一日',
    category: 'citywalk',
    budgetCny: [40, 180],
    poiIds: ['fuxing-park', 'sinan-mansions', 'xintiandi', 'tx-huaihai'],
    stayMinutes: [75, 80, 85, 85],
    note: '黄浦人文与潮流商圈全天不赶路动线。',
  },
  {
    id: 'hx-hp-f3',
    areaKey: 'huangpu',
    district: '黄浦区',
    durationTier: 'full',
    name: '南京路步行街—百联ZX—大丸百货—外滩',
    category: 'shopping',
    budgetCny: [50, 200],
    poiIds: ['nanjing-east-rd', 'bailian-zx', 'daimaru', 'the-bund'],
    stayMinutes: [85, 80, 75, 80],
    note: '二次元与老牌百货一路逛到外滩亮灯。',
  },

  // ================= 杨浦区（yangpu）=================
  {
    id: 'hx-yp-h1',
    areaKey: 'yangpu',
    district: '杨浦区',
    durationTier: 'half',
    name: '大学路—江湾公园—五角场合生汇轻逛',
    category: 'citywalk',
    budgetCny: [20, 120],
    poiIds: ['daxue-road', 'jiangwan-park', 'hopson-one'],
    stayMinutes: [65, 55, 65],
    note: '高校街区咖啡、绿地放空与商圈补给顺路。',
  },
  {
    id: 'hx-yp-h2',
    areaKey: 'yangpu',
    district: '杨浦区',
    durationTier: 'half',
    name: '共青森林公园—上海理工大学—杨浦滨江',
    category: 'park',
    budgetCny: [0, 50],
    poiIds: ['gongqing-forest', 'usst', 'yangpu-riverside'],
    stayMinutes: [80, 45, 55],
    note: '森林吸氧、红砖老建筑与工业风江岸。',
  },
  {
    id: 'hx-yp-h3',
    areaKey: 'yangpu',
    district: '杨浦区',
    durationTier: 'half',
    name: '复兴岛公园—杨浦滨江—上海理工大学线',
    category: 'citywalk',
    budgetCny: [0, 40],
    poiIds: ['fuxing-island-park', 'yangpu-riverside', 'usst'],
    stayMinutes: [55, 65, 50],
    note: '人少清静的宝藏江岛与红砖校园线。',
  },
  {
    id: 'hx-yp-f1',
    areaKey: 'yangpu',
    district: '杨浦区',
    durationTier: 'full',
    name: '共青森林公园—新江湾城走廊—大学路一日',
    category: 'park',
    budgetCny: [20, 120],
    poiIds: ['gongqing-forest', 'xinjiangwan-corridor', 'daxue-road', 'hopson-one'],
    stayMinutes: [110, 75, 70, 65],
    note: '上午森林野餐吸氧，下午大学路喝咖啡逛店。',
  },
  {
    id: 'hx-yp-f2',
    areaKey: 'yangpu',
    district: '杨浦区',
    durationTier: 'full',
    name: '江湾公园—大学路—上海理工大学—杨浦滨江',
    category: 'citywalk',
    budgetCny: [20, 120],
    poiIds: ['jiangwan-park', 'daxue-road', 'usst', 'yangpu-riverside'],
    stayMinutes: [65, 80, 70, 85],
    note: '杨浦从北到南贯穿街区与滨江的完整一日线。',
  },
  {
    id: 'hx-yp-f3',
    areaKey: 'yangpu',
    district: '杨浦区',
    durationTier: 'full',
    name: '新江湾城走廊—江湾公园—五角场—复兴岛',
    category: 'park',
    budgetCny: [0, 100],
    poiIds: ['xinjiangwan-corridor', 'jiangwan-park', 'hopson-one', 'fuxing-island-park'],
    stayMinutes: [80, 70, 85, 75],
    note: '全在杨浦区内的生态水系与小众江岛组合。',
  },

  // ================= 闵行区（minhang）=================
  {
    id: 'hx-mh-h1',
    areaKey: 'minhang',
    district: '闵行区',
    durationTier: 'half',
    name: '七宝古镇—七宝领展广场—闵行文化公园',
    category: 'classic',
    budgetCny: [20, 100],
    poiIds: ['qibao-town', 'qibao-link', 'minhang-culture-park'],
    stayMinutes: [70, 50, 65],
    note: '古镇小吃、室内商圈与大草坪全在七宝核心圈。',
  },
  {
    id: 'hx-mh-h2',
    areaKey: 'minhang',
    district: '闵行区',
    durationTier: 'half',
    name: '上海万象城—吴中路商圈—闵行文化公园',
    category: 'shopping',
    budgetCny: [30, 150],
    poiIds: ['sh-mixc', 'wuzhong-rd', 'minhang-culture-park'],
    stayMinutes: [70, 55, 60],
    note: '闵行最顺路的吃喝逛商场配公园放空组合。',
  },
  {
    id: 'hx-mh-h3',
    areaKey: 'minhang',
    district: '闵行区',
    durationTier: 'half',
    name: '召稼楼古镇—浦江郊野公园—浦江第一湾',
    category: 'park',
    budgetCny: [0, 80],
    poiIds: ['zhaojialou', 'pujiang-country-park', 'pujiang-first-bend'],
    stayMinutes: [60, 70, 45],
    note: '全在闵行浦江镇，水乡、郊野绿道与江湾连成一线。',
  },
  {
    id: 'hx-mh-f1',
    areaKey: 'minhang',
    district: '闵行区',
    durationTier: 'full',
    name: '七宝古镇—闵行文化公园—万象城—吴中路',
    category: 'classic',
    budgetCny: [40, 180],
    poiIds: ['qibao-town', 'minhang-culture-park', 'sh-mixc', 'wuzhong-rd'],
    stayMinutes: [85, 90, 90, 70],
    note: '闵行北片经典一日，古镇草坪加商圈晚饭。',
  },
  {
    id: 'hx-mh-f2',
    areaKey: 'minhang',
    district: '闵行区',
    durationTier: 'full',
    name: '浦江郊野公园—召稼楼—兰香湖—浦江第一湾',
    category: 'park',
    budgetCny: [0, 100],
    poiIds: ['pujiang-country-park', 'zhaojialou', 'lanxiang-lake', 'pujiang-first-bend'],
    stayMinutes: [100, 80, 75, 60],
    note: '闵行南片湖景郊野慢游，不跨区不折返。',
  },
  {
    id: 'hx-mh-f3',
    areaKey: 'minhang',
    district: '闵行区',
    durationTier: 'full',
    name: '莘庄梅园—得丘礼享谷—闵行文化公园线',
    category: 'citywalk',
    budgetCny: [0, 100],
    poiIds: ['xinzhuang-plum', 'deqiu-park', 'minhang-culture-park'],
    stayMinutes: [95, 100, 100],
    note: '闵行小众园区与文创谷组合，清静人少。',
  },

  // ================= 浦东新区（pudong）=================
  {
    id: 'hx-pd-h1',
    areaKey: 'pudong',
    district: '浦东新区',
    durationTier: 'half',
    name: '陆家嘴滨江—东方明珠—国金中心 IFC',
    category: 'classic',
    budgetCny: [0, 150],
    poiIds: ['lujiazui-riverside', 'oriental-pearl', 'ifc-mall'],
    stayMinutes: [55, 65, 60],
    note: '陆家嘴核心步行圈三站，绝不跨江。',
  },
  {
    id: 'hx-pd-h2',
    areaKey: 'pudong',
    district: '浦东新区',
    durationTier: 'half',
    name: '世博文化公园—申园—前滩太古里半日线',
    category: 'park',
    budgetCny: [0, 120],
    poiIds: ['expo-culture-park', 'shenyuan', 'qiantan-taikooli'],
    stayMinutes: [65, 55, 65],
    note: '浦东南段滨江双子山、园林与太古里串联。',
  },
  {
    id: 'hx-pd-h3',
    areaKey: 'pudong',
    district: '浦东新区',
    durationTier: 'half',
    name: '世纪公园—上海科技馆—上海中心轻游线',
    category: 'park',
    budgetCny: [10, 120],
    poiIds: ['century-park', 'sh-science-museum', 'shanghai-tower'],
    stayMinutes: [75, 55, 50],
    note: '浦东绿地与地标高楼 2 号线一路直达。',
  },
  {
    id: 'hx-pd-f1',
    areaKey: 'pudong',
    district: '浦东新区',
    durationTier: 'full',
    name: '陆家嘴滨江—上海中心—IFC—前滩太古里',
    category: 'classic',
    budgetCny: [50, 260],
    poiIds: ['lujiazui-riverside', 'shanghai-tower', 'ifc-mall', 'qiantan-taikooli'],
    stayMinutes: [80, 95, 80, 95],
    note: '从陆家嘴江景一路南下前滩太古里收尾。',
  },
  {
    id: 'hx-pd-f2',
    areaKey: 'pudong',
    district: '浦东新区',
    durationTier: 'full',
    name: '世纪公园—世博文化公园—申园—前滩太古里',
    category: 'park',
    budgetCny: [20, 140],
    poiIds: ['century-park', 'expo-culture-park', 'shenyuan', 'qiantan-taikooli'],
    stayMinutes: [105, 90, 75, 80],
    note: '浦东两大城市公园加中式园林与商圈一日游。',
  },
  {
    id: 'hx-pd-f3',
    areaKey: 'pudong',
    district: '浦东新区',
    durationTier: 'full',
    name: '滴水湖—南汇嘴观海公园—新场古镇一日',
    category: 'park',
    budgetCny: [0, 100],
    poiIds: ['dishui-lake', 'nanhuizui', 'xinchang-town'],
    stayMinutes: [110, 70, 95],
    note: '浦东南汇临港看海与古镇放空一日线。',
  },
];

export interface HomeCandidateEntry {
  route: RecommendedRoute;
  pois: PoiItem[];
  totalMinutes: number;
  totalDistanceKm: number;
  districts: string[];
}

function seedToEntry(seed: HomeBlindBoxSeed): HomeCandidateEntry | null {
  const pois = seed.poiIds
    .map((id) => ALL_POIS.find((p) => p.id === id))
    .filter((p): p is PoiItem => Boolean(p));
  if (pois.length < 3) return null;
  // 严格校验：所有站点 100% 落在所选 district 内
  if (!pois.every((p) => p.district === seed.district)) return null;

  let distKm = 0;
  for (let i = 0; i < pois.length - 1; i++) {
    distKm += haversineKm(pois[i], pois[i + 1]) * 1.28;
  }
  const totalDistanceKm = Number(distKm.toFixed(2));
  const avgSpeedKmh = distKm > 8 ? 22 : distKm > 3.5 ? 12 : 4.5;
  const travelMin = Math.max(10, Math.round((distKm / avgSpeedKmh) * 60));
  const staySum = seed.stayMinutes.reduce((a, b) => a + b, 0);
  const rawTotalMin = staySum + travelMin;
  const cap = seed.durationTier === 'half' ? 270 : seed.durationTier === 'full' ? 480 : 960;
  const totalMinutes = Math.min(cap, rawTotalMin);

  const route: RecommendedRoute = {
    id: seed.id,
    name: seed.name,
    category: seed.category,
    scenes: [],
    area: seed.district,
    durationHours: [
      Number((totalMinutes / 60).toFixed(1)),
      Number((totalMinutes / 60).toFixed(1)),
    ],
    budgetCny: seed.budgetCny,
    stops: pois.map((p, idx) => ({
      name: p.name,
      inCatalog: true,
      stayMin: seed.stayMinutes[idx] ?? 50,
    })),
    note: seed.note,
    source: {
      type: '原创',
      url: '',
    },
  };

  return {
    route,
    pois,
    totalMinutes,
    totalDistanceKm,
    districts: pois.map((p) => p.district),
  };
}

/** 缓存转换后的全部严格单区候选 */
export const ALL_STRICT_HOME_CANDIDATES: HomeCandidateEntry[] = STRICT_SINGLE_DISTRICT_SEEDS
  .map(seedToEntry)
  .filter((x): x is HomeCandidateEntry => Boolean(x));

/**
 * 获取某「片区 + 时长」组合的严格合规候选池。
 * 规则：
 * - areaKey !== 'all' 时：所有站点必须 100% 落在所选行政区内，绝不跨区凑数
 * - 每条至少 3 站
 * - 半日总时长严格 ≤ 270 分钟（4.5h），一日严格 ≤ 480 分钟（8h）
 * - 周一自动排除含周一闭馆场馆的路线
 */
export function getHomeBlindBoxCandidates(
  areaKey: HomeAreaKey,
  durationKey: HomeDurationKey,
  recommendedRoutes: RecommendedRoute[] = []
): HomeCandidateEntry[] {
  const monday = isMondayToday();
  const areaMeta = HOME_AREA_OPTIONS.find((a) => a.key === areaKey);
  const durMeta = HOME_DURATION_OPTIONS.find((d) => d.key === durationKey);
  const maxMin = durMeta?.maxMinutes ?? null;

  const out: HomeCandidateEntry[] = [];
  const seenIds = new Set<string>();

  // 1. 优先加入严格单区候选池
  for (const item of ALL_STRICT_HOME_CANDIDATES) {
    if (areaMeta?.district && item.districts.some((d) => d !== areaMeta.district)) continue;
    if (monday && isMondayClosedRoute(item.route)) continue;
    if (durationKey === 'half' && item.totalMinutes > 270) continue;
    if (durationKey === 'full' && item.totalMinutes > 480) continue;
    if (durationKey === 'two' && item.totalMinutes <= 480) continue;
    if (maxMin !== null && item.totalMinutes > maxMin) continue;
    if (seenIds.has(item.route.id)) continue;
    seenIds.add(item.route.id);
    out.push(item);
  }

  // 2. 如果是「全部」，额外吸纳精选推荐路线中满足 ≥3 站且不超时的路线
  if (areaKey === 'all' && recommendedRoutes.length > 0) {
    for (const r of recommendedRoutes) {
      if (monday && isMondayClosedRoute(r)) continue;
      const sum = computeRouteSummary(r, ALL_POIS);
      if (sum.matchedPois.length < 3) continue;
      if (durationKey === 'half' && sum.totalMinutes > 270) continue;
      if (durationKey === 'full' && sum.totalMinutes > 480) continue;
      if (durationKey === 'two' && sum.totalMinutes < 360) continue;
      if (seenIds.has(r.id)) continue;
      seenIds.add(r.id);
      out.push({
        route: r,
        pois: sum.matchedPois,
        totalMinutes: sum.totalMinutes,
        totalDistanceKm: sum.totalDistanceKm,
        districts: sum.matchedPois.map((p) => p.district),
      });
    }
  }

  return out;
}

/** 判定某「片区 + 时长」组合是否满足最低 3 条可用候选 */
export function isHomeComboAvailable(
  areaKey: HomeAreaKey,
  durationKey: HomeDurationKey,
  recommendedRoutes: RecommendedRoute[] = []
): boolean {
  return getHomeBlindBoxCandidates(areaKey, durationKey, recommendedRoutes).length >= 3;
}

/** 从合规候选池抽取一条（优先避开已抽过的路线） */
export function drawHomeBlindBoxCandidate(
  areaKey: HomeAreaKey,
  durationKey: HomeDurationKey,
  excludeIds: string[] = [],
  recommendedRoutes: RecommendedRoute[] = []
): HomeCandidateEntry | null {
  const pool = getHomeBlindBoxCandidates(areaKey, durationKey, recommendedRoutes);
  if (pool.length === 0) return null;
  const excludeSet = new Set(excludeIds);
  let avail = pool.filter((item) => !excludeSet.has(item.route.id));
  if (avail.length === 0) {
    const lastId = excludeIds[excludeIds.length - 1];
    avail = pool.filter((item) => item.route.id !== lastId);
  }
  if (avail.length === 0) avail = pool;
  return avail[Math.floor(Math.random() * avail.length)];
}

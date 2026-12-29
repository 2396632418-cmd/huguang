export type PoiCategory = 'landmark' | 'park' | 'shopping' | 'citywalk' | 'cafe';

export type StopCategory = PoiCategory | 'custom';

export type CustomKind = 'hotel' | 'dining' | 'transit' | 'cafe' | 'other';

export const CUSTOM_KIND_META: Record<
  CustomKind,
  { label: string; shortLabel: string; defaultStay: number; defaultCost: number }
> = {
  hotel: { label: '酒店住宿', shortLabel: '酒店', defaultStay: 30, defaultCost: 0 },
  dining: { label: '餐饮美食', shortLabel: '餐饮', defaultStay: 75, defaultCost: 120 },
  transit: { label: '交通站点', shortLabel: '交通', defaultStay: 15, defaultCost: 0 },
  cafe: { label: '咖啡歇脚', shortLabel: '咖啡', defaultStay: 45, defaultCost: 42 },
  other: { label: '其他地点', shortLabel: '其他', defaultStay: 30, defaultCost: 0 },
};

export type TravelMode = 'walk' | 'bike' | 'metro' | 'bus' | 'taxi';

export type MapStyle = 'sand' | 'light' | 'osm';

/** 上海本地人实用情绪/场景标签 */
export type VibeTag =
  | '人少清幽'
  | '地铁直达'
  | '好停车'
  | '免费'
  | '有长椅发呆'
  | '室内不怕下雨'
  | '落日出片'
  | '适合骑行'
  | '适合遛狗'
  | '招待外地朋友';

/** 情绪/场景快捷筛选入口 */
export type MoodKey = 'rainy' | 'solo' | 'sunset' | 'free' | 'bike' | 'guests';

export interface MoodPreset {
  key: MoodKey;
  emoji: string;
  label: string;
  color: string;
  desc: string;
  matchTags: VibeTag[];
}

export const MOOD_PRESETS: MoodPreset[] = [
  {
    key: 'rainy',
    emoji: '',
    label: '室内避雨',
    color: '#1E4D3B',
    desc: '博物馆、美术馆、书店与商场等室内点位',
    matchTags: ['室内不怕下雨'],
  },
  {
    key: 'solo',
    emoji: '',
    label: '避开人潮',
    color: '#1E4D3B',
    desc: '小众、安静、人少、适合独行发呆',
    matchTags: ['人少清幽', '有长椅发呆'],
  },
  {
    key: 'sunset',
    emoji: '',
    label: '日落蓝调',
    color: '#1E4D3B',
    desc: '傍晚晚霞、江风与夜景推荐点',
    matchTags: ['落日出片'],
  },
  {
    key: 'free',
    emoji: '',
    label: '免费好逛',
    color: '#1E4D3B',
    desc: '门票与预算下限为 ¥0 的宝藏好去处',
    matchTags: ['免费'],
  },
  {
    key: 'bike',
    emoji: '',
    label: '单车漫游',
    color: '#1E4D3B',
    desc: '适合骑行的平缓路线，联动骑行交通方式',
    matchTags: ['适合骑行'],
  },
  {
    key: 'guests',
    emoji: '',
    label: '首次来沪',
    color: '#1E4D3B',
    desc: '经典地标与热门必去城市名片',
    matchTags: ['招待外地朋友'],
  },
];

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PoiItem {
  id: string;
  name: string;
  district: string;
  category: PoiCategory;
  /** WGS-84 坐标系经纬度（由真实 GCJ-02 转换，适配 Leaflet/OSM 底图） */
  lat: number;
  lng: number;
  /** 数值型参考门票/人均花费（元），用于自动汇总 */
  ticketPrice: number;
  /** 展示用门票文案，如“免费”、“¥50/人”、“二球观光 ¥199起” */
  priceText: string;
  /** 开放时间 */
  openHours: string;
  /** 数值型建议游览时长（分钟），用于自动汇总 */
  durationMinutes: number;
  /** 展示用游览时长，如“1.5-2 小时” */
  estimatedDuration: string;
  /** 推荐游览时间 */
  bestTime: string;
  /** 3条左右亮点标签 */
  highlights: string[];
  /** 1~2句简短吸引点介绍 */
  description: string;
  /** 封面图 URL（加载失败时优雅降级为分类色渐变占位图） */
  imageUrl?: string;
  /** 是否用户自定义添加 */
  isCustom?: boolean;
  /** 自定义点位类型细分 */
  customKind?: CustomKind;
  /** 本地人实用情绪/场景标签 */
  vibeTags?: VibeTag[];
  /** 15~22字人话短评（拒绝百科腔） */
  shortComment?: string;
}

export interface RouteStop {
  uid: string;
  poiId: string;
  name: string;
  district: string;
  category: StopCategory;
  /** 自定义点位类型细分 */
  customKind?: CustomKind;
  lat: number;
  lng: number;
  /** 预计停留时间（分钟），可手动调整 */
  stayMinutes: number;
  /** 预计花费（元），可手动调整 */
  cost: number;
  /** 个性化备注 */
  note: string;
  /** 路线进度打卡状态 */
  checked?: boolean;
  /** 可选：单独覆盖本段前往下一站的交通方式 */
  nextMode?: TravelMode;
}

export interface FreehandPath {
  id: string;
  points: LatLng[];
  createdAt: number;
}

export interface SavedRoute {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  coverTag?: string;
  travelMode: TravelMode;
  stops: RouteStop[];
  freehandPaths: FreehandPath[];
  /** 用户手动微调的总花费覆盖值（为 null 时自动累加各点花费） */
  manualTotalCost: number | null;
  /** 出发时间（如 "09:30" / "16:30"），刷新后保持一致 */
  startTime?: string;
  /** 是否自动插入午餐/歇脚时段，刷新后保持一致 */
  includeLunch?: boolean;
  updatedAt: number;
  isPreset?: boolean;
}

export interface PresetRoute {
  id: string;
  title: string;
  tagline?: string;
  subtitle: string;
  description: string;
  coverTag: string;
  travelMode: TravelMode;
  poiIds: string[];
  notes?: Record<string, string>;
  /** 各站点建议停留分钟数（单一数据源，保证列表卡片与详情时间轴 100% 一致） */
  stopStayMinutes?: Record<string, number>;
  /** 是否为夜上海/蓝调夜景线（导入时自动设出发时间为 16:30） */
  isNightRoute?: boolean;
  defaultStartTime?: string;
}

export interface RouteSummary {
  totalDistanceKm: number;
  travelMinutes: number;
  stayMinutes: number;
  totalMinutes: number;
  autoCost: number;
  effectiveCost: number;
  stopCount: number;
  categoryCounts: Record<StopCategory, number>;
  /** 路线联动色：单一分类随类色，混搭默认陶土棕 #C86D51 */
  routeColor: string;
}

/** 预留用户系统适配器接口（方便后续接入微信/手机号登录） */
export interface UserProfile {
  id: string;
  nickname: string;
  avatarUrl?: string;
  provider: 'guest' | 'wechat' | 'phone';
}

export interface AuthAdapter {
  getCurrentUser(): Promise<UserProfile>;
  signInWithWeChat?(): Promise<UserProfile>;
  signInWithPhone?(phone: string, code: string): Promise<UserProfile>;
  signOut(): Promise<void>;
}

/** 多分类低饱和色系规范（标点 + 筛选胶囊 + 路线联动） */
export const CATEGORY_META: Record<
  StopCategory,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgSoft: string;
    gradient: string;
    desc: string;
  }
> = {
  landmark: {
    label: '经典景点',
    shortLabel: '景点',
    color: '#B85A4A',
    bgSoft: 'rgba(184, 90, 74, 0.13)',
    gradient: 'linear-gradient(135deg, #C97A6C 0%, #8E3F33 100%)',
    desc: '上海地标、古镇文博与百年建筑',
  },
  park: {
    label: '公园绿地',
    shortLabel: '公园',
    color: '#5F7A61',
    bgSoft: 'rgba(95, 122, 97, 0.14)',
    gradient: 'linear-gradient(135deg, #7A9A7C 0%, #445B46 100%)',
    desc: '梧桐树影、生态湿地与森林氧吧',
  },
  shopping: {
    label: '商圈购物',
    shortLabel: '商圈',
    color: '#D9824C',
    bgSoft: 'rgba(217, 130, 76, 0.14)',
    gradient: 'linear-gradient(135deg, #E5A073 0%, #B4602D 100%)',
    desc: '海派石库门、潮牌街区与美食地标',
  },
  citywalk: {
    label: 'Citywalk 精选',
    shortLabel: '漫步',
    color: '#5B7C99',
    bgSoft: 'rgba(91, 124, 153, 0.14)',
    gradient: 'linear-gradient(135deg, #7B9BB7 0%, #3F5D78 100%)',
    desc: '小众马路、滨江步道与文艺街区',
  },
  cafe: {
    label: '咖啡/补给点',
    shortLabel: '咖啡',
    color: '#8C6A54',
    bgSoft: 'rgba(140, 106, 84, 0.14)',
    gradient: 'linear-gradient(135deg, #A98973 0%, #654938 100%)',
    desc: '精品手冲、烘焙茶饮与能量歇脚',
  },
  custom: {
    label: '自定义打点',
    shortLabel: '自定',
    color: '#3D3D3D',
    bgSoft: 'rgba(61, 61, 61, 0.12)',
    gradient: 'linear-gradient(135deg, #5F5F5F 0%, #2C2C2C 100%)',
    desc: '你在地图上自由标记的私藏点位',
  },
};

export const MIXED_ROUTE_COLOR = '#C86D51';

/** 主分类筛选顺序（4大核心分类） */
export const MAIN_CATEGORIES: PoiCategory[] = ['landmark', 'park', 'shopping', 'citywalk'];

/** 上海游玩实用小贴士（轻量轮播展示） */
export const SHANGHAI_TIPS: string[] = [
  '优先选地铁出行，下载「Metro 大都会」扫码进站最省心',
  '热门博物馆/纪念馆多为周一闭馆，出发前记得错峰预约',
  '外滩与陆家嘴冬季约 18:00-22:00 亮灯，18:30-20:00 蓝调最出片',
  '跨黄浦江体验 2 元东昌路—金陵东路轮渡，是地道又浪漫的省钱彩蛋',
  '梧桐区街拍建议避开正午顶光，上午 10 点前与下午 3 点后光影最柔和',
];

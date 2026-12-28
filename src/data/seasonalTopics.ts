export interface SeasonalTopic {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  period: string;
  active: boolean;
  stampText: string;
  routeIds: string[];
  tips: string[];
}

export const SEASONAL_TOPICS: SeasonalTopic[] = [
  {
    id: 'new-year',
    title: '2026-2027 上海跨年夜限定路线',
    badge: '限时专题',
    subtitle: '外滩北外滩看灯、新天地氛围慢走、或室内避寒不挤人，3 套现成方案直接出发',
    period: '12.28 — 01.03',
    active: true,
    stampText: '2027 跨年限定',
    routeIds: ['route-27', 'route-28', 'route-29'],
    tips: [
      '跨年夜外滩核心区通常有分流限行，建议 18:30 前抵达或优先选择北外滩滨江观景',
      '江边夜间体感比市区低 3~4℃，务必备好围巾与暖宝宝',
      '轨交 2/10 号线部分站点跨年期间可能临时封站，返程请留意官方实时通告',
    ],
  },
  {
    id: 'ginkgo',
    title: '银杏落叶季 · 黄金大道慢走',
    badge: '秋季限定',
    subtitle: '局门路、慈溪路、黄金城道与武康路，一年只有两周的限定金色滤镜',
    period: '11 月下旬 — 12 月中',
    active: false,
    stampText: '银杏季 · 上海',
    routeIds: ['route-11', 'route-12', 'route-16'],
    tips: ['下午 14:30~16:00 斜射阳光最出片', '挑落叶不扫日清晨人最少'],
  },
  {
    id: 'sakura',
    title: '早春樱花预览 · 公园与街角',
    badge: '春季预告',
    subtitle: '提前收藏南浦大桥公交站、鲁迅公园与静安雕塑公园的经典花期机位',
    period: '03 月中 — 04 月初',
    active: false,
    stampText: '樱花季 · 预告',
    routeIds: ['route-20', 'route-21', 'route-13'],
    tips: ['周末建议早 8 点前入园避开赏花大军'],
  },
  {
    id: 'rainy-winter',
    title: '雨天室内避寒 · 暖烘烘一整天',
    badge: '常驻专题',
    subtitle: '连廊商场、博物馆与安静书店串联，不打伞不吹风也能高质量消磨周末',
    period: '全年适用',
    active: false,
    stampText: '雨天避寒',
    routeIds: ['route-23', 'route-24', 'route-25'],
    tips: ['周一多数博物馆闭馆，雨天若逢周一请优先选连廊商圈线'],
  },
];

export function getActiveSeasonalTopic(): SeasonalTopic {
  return SEASONAL_TOPICS.find((t) => t.active) || SEASONAL_TOPICS[0];
}

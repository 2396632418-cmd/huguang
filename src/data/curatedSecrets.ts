export interface SecretPick {
  id: string;
  title: string;
  sceneTag: string;
  district: string;
  bestTime: string;
  whySecondVisit: string;
  poiId: string;
  coverSrc: string;
  stampLabel: string;
}

/** 「反算法 · 私藏」清单（去网红化：只推本地人真正会去第二次的地方） */
export const SECRET_PICKS: SecretPick[] = [
  {
    id: 'secret-01',
    title: '下午 4 点光线绝佳的免费江景露台',
    sceneTag: '非网红 · 落日',
    district: '虹口区',
    bestTime: '16:00 — 17:30',
    whySecondVisit: '相比外滩主平台，北外滩滨江草坪侧翼人少一半，能同时把陆家嘴三件套与老外滩建筑收入同一画幅。',
    poiId: 'north-bund',
    coverSrc: '/images/citywalk/北外滩滨江.jpg',
    stampLabel: '私藏',
  },
  {
    id: 'secret-02',
    title: '只有三张桌子的安静街角歇脚地',
    sceneTag: '二次回访 · 安静',
    district: '徐汇区',
    bestTime: '工作日 14:00 后',
    whySecondVisit: '绕开武康路主街，拐进五原路与乌鲁木齐中路交叉口，点一杯热拿铁看梧桐叶慢慢落下，比排队网红店舒服十倍。',
    poiId: 'wuyuan-road',
    coverSrc: '/images/citywalk/武康路 — 安福路.jpg',
    stampLabel: '私藏',
  },
  {
    id: 'secret-03',
    title: '雨天钻进去特别舒服的百年阅览空间',
    sceneTag: '雨天避寒 · 免费',
    district: '徐汇区',
    bestTime: '10:00 — 16:00',
    whySecondVisit: '窗外下雨时坐在高挑拱窗下看书或发呆，自带电影般的静谧氛围，空调温暖、座椅舒服。',
    poiId: 'xujiahui-library',
    coverSrc: '/images/landmark/徐家汇书院.jpg',
    stampLabel: '私藏',
  },
  {
    id: 'secret-04',
    title: '老虹口晨练与秋天银杏的松弛草坪',
    sceneTag: '非网红 · 慢生活',
    district: '虹口区',
    bestTime: '08:00 — 10:00',
    whySecondVisit: '没有商业化摆拍，只有吹萨克斯的阿叔、下棋的爷爷和湖畔微风，是体会真实上海日常最好的地方。',
    poiId: 'luxun-park',
    coverSrc: '/images/park/鲁迅公园.jpg',
    stampLabel: '私藏',
  },
  {
    id: 'secret-05',
    title: '黄昏不挤人的苏州河工业美术馆',
    sceneTag: '二次回访 · 看展',
    district: '普陀区',
    bestTime: '15:00 — 17:00',
    whySecondVisit: '沿苏州河一路慢慢走到 M50，涂鸦墙、旧仓库与小画廊藏着上海最真实的当代艺术烟火气。',
    poiId: 'm50-art',
    coverSrc: '/images/citywalk/莫干山路 M50 创意园.jpg',
    stampLabel: '私藏',
  },
  {
    id: 'secret-06',
    title: '避开南京路人潮的法式梧桐老公园',
    sceneTag: '非网红 · 发呆',
    district: '黄浦区',
    bestTime: '13:30 — 15:30',
    whySecondVisit: '带一本书坐在复兴公园玫瑰园长椅上晒太阳，看周围本地人在梧桐树下聊家常，松弛感拉满。',
    poiId: 'fuxing-park',
    coverSrc: '/images/park/复兴公园.jpg',
    stampLabel: '私藏',
  },
];

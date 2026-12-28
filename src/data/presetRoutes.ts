import { PresetRoute } from '../types';

/** 3 条可一键导入的上海精选 Citywalk 预设路线（涵盖单分类色与混搭色联动演示） */
export const PRESET_ROUTES: PresetRoute[] = [
  {
    id: 'preset-wutong-walk',
    title: '梧桐区温柔漫步线',
    subtitle: '武康路 → 安福路 → 五原路 → 乌鲁木齐中路',
    description: '纯正徐汇法桐街区漫游，沿雾霾蓝轨迹串联最松弛的小马路、精品咖啡与买手店。',
    coverTag: 'Citywalk 必逛',
    travelMode: 'walk',
    poiIds: ['wukang-road', 'anfu-road', 'wuyuan-road', 'urumqi-middle-rd'],
    notes: {
      'wukang-road': '上午光线最柔，慢逛名人故居与梧桐光影',
      'anfu-road': '挑一家街头外摆咖啡馆，感受魔都松弛感',
      'wuyuan-road': '转角小店人少安静，非常适合胶片抓拍',
      'urumqi-middle-rd': '烟火市井与精致甜品一站收齐',
    },
  },
  {
    id: 'preset-bund-mix',
    title: '石库门与江岸经典线',
    subtitle: '复兴公园 → 新天地 → 外滩 → 陆家嘴滨江',
    description: '混搭公园、商圈、地标与江景的王牌半日路线，收尾在 2 元轮渡与蓝调亮灯时刻。',
    coverTag: '人气 TOP 1',
    travelMode: 'walk',
    poiIds: ['fuxing-park', 'xintiandi', 'the-bund', 'lujiazui-riverside'],
    notes: {
      'fuxing-park': '在长椅晒太阳看老上海法式日常',
      'xintiandi': '打卡青红砖石库门光影与露台下午茶',
      'the-bund': '18:30-20:00 蓝调亮灯绝美',
      'lujiazui-riverside': '体验东昌路 2 元轮渡过江回望外滩',
    },
  },
  {
    id: 'preset-park-oxygen',
    title: '北上海森林吸氧骑行线',
    subtitle: '共青国家森林公园 → 新江湾城生态走廊 → 复兴岛公园',
    description: '全程绿意相伴的鼠尾草绿主题路线，从参天水杉林一路骑向人少景美的内陆岛公园。',
    coverTag: '森林放空',
    travelMode: 'bike',
    poiIds: ['gongqing-forest', 'xinjiangwan-corridor', 'fuxing-island-park'],
    notes: {
      'gongqing-forest': '莫奈花园与水杉大道非常出片，可带野餐垫',
      'xinjiangwan-corridor': '沿原生湿地绿廊骑行吹风',
      'fuxing-island-park': '小众复古白庐公园收尾，安静如电影空镜',
    },
  },
];

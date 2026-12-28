import { PoiItem, VibeTag } from '../types';

/** 经典「招待外地朋友」游客地标 ID 集合（帮助本地人去游客化筛选） */
const GUEST_LANDMARK_IDS = new Set([
  'the-bund',
  'oriental-pearl',
  'shanghai-tower',
  'yuyuan',
  'city-god-temple',
  'jingan-temple',
  'wukang-mansion',
  'nanjing-east-rd',
  'xintiandi',
  'tianzifang',
  'disney',
  'lujiazui-riverside',
  'shanghai-museum',
  'sh-museum-east',
  'pudong-art-museum',
  'zhujiajiao',
  'wukang-road',
  'anfu-road',
  'waibaidu-bridge',
  'north-bund',
]);

/** 落日 / 蓝调时刻出片地点 */
const SUNSET_IDS = new Set([
  'the-bund',
  'lujiazui-riverside',
  'xuhui-riverside',
  'longhua-riverside',
  'north-bund',
  'north-bund-green',
  'yangpu-riverside',
  'expo-culture-park',
  'pujiang-first-bend',
  'dishui-lake',
  'jinshan-beach',
  'bihai-jinsha',
  'waibaidu-bridge',
  'zhapu-bridge',
  'suhewan-walk',
  'suzhou-creek-changning',
  'pudong-art-museum',
  'jingan-temple',
  'qiantan-taikooli',
  'bfc-bund',
  'jingan-joy-city',
  'oriental-pearl',
  'shanghai-tower',
  'yuanxiang-lake',
  'xisha-pearl-lake',
  'tianai-road',
]);

/** 适合骑行的平坦滨江/绿道/森林地点 */
const BIKE_IDS = new Set([
  'xuhui-riverside',
  'longhua-riverside',
  'yangpu-riverside',
  'north-bund',
  'north-bund-green',
  'lujiazui-riverside',
  'suhewan-walk',
  'suzhou-creek-changning',
  'beixinjing-greenway',
  'banmasuhe-park',
  'century-park',
  'dishui-lake',
  'dongping-forest',
  'jiabei-country-park',
  'xinjiangwan-corridor',
  'shanghai-fish',
  'oriental-land',
  'xisha-pearl-lake',
  'hengshan-road',
  'xinhua-road',
  'hongqiao-road',
  'yuyuan-road',
  'yuyuan-changning',
  'fuxing-island-park',
  'west-bund-nature-park',
]);

/** 适合遛狗 / 宠物友好 */
const DOG_IDS = new Set([
  'xuhui-riverside',
  'west-bund-nature-park',
  'qiantan-taikooli',
  'fuxing-park',
  'century-park',
  'expo-culture-park',
  'yuehu-sculpture',
  'banmasuhe-park',
  'beixinjing-greenway',
  'north-bund-green',
  'gongqing-forest',
  'pujiang-country-park',
  'lanxiang-lake',
  'pujiang-first-bend',
  'minhang-culture-park',
  'xingguo-huashan',
  'columbia-circle',
]);

/** 根据景点属性与本地经验智能补全 166 个地点的实用标签 */
export function resolveVibeTags(poi: PoiItem): VibeTag[] {
  const tags = new Set<VibeTag>(poi.vibeTags ?? []);
  const text = `${poi.name} ${poi.description} ${poi.highlights.join(' ')} ${poi.openHours}`;

  if (poi.ticketPrice === 0 || poi.priceText.includes('免费')) {
    tags.add('免费');
  }

  if (GUEST_LANDMARK_IDS.has(poi.id)) {
    tags.add('招待外地朋友');
  }

  if (SUNSET_IDS.has(poi.id) || /日落|晚霞|亮灯|蓝调|夕阳|夜景/.test(text)) {
    tags.add('落日出片');
  }

  if (BIKE_IDS.has(poi.id) || /骑行|绿道|环湖|滨江/.test(text)) {
    tags.add('适合骑行');
  }

  if (DOG_IDS.has(poi.id) || /宠物|草坪|野餐|遛/.test(text)) {
    tags.add('适合遛狗');
  }

  // 室内不怕下雨：博物馆、美术馆、书店、纪念馆、室内购物中心
  if (
    poi.category === 'shopping' &&
    !['nanjing-east-rd', 'tianzifang', 'sichuan-north-rd', 'xintiandi', 'zhangyuan-fengshengli'].includes(poi.id)
  ) {
    tags.add('室内不怕下雨');
  }
  if (/博物馆|美术馆|书院|书店|书房|纪念馆|天文馆|科技馆|海洋|电影|汽车|自然|中心|教堂/.test(poi.name)) {
    tags.add('室内不怕下雨');
  }

  // 社恐独处：人少清幽 & 有长椅发呆
  if (
    poi.category === 'park' ||
    /小众|冷门|人少|清幽|静谧|发呆|阅读|安静|清净|秘境|低调/.test(text)
  ) {
    if (!GUEST_LANDMARK_IDS.has(poi.id)) {
      tags.add('人少清幽');
    }
  }
  if (
    poi.category === 'park' ||
    /发呆|长椅|草坪|阅读|书房|书店|湖畔|晒太阳|公园/.test(text)
  ) {
    tags.add('有长椅发呆');
  }

  // 市区核心多为地铁直达；郊野/森林/古镇/海边更适合自驾好停车
  if (['黄浦区', '静安区', '徐汇区', '长宁区', '虹口区', '普陀区', '杨浦区'].includes(poi.district)) {
    tags.add('地铁直达');
  }
  if (['松江区', '青浦区', '金山区', '奉贤区', '崇明区', '嘉定区', '闵行区', '浦东新区'].includes(poi.district)) {
    if (/公园|湖|沙滩|森林|古镇|乐园|动物园|郊野|遗址|湿地|博物馆/.test(poi.name)) {
      tags.add('好停车');
    }
  }

  return Array.from(tags);
}

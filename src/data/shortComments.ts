import { PoiItem } from '../types';

/** 精选地点 15~22 字「人话短评」库（拒绝百度百科腔，直击体验重点） */
export const POI_SHORT_COMMENTS: Record<string, string> = {
  'the-bund': '早8点前人最少，傍晚卡蓝调时刻最出片',
  'yuyuan': '雕梁画栋很精致，周一闭馆别跑空',
  'city-god-temple': '傍晚亮灯更有氛围，小吃浅尝即可',
  'shanghai-museum': '免费好逛性价比拉满，记得提前预约',
  'sh-museum-east': '馆大展品多，至少留出两个半小时',
  'pudong-art-museum': '镜厅日落绝美，买夜场票性价比最高',
  'oriental-pearl': '底下仰拍比登塔省钱，陆家嘴天桥很出片',
  'shanghai-tower': '俯瞰全城视野无敌，晴天去体验最好',
  'sh-natural-museum': '标本超震撼，学生票12元真香',
  'sihang-warehouse': '弹孔墙让人震撼，周一闭馆记得避开',
  'sh-postal-museum': '复古旋转楼梯出片，开放日有限先查好',
  'long-museum': '混凝土拱顶高级感拉满，周一闭馆',
  'west-bund-museum': '纯白极简建筑看江景，下午光线最好',
  'tank-shanghai': '废弃油罐改造很酷，门口草坪吹风舒服',
  'xujiahui-cathedral': '红砖双塔经典机位，对街马路拍全景最稳',
  'xujiahui-library': '中庭阳光洒下来超治愈，免费好躲雨',
  'jingan-temple': '闹中取静的金色屋顶，傍晚亮灯最震撼',
  'wukang-mansion': '上午9点前拍没人群，别一直堵路口',
  'wukang-road': '梧桐光影绝美，周末尽量赶早去',
  'anfu-road': '魔都潮流风向标，坐外摆喝杯咖啡很松弛',
  'wuyuan-road': '比安福路安静一半，小店和猫猫很多',
  'urumqi-middle-rd': '烟火菜场混搭网红甜品，很好逛',
  'yuyuan-road': '比武康路好逛十倍，市井气和小店刚刚好',
  'fuxing-park': '草坪晒太阳发呆圣地，法式氛围拉满',
  'century-park': '带野餐垫躺一下午，自带零食最省钱',
  'gongqing-forest': '水杉林和小火车绝了，免费记得先预约',
  'chenshan-botanical': '矿坑花园和热带温室必看，留一整天',
  'luxun-park': '本地爷叔阿姨乐园，晨练和秋天银杏超美',
  'north-bund': '人比外滩少一半，三件套合影机位绝佳',
  'north-bund-egg': '镜面球和彩虹桥，蓝调时刻拍照直接封神',
  'lujiazui-riverside': '隔江回望万国建筑群，东昌路2元轮渡超值',
  'xintiandi': '石库门光影好看，正餐偏贵喝咖啡刚好',
  'tianzifang': '弄堂绕来绕去很有趣，适合买小伴手礼',
  'zhangyuan-fengshengli': '免费逛百年石库门，夜景灯光很温柔',
  'tx-huaihai': '年轻潮牌聚集地，看展逛街一站搞定',
  'bailian-zx': '魔都二次元圣地，吃谷人必冲',
  'jingan-joy-city': '顶楼摩天轮+二次元快闪，雨天避暑首选',
  'hopson-one': '五角场干饭大本营，宿舍聚餐不踩雷',
  'daxue-road': '最有青春烟火气的小街，吃喝性价比高',
  'columbia-circle': '网红泳池院落超出片，茑屋书店好逛',
  'm50-art': '老厂房涂鸦墙与画廊，免费就能逛一下午',
  'sinan-mansions': '洋房梧桐超安静，比新天地更适合慢走',
  'tianai-road': '爱心邮筒和涂鸦墙，情侣顺路打卡很甜',
  'duolun-road': '老上海文人气息浓郁，人少安静好拍照',
  '1933-old-millfun': '工业迷宫建筑超魔幻，拍照很有层次感',
  'jufuchang': '买手店和独立咖啡密集，下午逛最合适',
  'hongshoufang': '新旧融合的社区里弄，晚饭去很舒服',
  'bfc-bund': '露台视角绝佳，逛完直接走去外滩看灯',
  'waibaidu-bridge': '老上海电影经典机位，傍晚吹风很惬意',
  'zhujiajiao': '地铁直达的水乡古镇，放生桥日落很美',
  'qibao-town': '离市区最近的古镇，半天逛吃刚合适',
  'yugu-village': '老上海新式里弄，安静生活感十足',
  'qishan-village': '红砖洋房小弄堂，比热门街区清幽',
  'yuyuan-market': '菜场改造社区市集，接地气还好出片',
  'yanqing-road': '买手店宝藏小街，拐进去全是惊喜',
  'julu-158': '下沉广场氛围感拉满，夜猫子微醺首选',
};

export function resolveShortComment(poi: PoiItem): string {
  if (poi.shortComment) return poi.shortComment;
  if (POI_SHORT_COMMENTS[poi.id]) return POI_SHORT_COMMENTS[poi.id];
  if (poi.isCustom) return '你亲手标记的专属私藏站点';
  if (poi.category === 'park') return '人少绿多适合放空，带杯咖啡慢慢坐';
  if (poi.category === 'shopping') return '室内好逛不怕晒雨，饭点顺路打卡';
  if (poi.category === 'citywalk') return '放慢脚步逛支路，街角光影最出片';
  return poi.description.replace(/。.*$/, '').slice(0, 22);
}

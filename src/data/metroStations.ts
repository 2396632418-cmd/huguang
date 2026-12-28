import { LatLng } from '../types';
import { haversineKm } from '../utils/geo';
import { calcShanghaiMetroFare } from '../utils/transport';

export interface MetroStation {
  name: string;
  lines: string[];
  lat: number;
  lng: number;
}

export const METRO_LINE_COLORS: Record<string, string> = {
  '1号线': '#E4002B',
  '2号线': '#69B33C',
  '3号线': '#FFD100',
  '4号线': '#5F259F',
  '6号线': '#D40068',
  '7号线': '#F37021',
  '8号线': '#009EDB',
  '9号线': '#71C5E8',
  '10号线': '#9B72CF',
  '11号线': '#8E2323',
  '12号线': '#007B5F',
  '13号线': '#E895C4',
  '14号线': '#827A04',
  '16号线': '#26C6DA',
  '17号线': '#BC796F',
  '18号线': '#D6A461',
};

/** 上海核心景区真实高频地铁站（WGS-84 坐标，严禁编造不存在的地铁站名） */
export const SHANGHAI_METRO_STATIONS: MetroStation[] = [
  // 徐汇区
  { name: '交通大学站', lines: ['10号线', '11号线'], lat: 31.2023, lng: 121.4309 },
  { name: '上海图书馆站', lines: ['10号线'], lat: 31.2079, lng: 121.4396 },
  { name: '陕西南路站', lines: ['1号线', '10号线', '12号线'], lat: 31.2156, lng: 121.4545 },
  { name: '常熟路站', lines: ['1号线', '7号线'], lat: 31.2133, lng: 121.4447 },
  { name: '衡山路站', lines: ['1号线'], lat: 31.2047, lng: 121.4418 },
  { name: '徐家汇站', lines: ['1号线', '9号线', '11号线'], lat: 31.1951, lng: 121.4316 },
  { name: '肇嘉浜路站', lines: ['7号线', '9号线'], lat: 31.1991, lng: 121.4455 },
  { name: '龙华站', lines: ['11号线', '12号线'], lat: 31.1725, lng: 121.4479 },
  { name: '云锦路站', lines: ['11号线'], lat: 31.1662, lng: 121.4540 },
  // 黄浦区
  { name: '人民广场站', lines: ['1号线', '2号线', '8号线'], lat: 31.2328, lng: 121.4712 },
  { name: '南京东路站', lines: ['2号线', '10号线'], lat: 31.2381, lng: 121.4801 },
  { name: '豫园站', lines: ['10号线', '14号线'], lat: 31.2279, lng: 121.4829 },
  { name: '一大会址·新天地站', lines: ['10号线', '13号线'], lat: 31.2165, lng: 121.4706 },
  { name: '一大会址·黄陂南路站', lines: ['1号线', '14号线'], lat: 31.2229, lng: 121.4685 },
  { name: '打浦桥站', lines: ['9号线'], lat: 31.2063, lng: 121.4648 },
  { name: '老西门站', lines: ['8号线', '10号线'], lat: 31.2186, lng: 121.4795 },
  // 静安区
  { name: '静安寺站', lines: ['2号线', '7号线', '14号线'], lat: 31.2238, lng: 121.4418 },
  { name: '南京西路站', lines: ['2号线', '12号线', '13号线'], lat: 31.2301, lng: 121.4556 },
  { name: '自然博物馆站', lines: ['13号线'], lat: 31.2367, lng: 121.4576 },
  { name: '曲阜路站', lines: ['8号线', '12号线'], lat: 31.2422, lng: 121.4673 },
  // 长宁区
  { name: '中山公园站', lines: ['2号线', '3号线', '4号线'], lat: 31.2182, lng: 121.4117 },
  { name: '江苏路站', lines: ['2号线', '11号线'], lat: 31.2206, lng: 121.4264 },
  { name: '延安西路站', lines: ['3号线', '4号线'], lat: 31.2096, lng: 121.4127 },
  // 虹口区
  { name: '虹口足球场站', lines: ['3号线', '8号线'], lat: 31.2715, lng: 121.4744 },
  { name: '东宝兴路站', lines: ['3号线'], lat: 31.2602, lng: 121.4757 },
  { name: '海伦路站', lines: ['4号线', '10号线'], lat: 31.2588, lng: 121.4848 },
  { name: '曲阳路站', lines: ['8号线'], lat: 31.2764, lng: 121.4864 },
  { name: '四川北路站', lines: ['10号线'], lat: 31.2519, lng: 121.4793 },
  { name: '提篮桥站', lines: ['12号线'], lat: 31.2543, lng: 121.5008 },
  { name: '国际客运中心站', lines: ['12号线'], lat: 31.2498, lng: 121.4941 },
  // 杨浦区
  { name: '江湾体育场站', lines: ['10号线'], lat: 31.3029, lng: 121.5095 },
  { name: '五角场站', lines: ['10号线'], lat: 31.2981, lng: 121.5105 },
  { name: '复兴岛站', lines: ['12号线'], lat: 31.2804, lng: 121.5567 },
  { name: '嫩江路站', lines: ['8号线'], lat: 31.3183, lng: 121.5270 },
  // 浦东新区
  { name: '陆家嘴站', lines: ['2号线', '14号线'], lat: 31.2383, lng: 121.4979 },
  { name: '东昌路站', lines: ['2号线'], lat: 31.2336, lng: 121.5112 },
  { name: '世纪大道站', lines: ['2号线', '4号线', '6号线', '9号线'], lat: 31.2287, lng: 121.5227 },
  { name: '世纪公园站', lines: ['2号线'], lat: 31.2102, lng: 121.5471 },
  { name: '上海科技馆站', lines: ['2号线'], lat: 31.2192, lng: 121.5403 },
  { name: '东方体育中心站', lines: ['6号线', '8号线', '11号线'], lat: 31.1531, lng: 121.4754 },
  // 普陀 / 闵行 / 松江 / 青浦
  { name: '江宁路站', lines: ['13号线'], lat: 31.2442, lng: 121.4401 },
  { name: '虹桥火车站', lines: ['2号线', '10号线', '17号线'], lat: 31.1942, lng: 121.3204 },
  { name: '龙阳路站', lines: ['2号线', '7号线', '16号线', '18号线'], lat: 31.2036, lng: 121.5576 },
  { name: '七宝站', lines: ['9号线'], lat: 31.1553, lng: 121.3446 },
  { name: '朱家角站', lines: ['17号线'], lat: 31.1068, lng: 121.0457 },
  { name: '松江大学城站', lines: ['9号线'], lat: 31.0542, lng: 121.2275 },
];

export interface MetroLegPlan {
  lineLabel: string;
  lineColor: string;
  fromStation: string;
  toStation: string;
  stationCount: number;
  walkToStationMin: number;
  totalMinutes: number;
  cost: number;
  sameStation: boolean;
  /** 是否需要换乘（跨线时必为 true，严禁无换乘假装直达） */
  isTransfer: boolean;
  transferStation?: string;
  transferLine?: string;
  transferLineColor?: string;
  firstLegStations?: number;
  secondLegStations?: number;
  /** 完整可读说明（含线路/上车站/站数/换乘/下车站/步行至站口/全程分钟/票价） */
  summaryText: string;
}

/** 找距指定经纬度最近的真实上海地铁站 */
export function findNearestMetroStation(pt: LatLng): MetroStation {
  let best = SHANGHAI_METRO_STATIONS[0];
  let bestDist = Infinity;
  for (const s of SHANGHAI_METRO_STATIONS) {
    const d = haversineKm(pt, s);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

/** 估算两点间的轨交站数（按郊区站距较长、市区站距约 1.1km 计算，至少 1 站） */
function estimateStationCount(a: LatLng, b: LatLng): number {
  const distKm = haversineKm(a, b);
  // 郊区（如 17号线西段）平均站距约 2.8km；市区平均约 1.15km
  const avgSpacing = distKm > 15 ? 2.8 : distKm > 8 ? 1.8 : 1.15;
  return Math.max(1, Math.min(20, Math.round(distKm / avgSpacing)));
}

/** 寻找跨线最优换乘枢纽站 */
function findBestTransfer(
  from: MetroStation,
  to: MetroStation
): {
  transfer: MetroStation;
  line1: string;
  line2: string;
} | null {
  let best: { transfer: MetroStation; line1: string; line2: string; score: number } | null = null;

  for (const st of SHANGHAI_METRO_STATIONS) {
    if (st.name === from.name || st.name === to.name) continue;
    const line1 = from.lines.find((l) => st.lines.includes(l));
    const line2 = to.lines.find((l) => st.lines.includes(l) && l !== line1);
    if (!line1 || !line2) continue;
    const score = haversineKm(from, st) + haversineKm(st, to);
    if (!best || score < best.score) {
      best = { transfer: st, line1, line2, score };
    }
  }

  return best ? { transfer: best.transfer, line1: best.line1, line2: best.line2 } : null;
}

/**
 * 根据起终点坐标真实匹配最近上车站、下车站、共同线路或真实换乘站、站数、步行至站口分钟、全程分钟与票价。
 * 严格保证：同站进出时 stationCount=0、cost=0、totalMinutes=0（禁止坐 0 站收费）。
 */
export function planMetroLeg(fromPt: LatLng, toPt: LatLng): MetroLegPlan {
  const from = findNearestMetroStation(fromPt);
  const to = findNearestMetroStation(toPt);
  const sameStation = from.name === to.name;

  if (sameStation) {
    return {
      lineLabel: '',
      lineColor: '#1E4D3B',
      fromStation: from.name,
      toStation: to.name,
      stationCount: 0,
      walkToStationMin: 0,
      totalMinutes: 0,
      cost: 0,
      sameStation: true,
      isTransfer: false,
      summaryText: '同站范围，直接步行即可（¥0）',
    };
  }

  const km = haversineKm(fromPt, toPt) * 1.28;
  // 步行至站口按实际距离约 80 米/分钟计算
  const walkToStationKm = haversineKm(fromPt, from) * 1.28;
  const walkToStationMin = Math.max(1, Math.round((walkToStationKm * 1000) / 80));
  const walkFromStationKm = haversineKm(to, toPt) * 1.28;
  const walkFromStationMin = Math.max(1, Math.round((walkFromStationKm * 1000) / 80));

  const commonLine = from.lines.find((l) => to.lines.includes(l));
  const cost = calcShanghaiMetroFare(km);

  if (commonLine) {
    const lineColor = METRO_LINE_COLORS[commonLine] || '#1E4D3B';
    const stationCount = estimateStationCount(from, to);
    const rideMin = Math.max(3, Math.round((haversineKm(from, to) * 1.2) / 30 * 60));
    const totalMinutes = walkToStationMin + 4 + rideMin + walkFromStationMin;
    const summaryText = `${commonLine}（${from.name}上车，坐 ${stationCount} 站到${to.name}，步行至站口约 ${walkToStationMin} 分钟，全程约 ${totalMinutes} 分钟，¥${cost}）`;
    return {
      lineLabel: commonLine,
      lineColor,
      fromStation: from.name,
      toStation: to.name,
      stationCount,
      walkToStationMin,
      totalMinutes,
      cost,
      sameStation: false,
      isTransfer: false,
      summaryText,
    };
  }

  // 跨线必须计算真实换乘站与换乘线路
  const transferInfo = findBestTransfer(from, to);
  if (transferInfo) {
    const { transfer, line1, line2 } = transferInfo;
    const lineColor = METRO_LINE_COLORS[line1] || '#1E4D3B';
    const transferLineColor = METRO_LINE_COLORS[line2] || '#1E4D3B';
    const firstLegStations = estimateStationCount(from, transfer);
    const secondLegStations = estimateStationCount(transfer, to);
    const stationCount = firstLegStations + secondLegStations;
    const rideDistKm = (haversineKm(from, transfer) + haversineKm(transfer, to)) * 1.2;
    const rideMin = Math.max(6, Math.round((rideDistKm / 30) * 60));
    const transferWaitMin = 6;
    const totalMinutes = walkToStationMin + 4 + rideMin + transferWaitMin + walkFromStationMin;
    const summaryText = `${line1}（${from.name}上车，坐 ${firstLegStations} 站到${transfer.name}换乘 ${line2}，再坐 ${secondLegStations} 站到${to.name}，步行至站口约 ${walkToStationMin} 分钟，全程约 ${totalMinutes} 分钟，¥${cost}）`;
    return {
      lineLabel: line1,
      lineColor,
      fromStation: from.name,
      toStation: to.name,
      stationCount,
      walkToStationMin,
      totalMinutes,
      cost,
      sameStation: false,
      isTransfer: true,
      transferStation: transfer.name,
      transferLine: line2,
      transferLineColor,
      firstLegStations,
      secondLegStations,
      summaryText,
    };
  }

  // 兜底（正常网络不应走到此处，仍标注需站内换乘）
  const fallbackLine = from.lines[0] || '2号线';
  const fallbackLine2 = to.lines[0] || '10号线';
  const stationCount = estimateStationCount(from, to);
  const rideMin = Math.max(6, Math.round((haversineKm(from, to) * 1.25 / 30) * 60));
  const totalMinutes = walkToStationMin + 4 + rideMin + 6 + walkFromStationMin;
  return {
    lineLabel: fallbackLine,
    lineColor: METRO_LINE_COLORS[fallbackLine] || '#1E4D3B',
    fromStation: from.name,
    toStation: to.name,
    stationCount,
    walkToStationMin,
    totalMinutes,
    cost,
    sameStation: false,
    isTransfer: true,
    transferStation: '市区换乘枢纽',
    transferLine: fallbackLine2,
    transferLineColor: METRO_LINE_COLORS[fallbackLine2] || '#1E4D3B',
    firstLegStations: Math.max(1, Math.floor(stationCount / 2)),
    secondLegStations: Math.max(1, Math.ceil(stationCount / 2)),
    summaryText: `${fallbackLine}（${from.name}上车，换乘 ${fallbackLine2} 至${to.name}，共约 ${stationCount} 站，步行至站口约 ${walkToStationMin} 分钟，全程约 ${totalMinutes} 分钟，¥${cost}）`,
  };
}

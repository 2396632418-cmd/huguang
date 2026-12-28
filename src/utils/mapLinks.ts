import { RouteStop, TravelMode } from '../types';
import { wgs84ToBd09, wgs84ToGcj02 } from './geo';

export interface MapLaunchLinks {
  amapWeb: string;
  amapApp: string;
  baiduWeb: string;
  baiduApp: string;
  appleMaps: string;
}

/** 为单个景点生成高德 / 百度 / 苹果地图唤起链接（WGS-84 自动纠偏） */
export function buildSinglePoiLinks(name: string, lat: number, lng: number): MapLaunchLinks {
  const encodedName = encodeURIComponent(name);
  const gcj = wgs84ToGcj02(lat, lng);
  const bd = wgs84ToBd09(lat, lng);

  return {
    amapWeb: `https://uri.amap.com/marker?position=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&name=${encodedName}&src=huguang&coordinate=gaode&callnative=1`,
    amapApp: `amapuri://viewMap?sourceApplication=Huguang&poiname=${encodedName}&lat=${gcj.lat.toFixed(6)}&lon=${gcj.lng.toFixed(6)}&dev=0`,
    baiduWeb: `https://api.map.baidu.com/marker?location=${bd.lat.toFixed(6)},${bd.lng.toFixed(6)}&title=${encodedName}&content=${encodeURIComponent('沪逛 HUGUANG · 精选点位')}&output=html&src=huguang`,
    baiduApp: `baidumap://map/marker?location=${bd.lat.toFixed(6)},${bd.lng.toFixed(6)}&title=${encodedName}&src=huguang`,
    appleMaps: `https://maps.apple.com/?ll=${gcj.lat.toFixed(6)},${gcj.lng.toFixed(6)}&q=${encodedName}`,
  };
}

/** 为整条路线生成高德 / 百度 / 苹果导航链接（自动传入起点、终点与支持范围内的途经点） */
export function buildRouteLinks(
  stops: RouteStop[],
  mode: TravelMode
): { amapUrl: string; baiduUrl: string; appleUrl: string; tip: string } | null {
  if (stops.length === 0) return null;

  if (stops.length === 1) {
    const single = buildSinglePoiLinks(stops[0].name, stops[0].lat, stops[0].lng);
    return {
      amapUrl: single.amapWeb,
      baiduUrl: single.baiduWeb,
      appleUrl: single.appleMaps,
      tip: '当前仅 1 个点位，将直接打开该地点位置。',
    };
  }

  const origin = stops[0];
  const dest = stops[stops.length - 1];
  const originGcj = wgs84ToGcj02(origin.lat, origin.lng);
  const destGcj = wgs84ToGcj02(dest.lat, dest.lng);
  const amapMode =
    mode === 'bike'
      ? 'ride'
      : mode === 'metro' || mode === 'bus'
      ? 'bus'
      : mode === 'taxi'
      ? 'car'
      : 'walk';

  const midStops = stops.slice(1, -1).slice(0, 5);
  const amapWaypoints = midStops
    .map((s) => {
      const g = wgs84ToGcj02(s.lat, s.lng);
      return `${g.lng.toFixed(6)},${g.lat.toFixed(6)},${encodeURIComponent(s.name)}`;
    })
    .join(';');

  const amapUrl = `https://uri.amap.com/navigation?from=${originGcj.lng.toFixed(6)},${originGcj.lat.toFixed(6)},${encodeURIComponent(origin.name)}&to=${destGcj.lng.toFixed(6)},${destGcj.lat.toFixed(6)},${encodeURIComponent(dest.name)}${amapWaypoints ? `&via=${amapWaypoints}` : ''}&mode=${amapMode}&policy=0&src=huguang&coordinate=gaode&callnative=1`;

  const originBd = wgs84ToBd09(origin.lat, origin.lng);
  const destBd = wgs84ToBd09(dest.lat, dest.lng);
  const baiduMode =
    mode === 'bike'
      ? 'riding'
      : mode === 'metro' || mode === 'bus'
      ? 'transit'
      : mode === 'taxi'
      ? 'driving'
      : 'walking';
  const baiduUrl = `https://api.map.baidu.com/direction?origin=latlng:${originBd.lat.toFixed(6)},${originBd.lng.toFixed(6)}|name:${encodeURIComponent(origin.name)}&destination=latlng:${destBd.lat.toFixed(6)},${destBd.lng.toFixed(6)}|name:${encodeURIComponent(dest.name)}&mode=${baiduMode}&region=${encodeURIComponent('上海')}&output=html&src=huguang`;

  const appleFlag =
    mode === 'bike'
      ? 'c'
      : mode === 'metro' || mode === 'bus'
      ? 'r'
      : mode === 'taxi'
      ? 'd'
      : 'w';
  const appleUrl = `https://maps.apple.com/?saddr=${originGcj.lat.toFixed(6)},${originGcj.lng.toFixed(6)}&daddr=${destGcj.lat.toFixed(6)},${destGcj.lng.toFixed(6)}&dirflg=${appleFlag}`;

  const tip =
    stops.length > 7
      ? '点位较多，高德/百度网页端已自动带入起终点及前 5 个途经点，建议分段导航。'
      : '已自动传入起点、终点与沿途途经点，百度网页端默认展示起终点主路线。';

  return { amapUrl, baiduUrl, appleUrl, tip };
}

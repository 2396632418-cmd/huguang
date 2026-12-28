import { TravelMode } from '../types';
import { wgs84ToGcj02 } from './geo';

function mapAmapMode(mode: TravelMode): 'walk' | 'ride' | 'bus' | 'car' {
  switch (mode) {
    case 'bike':
      return 'ride';
    case 'metro':
    case 'bus':
      return 'bus';
    case 'taxi':
      return 'car';
    default:
      return 'walk';
  }
}

/**
 * 生成高德官方 URI 标点查看链接（WGS-84 自动纠偏至 GCJ-02）
 * - 手机端自动尝试拉起高德 App，桌面端打开网页版
 */
export function buildAmapMarkerUrl(name: string, wgsLat: number, wgsLng: number): string {
  const gcj = wgs84ToGcj02(wgsLat, wgsLng);
  return `https://uri.amap.com/marker?position=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&name=${encodeURIComponent(name)}&src=huguang&coordinate=gaode&callnative=1`;
}

/**
 * 生成高德官方 URI 路径导航链接（自动传入 mode: walk / ride / bus / car）
 */
export function buildAmapNavUrl(
  name: string,
  wgsLat: number,
  wgsLng: number,
  mode: TravelMode = 'walk'
): string {
  const gcj = wgs84ToGcj02(wgsLat, wgsLng);
  const amapMode = mapAmapMode(mode);
  return `https://uri.amap.com/navigation?to=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)},${encodeURIComponent(name)}&mode=${amapMode}&policy=0&src=huguang&coordinate=gaode&callnative=1`;
}

/** 一键打开高德地图（默认路径导航） */
export function openAmapNavigation(
  name: string,
  wgsLat: number,
  wgsLng: number,
  mode: TravelMode = 'walk'
): void {
  const url = buildAmapNavUrl(name, wgsLat, wgsLng, mode);
  window.open(url, '_blank', 'noopener,noreferrer');
}

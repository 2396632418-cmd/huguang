import { CustomKind } from '../types';

export interface GeocodeResult {
  id: string;
  name: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  suggestedKind: CustomKind;
}

/** 上海市地理范围 viewbox（left, top, right, bottom） */
const SHANGHAI_VIEWBOX = '120.85,31.88,122.25,30.65';

function inferCustomKind(name: string, typeText: string): CustomKind {
  const s = `${name} ${typeText}`.toLowerCase();
  if (/酒店|宾馆|旅馆|民宿|hotel|inn|resort|hilton|marriott|hyatt|sheraton/.test(s)) return 'hotel';
  if (/站|地铁|机场|火车|虹桥|南站|浦东机场|station|subway|metro|airport|rail/.test(s)) return 'transit';
  if (/咖啡|茶|烘焙|面包|cafe|coffee|bakery|starbucks|manner/.test(s)) return 'cafe';
  if (/饭店|餐厅|菜|火锅|烤肉|面|料理|食堂|美食|restaurant|food|bar|bistro/.test(s)) return 'dining';
  return 'other';
}

function extractDistrict(addressObj?: Record<string, string>): string {
  if (!addressObj) return '上海';
  return (
    addressObj.city_district ||
    addressObj.suburb ||
    addressObj.county ||
    addressObj.district ||
    '上海'
  );
}

/**
 * 使用免 Key 的 OpenStreetMap Nominatim API 搜索上海市内任意真实地址/地点
 * 返回标准 WGS-84 坐标系，可直接用于在 Leaflet 地图打点与外部地图纠偏唤起
 */
export async function searchShanghaiAddress(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    countrycodes: 'cn',
    viewbox: SHANGHAI_VIEWBOX,
    bounded: '1',
    'accept-language': 'zh-CN,zh',
  });

  const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
  const resp = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return [];

  const data = (await resp.json()) as Array<{
    place_id: number;
    lat: string;
    lon: string;
    name?: string;
    display_name: string;
    type?: string;
    category?: string;
    address?: Record<string, string>;
  }>;

  if (!Array.isArray(data)) return [];

  return data.map((item) => {
    const shortName =
      item.name?.trim() || item.display_name.split(',')[0]?.trim() || trimmed;
    const addrParts = item.display_name
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const shortAddr = addrParts.slice(0, 3).join(' · ');

    return {
      id: `geo-${item.place_id}`,
      name: shortName,
      address: shortAddr,
      district: extractDistrict(item.address),
      lat: Number(item.lat),
      lng: Number(item.lon),
      suggestedKind: inferCustomKind(shortName, `${item.category ?? ''} ${item.type ?? ''}`),
    };
  });
}

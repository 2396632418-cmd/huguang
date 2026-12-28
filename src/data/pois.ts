import { PoiCategory, PoiItem } from '../types';
import { LANDMARK_POIS } from './poisLandmark';
import { PARK_POIS } from './poisPark';
import { SHOPPING_POIS } from './poisShopping';
import { CITYWALK_POIS } from './poisCitywalk';
import { EXTRA_ROUTE_POIS } from './poisExtra';
import { POI_IMAGE_MAP } from './poiImages';
import { resolveVibeTags } from './vibeTags';
import { resolveShortComment } from './shortComments';

/**
 * 沪逛（HUGUANG）全区上海精选地点库（基础 166 处 + 精选路线高频补充 13 处）
 * - 全部坐标已由真实 GCJ-02 转换为 WGS-84
 * - imageUrl 统一绑定 public/images/{category}/{文件名} 本地实拍图
 * - vibeTags 统一注入上海本地人情绪/场景实用标签
 * - shortComment 统一注入 15~22 字人话短评
 */
export const ALL_POIS: PoiItem[] = [
  ...LANDMARK_POIS,
  ...PARK_POIS,
  ...SHOPPING_POIS,
  ...CITYWALK_POIS,
  ...EXTRA_ROUTE_POIS,
].map((poi) => {
  const enriched: PoiItem = {
    ...poi,
    imageUrl: poi.imageUrl ?? POI_IMAGE_MAP[poi.id],
  };
  return {
    ...enriched,
    vibeTags: resolveVibeTags(enriched),
    shortComment: resolveShortComment(enriched),
  };
});

/** 根据当前已选分类集合获取可选行政区列表（空数组表示全部分类，按点位数量降序） */
export function getDistrictsForCategories(categories: PoiCategory[]): string[] {
  const counts = new Map<string, number>();
  ALL_POIS.forEach((poi) => {
    if (categories.length > 0 && !categories.includes(poi.category)) return;
    counts.set(poi.district, (counts.get(poi.district) || 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([district]) => district);
}

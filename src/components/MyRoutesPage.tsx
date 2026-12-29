import React, { useMemo, useState } from 'react';
import { Award, Bookmark, Check, Compass, Heart, Layers, MapPin, Plus, Stamp, Trash2 } from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import {
  getRouteTagline,
  RECOMMENDED_ROUTES,
  ROUTE_CATEGORY_META,
} from '../data/recommendedRoutes';
import { CATEGORY_META, PoiItem, PresetRoute, RouteStop } from '../types';
import { getRouteRarity, loadCollectedCardIds, RARITY_META } from '../utils/cardAlbum';
import {
  getAchievements,
  getDistrictProgress,
  getExplorerTitle,
  PassportState,
} from '../utils/passport';
import {
  computeRouteSummary,
  formatDurationRange,
  getRouteCoverImage,
  toPresetRoute,
} from '../utils/routeMatcher';
import { PoiImage } from './PoiImage';
import { StampSvg } from './StampSvg';

interface MyRoutesPageProps {
  favoritePoiIds: string[];
  allPois: PoiItem[];
  onToggleFavoritePoi: (poiId: string) => void;
  onAddPoiToCurrentRoute: (poi: PoiItem) => void;
  onBuildRouteFromPois: (selectedPois: PoiItem[]) => void;
  favoriteRouteIds: string[];
  onToggleFavoriteRoute: (routeId: string) => void;
  currentRouteTitle: string;
  currentStops: RouteStop[];
  currentDistanceKm: number;
  currentCost: number;
  passport: PassportState;
  onImportPreset: (preset: PresetRoute) => void;
  onGoMap: () => void;
  onClearDraft: () => void;
}

type MyTab = 'pois' | 'saved' | 'draft' | 'album' | 'passport';

const STAMP_COLORS = ['#1E4D3B', '#B84A39', '#2B4C7E'];

export const MyRoutesPage: React.FC<MyRoutesPageProps> = ({
  favoritePoiIds,
  allPois,
  onToggleFavoritePoi,
  onAddPoiToCurrentRoute,
  onBuildRouteFromPois,
  favoriteRouteIds,
  onToggleFavoriteRoute,
  currentRouteTitle,
  currentStops,
  currentDistanceKm,
  currentCost,
  passport,
  onImportPreset,
  onGoMap,
  onClearDraft,
}) => {
  const [tab, setTab] = useState<MyTab>('pois');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [pickedPoiIds, setPickedPoiIds] = useState<string[]>([]);
  const collectedCardIds = useMemo(() => loadCollectedCardIds(), [tab]);
  const collectedRoutes = useMemo(
    () => RECOMMENDED_ROUTES.filter((r) => collectedCardIds.includes(r.id)),
    [collectedCardIds]
  );

  const favPois = useMemo(
    () => allPois.filter((p) => favoritePoiIds.includes(p.id)),
    [allPois, favoritePoiIds]
  );

  const validPickedPois = useMemo(
    () => favPois.filter((p) => pickedPoiIds.includes(p.id)),
    [favPois, pickedPoiIds]
  );

  const togglePickPoi = (poiId: string) => {
    setPickedPoiIds((prev) =>
      prev.includes(poiId) ? prev.filter((id) => id !== poiId) : [...prev, poiId]
    );
  };

  const handleToggleSelectAll = () => {
    if (validPickedPois.length === favPois.length && favPois.length > 0) {
      setPickedPoiIds([]);
    } else {
      setPickedPoiIds(favPois.map((p) => p.id));
    }
  };

  const favRoutes = useMemo(
    () => RECOMMENDED_ROUTES.filter((r) => favoriteRouteIds.includes(r.id)),
    [favoriteRouteIds]
  );

  const builtInPois = useMemo(() => ALL_POIS.filter((p) => !p.isCustom), []);
  const stampedSet = useMemo(() => new Set(passport.stampedPoiIds), [passport.stampedPoiIds]);
  const districtStats = useMemo(
    () => getDistrictProgress(ALL_POIS, passport.stampedPoiIds),
    [passport.stampedPoiIds]
  );
  const explorer = useMemo(
    () => getExplorerTitle(passport.stampedPoiIds.length),
    [passport.stampedPoiIds.length]
  );
  const achievements = useMemo(
    () => getAchievements(passport, currentStops, currentDistanceKm, currentCost, ALL_POIS),
    [passport, currentStops, currentDistanceKm, currentCost]
  );
  const displayPois = useMemo(() => {
    const base =
      selectedDistrict === 'ALL'
        ? builtInPois
        : builtInPois.filter((p) => p.district === selectedDistrict);
    const unlocked = base.filter((p) => stampedSet.has(p.id));
    const locked = base.filter((p) => !stampedSet.has(p.id));
    return [...unlocked, ...locked].slice(0, selectedDistrict === 'ALL' ? 24 : 60);
  }, [builtInPois, selectedDistrict, stampedSet]);

  return (
    <main className="max-w-[1120px] mx-auto px-5 sm:px-8 py-8 min-h-[66vh] view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-dashed border-[#1E4D3B]/30">
        <div>
          <span className="font-mono text-[10.5px] tracking-[0.18em] text-[#5C6B63] uppercase">
            MY COLLECTION //
          </span>
          <h1 className="mt-1 text-[28px] font-black text-[#1F2924] font-serif-cn">
            我的自选
          </h1>
          <p className="mt-1 text-[13px] text-[#5C6B63]">
            收藏的心仪路线、正在规划的草稿，以及你的 16 区城市漫游印章护照。
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[#ECE6D9] shrink-0 overflow-x-auto no-scrollbar max-w-full">
          {[
            { key: 'pois' as MyTab, label: `收藏的景点 (${favPois.length})`, icon: <MapPin className="w-3.5 h-3.5" /> },
            { key: 'saved' as MyTab, label: `收藏的路线 (${favRoutes.length})`, icon: <Heart className="w-3.5 h-3.5" /> },
            { key: 'draft' as MyTab, label: `保存的草稿 (${currentStops.length > 0 ? 1 : 0})`, icon: <Bookmark className="w-3.5 h-3.5" /> },
            { key: 'album' as MyTab, label: `我的卡册 (${collectedCardIds.length}/${RECOMMENDED_ROUTES.length})`, icon: <Layers className="w-3.5 h-3.5" /> },
            { key: 'passport' as MyTab, label: '我的印章护照', icon: <Stamp className="w-3.5 h-3.5" /> },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                tab === item.key
                  ? 'bg-[#1E4D3B] text-[#FAF7F0] shadow-xs'
                  : 'text-[#5C6B63] hover:text-[#1F2924]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab 0：收藏的景点 + 多选一键顺路排线工作台 */}
      {tab === 'pois' && (
        <section className="mt-6 pb-20">
          {favPois.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#1E4D3B]/35 p-12 text-center">
              <Heart className="w-8 h-8 text-[#B84A39]/55 mx-auto mb-3" />
              <h3 className="text-[16px] font-bold text-[#1F2924]">还没有收藏的景点</h3>
              <p className="mt-1.5 text-[12.5px] text-[#5C6B63] max-w-[380px] mx-auto leading-relaxed">
                去探索地图点击景点上的「爱心」，就能在这里自由拼出你的专属路线。
              </p>
              <button
                type="button"
                onClick={onGoMap}
                className="mt-5 px-5 py-2.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[13px] font-semibold cursor-pointer transition-colors"
              >
                去探索地图 →
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 mb-4">
                <p className="text-[12.5px] text-[#5C6B63]">
                  勾选想去的景点（已选 <span className="font-bold text-[#1E4D3B]">{validPickedPois.length}</span> / {favPois.length}），一键自动排成顺路路线。
                </p>
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="px-3 py-1 rounded-full bg-white border border-[#1E4D3B]/25 hover:border-[#1E4D3B] text-[12px] font-semibold text-[#1E4D3B] cursor-pointer whitespace-nowrap"
                >
                  {validPickedPois.length === favPois.length ? '取消全选' : '全选'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {favPois.map((poi) => {
                  const catMeta = CATEGORY_META[poi.category];
                  const isPicked = pickedPoiIds.includes(poi.id);
                  return (
                    <article
                      key={poi.id}
                      onClick={() => togglePickPoi(poi.id)}
                      className={`group bg-[#FAF8F2] rounded-2xl overflow-hidden shadow-xs cursor-pointer transition-all border-[1.5px] ${
                        isPicked
                          ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B]/15'
                          : 'border-[#1E4D3B]/16 hover:border-[#1E4D3B]/45'
                      }`}
                    >
                      <div className="relative aspect-[16/10] overflow-hidden">
                        <PoiImage
                          src={poi.imageUrl}
                          alt={poi.name}
                          category={poi.category}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                        />
                        {/* 左上角多选勾选框 */}
                        <span
                          className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-md border-[1.5px] flex items-center justify-center transition-colors ${
                            isPicked
                              ? 'bg-[#1E4D3B] border-[#1E4D3B] text-white'
                              : 'bg-white/90 border-[#1E4D3B]/40 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                        {/* 左下角分类小签 */}
                        <span
                          className="absolute bottom-2.5 left-2.5 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: catMeta.color }}
                        >
                          {catMeta.shortLabel}
                        </span>
                        {/* 右上角取消收藏爱心 */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPickedPoiIds((prev) => prev.filter((id) => id !== poi.id));
                            onToggleFavoritePoi(poi.id);
                          }}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#B84A39] text-white flex items-center justify-center shadow-sm cursor-pointer"
                          title="取消收藏"
                        >
                          <Heart className="w-4 h-4 fill-current" />
                        </button>
                      </div>

                      <div className="p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[15px] font-bold text-[#1F2924] truncate">
                            {poi.name}
                          </h3>
                          <span className="shrink-0 text-[11px] font-medium text-[#5C6B63]">
                            {poi.district}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-[11.5px] text-[#5C6B63] tabular-nums">
                            {poi.durationMinutes} 分钟 · {poi.ticketPrice > 0 ? `¥${poi.ticketPrice}` : '免费'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddPoiToCurrentRoute(poi);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F0EC] hover:bg-[#1E4D3B] text-[#1E4D3B] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            加入当前行程
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* 底部悬浮排线工作台（勾选 ≥ 1 个景点即浮出） */}
              {validPickedPois.length >= 1 && (
                <div className="fixed left-1/2 -translate-x-1/2 bottom-5 z-30 w-[calc(100%-32px)] max-w-[600px] px-4 py-3 rounded-2xl bg-[#FAF7F0]/96 backdrop-blur-md border-[1.5px] border-[#1E4D3B] shadow-[0_14px_38px_rgba(30,77,59,0.2)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-[13px] min-w-0">
                    <span className="font-bold text-[#1E4D3B] whitespace-nowrap">
                      已选 {validPickedPois.length} 个景点
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickedPoiIds([])}
                      className="text-[12px] text-[#5C6B63] hover:text-[#B84A39] underline cursor-pointer whitespace-nowrap"
                    >
                      清空
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onBuildRouteFromPois(validPickedPois);
                      setPickedPoiIds([]);
                    }}
                    className="px-4 py-2 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12.5px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    用已选景点顺路生成路线 →
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Tab：我的卡册（本地存储收集进度） */}
      {tab === 'album' && (
        <section className="mt-6 space-y-4">
          <div className="rounded-2xl bg-[#FAF8F2] border border-[#1E4D3B]/15 p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-bold text-[#1E4D3B]">
                路线签收集进度：{collectedCardIds.length} / {RECOMMENDED_ROUTES.length} 张
              </div>
              <div className="mt-1.5 w-56 h-2 rounded-full bg-[#ECE6D9] overflow-hidden">
                <div
                  className="h-full bg-[#C89B54] rounded-full transition-all"
                  style={{ width: `${Math.round((collectedCardIds.length / RECOMMENDED_ROUTES.length) * 100)}%` }}
                />
              </div>
            </div>
            <a
              href="#/"
              className="px-4 py-2 rounded-full bg-[#1E4D3B] text-white text-[12px] font-semibold whitespace-nowrap"
            >
              回首页抽卡 →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {RECOMMENDED_ROUTES.map((route) => {
              const owned = collectedCardIds.includes(route.id);
              const rarity = getRouteRarity(route);
              const rMeta = RARITY_META[rarity];
              if (!owned) {
                return (
                  <article
                    key={route.id}
                    className="rounded-2xl bg-[#F2EDE1]/70 border border-dashed border-[#1E4D3B]/25 p-4 flex flex-col justify-between gap-3 opacity-80"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E5DEC9] text-[#6B756F]">
                          未解锁 · {rMeta.label}
                        </span>
                        <span className="text-[11px] text-[#8A948E]">{route.area}</span>
                      </div>
                      <h3 className="mt-2 text-[15px] font-bold text-[#6B756F] font-serif-cn">
                        ？？？
                      </h3>
                      <p className="mt-1 text-[11.5px] text-[#8A948E]">
                        回首页点击「摇一条路线」有机会抽中解锁此签。
                      </p>
                    </div>
                    <a
                      href="#/"
                      className="w-full py-1.5 rounded-full bg-white/70 border border-[#1E4D3B]/20 text-[#5C6B63] text-[12px] font-semibold text-center hover:text-[#1E4D3B]"
                    >
                      去抽卡解锁 →
                    </a>
                  </article>
                );
              }
              const preset = toPresetRoute(route, ALL_POIS);
              return (
                <article
                  key={route.id}
                  className={`rounded-2xl bg-white p-4 flex flex-col justify-between gap-3 ${rMeta.borderClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${rMeta.badgeClass}`}>
                        {rMeta.label}
                      </span>
                      <span className="text-[11px] text-[#6B756F]">{route.area}</span>
                    </div>
                    <h3 className="mt-2 text-[15px] font-bold text-[#1E4D3B] font-serif-cn">
                      {route.name}
                    </h3>
                    <p className="mt-1 text-[11.5px] text-[#5E6B64] line-clamp-2">{route.note}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onImportPreset(preset)}
                    className="w-full py-1.5 rounded-full bg-[#EBF0E8] hover:bg-[#1E4D3B] text-[#1E4D3B] hover:text-white text-[12px] font-semibold cursor-pointer transition-colors"
                  >
                    载入路线出发 →
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab 1：收藏的路线 */}
      {tab === 'saved' && (
        <section className="mt-6">
          {favRoutes.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#1E4D3B]/35 p-12 text-center">
              <Heart className="w-8 h-8 text-[#B84A39]/55 mx-auto mb-3" />
              <h3 className="text-[16px] font-bold text-[#1F2924]">还没有收藏的路线</h3>
              <p className="mt-1.5 text-[12.5px] text-[#5C6B63]">
                回到首页点击推荐路线或右侧车票上的「爱心」，即可收藏到这里随时出发。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {favRoutes.map((route) => {
                const meta = ROUTE_CATEGORY_META[route.category];
                const coverSrc = getRouteCoverImage(route, ALL_POIS);
                const preset = toPresetRoute(route, ALL_POIS);
                return (
                  <article
                    key={route.id}
                    className="group bg-[#FAF8F2] border border-[#1E4D3B]/20 rounded-2xl overflow-hidden shadow-xs"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <PoiImage
                        src={coverSrc}
                        alt={route.name}
                        category="citywalk"
                        className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                      />
                      <span
                        className="absolute bottom-2.5 left-2.5 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: meta.color }}
                      >
                        {meta.shortLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteRoute(route.id)}
                        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#B84A39] text-white flex items-center justify-center shadow-sm cursor-pointer"
                        title="取消收藏"
                      >
                        <Heart className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                    <div className="p-4">
                      <h3 className="text-[15.5px] font-bold text-[#1F2924] line-clamp-1">
                        {route.name}
                      </h3>
                      <p className="mt-1 text-[12px] text-[#5C6B63] line-clamp-1">
                        {getRouteTagline(route)}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-[#1E4D3B] tabular-nums">
                        <span>{formatDurationRange(route.durationHours)} · {route.area}</span>
                        <span className="text-[#B84A39]">
                          {(() => {
                            const c = Math.round(computeRouteSummary(route, allPois).totalCost);
                            return c > 0 ? `约 ¥${c}` : '免费';
                          })()}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onImportPreset(preset)}
                        className="mt-3 w-full py-2 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12px] font-semibold hover:bg-[#173D2F] cursor-pointer"
                      >
                        进入地图查看 →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2：保存的草稿 */}
      {tab === 'draft' && (
        <section className="mt-6">
          {currentStops.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#1E4D3B]/35 p-12 text-center">
              <MapPin className="w-8 h-8 text-[#1E4D3B]/50 mx-auto mb-3" />
              <h3 className="text-[16px] font-bold text-[#1F2924]">当前没有进行中的路线草稿</h3>
              <button
                type="button"
                onClick={onGoMap}
                className="mt-4 px-5 py-2 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12.5px] font-semibold cursor-pointer"
              >
                去地图页自由规划 →
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FAF8F2] border-[1.5px] border-[#1E4D3B] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F0EC] text-[#1E4D3B]">
                    本地自动保存草稿
                  </span>
                  <h3 className="mt-2 text-[20px] font-bold text-[#1F2924]">
                    {currentRouteTitle || '未命名上海漫游路线'}
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[#5C6B63] tabular-nums">
                    共 {currentStops.length} 站 · {currentDistanceKm} km · 预计 ¥{currentCost}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClearDraft}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#F8ECEA] text-[#B84A39] text-[12px] font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    清空
                  </button>
                  <button
                    type="button"
                    onClick={onGoMap}
                    className="inline-flex items-center gap-1 px-5 py-2 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12.5px] font-bold hover:bg-[#173D2F] cursor-pointer"
                  >
                    <Compass className="w-4 h-4" />
                    继续编辑路线 →
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-3 border-t border-dashed border-[#1E4D3B]/25">
                {currentStops.map((s, idx) => (
                  <span
                    key={s.uid}
                    className="px-3 py-1 rounded-full bg-white border border-[#1E4D3B]/25 text-[12px] font-medium text-[#1F2924]"
                  >
                    {idx + 1}. {s.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 3：我的印章护照 */}
      {tab === 'passport' && (
        <section className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#FAF8F2] border border-[#1E4D3B]/25 p-4 text-center">
              <div className="text-[11px] text-[#5C6B63]">当前漫游头衔</div>
              <div className="mt-1 text-[20px] font-black text-[#1E4D3B]">{explorer.title}</div>
              <div className="text-[10.5px] text-[#6B7770] mt-0.5">{explorer.nextHint}</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F2] border border-[#1E4D3B]/25 p-4 text-center">
              <div className="text-[11px] text-[#5C6B63]">已解锁地标印章</div>
              <div className="mt-1 text-[22px] font-black text-[#1F2924] tabular-nums">
                {passport.stampedPoiIds.length} <span className="text-[13px] font-medium text-[#5C6B63]">/ {builtInPois.length}</span>
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF8F2] border border-[#1E4D3B]/25 p-4 text-center">
              <div className="text-[11px] text-[#5C6B63]">累计漫游里程</div>
              <div className="mt-1 text-[22px] font-black text-[#B84A39] tabular-nums">
                {passport.totalKm.toFixed(1)} <span className="text-[13px] font-medium">km</span>
              </div>
            </div>
          </div>

          {/* 隐藏成就 */}
          <div className="rounded-2xl bg-[#FAF8F2] border border-[#1E4D3B]/20 p-4">
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1E4D3B] mb-3">
              <Award className="w-4 h-4 text-[#C89B54]" />
              隐藏彩蛋成就
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {achievements.map((ach) => (
                <div
                  key={ach.id}
                  className={`rounded-xl border p-3 text-center ${
                    ach.unlocked
                      ? 'bg-[#FFFDF7] border-[#C89B54]'
                      : 'bg-[#F0ECE2]/70 border-dashed border-[#1E4D3B]/25 opacity-65'
                  }`}
                >
                  <div className="text-[20px]">{ach.emoji}</div>
                  <div className="mt-1 text-[12px] font-bold text-[#1E4D3B]">{ach.name}</div>
                  <div className="mt-0.5 text-[9.5px] text-[#5C6B63] leading-snug">{ach.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 16 区进度条 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {districtStats.map((d) => {
              const active = selectedDistrict === d.district;
              return (
                <button
                  key={d.district}
                  type="button"
                  onClick={() => setSelectedDistrict((p) => (p === d.district ? 'ALL' : d.district))}
                  className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1E4D3B] border-[#1E4D3B] text-[#FAF7F0]'
                      : 'bg-[#FAF8F2] border-[#1E4D3B]/20 text-[#1F2924]'
                  }`}
                >
                  <div className="flex justify-between text-[12px] font-semibold">
                    <span>{d.district}</span>
                    <span className="tabular-nums opacity-80">{d.unlocked}/{d.total}</span>
                  </div>
                  <div className={`mt-1.5 h-1.5 rounded-full overflow-hidden ${active ? 'bg-white/25' : 'bg-[#E8F0EC]'}`}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${d.percent}%`, backgroundColor: active ? '#E8C98D' : '#1E4D3B' }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[#F3EDE0] border-[1.5px] border-dashed border-[#1E4D3B]/35 p-5 flex flex-wrap justify-center gap-3">
            {displayPois.map((poi, idx) => {
              const isStamped = stampedSet.has(poi.id);
              const ts = passport.stampedAt[poi.id];
              const dt = ts ? new Date(ts) : null;
              const dateText = dt
                ? `${String(dt.getMonth() + 1).padStart(2, '0')}.${String(dt.getDate()).padStart(2, '0')}`
                : '';
              return (
                <StampSvg
                  key={poi.id}
                  poiId={poi.id}
                  name={poi.name}
                  category={poi.category}
                  dateText={dateText}
                  checked={isStamped}
                  rotationDeg={((idx * 7) % 13) - 6}
                  size={74}
                  inkOverride={STAMP_COLORS[idx % STAMP_COLORS.length]}
                  variant={(idx % 3) as 0 | 1 | 2}
                />
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};

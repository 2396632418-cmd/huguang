import React, { useMemo, useState } from 'react';
import { AlertTriangle, Heart, MapPin, SlidersHorizontal } from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import {
  RECOMMENDED_ROUTES,
  ROUTE_CATEGORY_META,
  RecommendedRoute,
  RouteCategory,
} from '../data/recommendedRoutes';
import { isMondayClosedRoute } from '../utils/alerts';
import { computeRouteSummary, getRouteCoverImage } from '../utils/routeMatcher';
import { PoiImage } from './PoiImage';

interface CuratedRoutesPageProps {
  favoriteRouteIds: string[];
  onToggleFavoriteRoute: (routeId: string) => void;
  onOpenRouteDetail: (route: RecommendedRoute) => void;
}

type FilterKey =
  | 'all'
  | 'classic'
  | 'park'
  | 'shopping'
  | 'night'
  | 'exhibition'
  | 'secret';

type SortKey = 'hot' | 'budget' | 'duration' | 'distance';

const FILTER_OPTIONS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'classic', label: '经典地标' },
  { key: 'park', label: '公园绿地' },
  { key: 'shopping', label: '商圈街区' },
  { key: 'night', label: '夜上海' },
  { key: 'exhibition', label: '看展博物' },
  { key: 'secret', label: '反算法 · 私藏' },
];

const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: 'hot', label: '综合热度' },
  { key: 'budget', label: '人均最低（学生党）' },
  { key: 'duration', label: '时长最短' },
  { key: 'distance', label: '步行最少' },
];

const PK_VOTES_KEY = 'huguang_route_pk_votes_v1';

function loadLocalVotes(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PK_VOTES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** 判定是否属于「反算法 · 私藏」小众路线 */
function isSecretRoute(route: RecommendedRoute): boolean {
  return (
    route.category === 'citywalk' ||
    route.scenes.some((s) => /小众|安静|人少|非网红|发呆/.test(s))
  );
}

/** 提取一行真实避坑提示 */
function getRoutePitfallHint(route: RecommendedRoute): string | null {
  if (isMondayClosedRoute(route)) {
    return '含周一闭馆场馆，建议周二至周日前往';
  }
  if (/预约|抢票/.test(route.note)) {
    return '部分场馆需提前预约，建议出发前确认名额';
  }
  if (/排队/.test(route.note)) {
    return '高峰时段可能排队，建议早出发或错峰';
  }
  if (route.category === 'night') {
    return '建议 16:30 后出发，江边风大注意保暖';
  }
  return null;
}

export const CuratedRoutesPage: React.FC<CuratedRoutesPageProps> = ({
  favoriteRouteIds,
  onToggleFavoriteRoute,
  onOpenRouteDetail,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('hot');

  const votes = useMemo(() => loadLocalVotes(), []);

  const enriched = useMemo(
    () =>
      RECOMMENDED_ROUTES.map((route) => {
        const summary = computeRouteSummary(route, ALL_POIS);
        const coverSrc = getRouteCoverImage(route, ALL_POIS);
        const secret = isSecretRoute(route);
        const firstStop = route.stops[0]?.name.replace(/[（(/&].*$/, '') || route.area;
        const lastStop =
          route.stops[route.stops.length - 1]?.name.replace(/[（(/&].*$/, '') || route.area;
        const endpointText =
          firstStop === lastStop
            ? `${firstStop} 环线 · ${route.stops.length} 站`
            : `${firstStop} → ${lastStop}`;
        return {
          route,
          summary,
          coverSrc,
          secret,
          endpointText,
          pitfall: getRoutePitfallHint(route),
          localVote: votes[route.id] || 0,
        };
      }),
    [votes]
  );

  const visibleList = useMemo(() => {
    const filtered = enriched.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'secret') return item.secret;
      return item.route.category === (filter as RouteCategory);
    });
    const sorted = [...filtered];
    if (sortBy === 'budget') {
      sorted.sort((a, b) => a.summary.totalCost - b.summary.totalCost);
    } else if (sortBy === 'duration') {
      sorted.sort((a, b) => a.summary.totalMinutes - b.summary.totalMinutes);
    } else if (sortBy === 'distance') {
      sorted.sort((a, b) => a.summary.totalDistanceKm - b.summary.totalDistanceKm);
    } else {
      sorted.sort(
        (a, b) =>
          b.localVote - a.localVote ||
          Number(favoriteRouteIds.includes(b.route.id)) -
            Number(favoriteRouteIds.includes(a.route.id))
      );
    }
    return sorted;
  }, [enriched, filter, sortBy, favoriteRouteIds]);

  return (
    <main className="max-w-[1240px] mx-auto px-5 sm:px-6 py-8 min-h-[72vh] view-enter space-y-6">
      {/* 头部标题区 */}
      <div className="border-b border-dashed border-[#1E4D3B]/25 pb-5">
        <span className="font-mono text-[10.5px] tracking-[0.18em] text-[#B84A39] uppercase">
          CURATED ROUTES //
        </span>
        <h1 className="mt-1 text-[30px] sm:text-[34px] font-black text-[#1E4D3B] font-serif-cn tracking-tight">
          精选路线
        </h1>
        <p className="mt-1 text-[13.5px] text-[#5C6B63]">
          收录 {RECOMMENDED_ROUTES.length} 条实测不绕路的上海漫游方案，点击卡片查看复古票根详情。
        </p>
      </div>

      {/* 筛选胶囊 + 排序下拉 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-2">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? opt.key === 'secret'
                      ? 'bg-[#B84A39] text-white border-[#B84A39]'
                      : 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                    : 'bg-white text-[#2C3531] border-[#1E4D3B]/18 hover:border-[#1E4D3B]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-2 shrink-0 self-start md:self-auto">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#5C6B63]" />
          <label htmlFor="curated-sort" className="sr-only">
            排序方式
          </label>
          <select
            id="curated-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="px-3 py-1.5 rounded-full bg-white border border-[#1E4D3B]/20 text-[12.5px] font-semibold text-[#1E2E28] outline-none cursor-pointer"
          >
            {SORT_OPTIONS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 卡片网格（桌面 3 列 / 移动 1 列） */}
      {visibleList.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#1E4D3B]/30 p-12 text-center space-y-3">
          <div className="text-[15px] font-bold text-[#1E4D3B]">该分类暂无路线</div>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="px-4 py-2 rounded-full bg-[#1E4D3B] text-white text-[12px] font-semibold cursor-pointer"
          >
            查看全部路线
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleList.map(({ route, summary, coverSrc, secret, endpointText, pitfall }) => {
            const catMeta = ROUTE_CATEGORY_META[route.category];
            const isFav = favoriteRouteIds.includes(route.id);
            const costText =
              summary.totalCost > 0 ? `¥${Math.round(summary.totalCost)}` : '免费';

            return (
              <article
                key={route.id}
                onClick={() => onOpenRouteDetail(route)}
                className="group rounded-2xl bg-white border border-[#1E4D3B]/15 overflow-hidden shadow-[0_4px_16px_rgba(30,77,59,0.06)] hover:border-[#1E4D3B]/45 hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              >
                <div>
                  {/* 封面图 + 左上角分类徽章（私藏额外盖朱砂红小章） + 右上角收藏 */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EDE7DC]">
                    <PoiImage
                      src={coverSrc}
                      alt={route.name}
                      category={
                        route.category === 'night' ||
                        route.category === 'exhibition' ||
                        route.category === 'classic'
                          ? 'landmark'
                          : route.category
                      }
                      className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white shadow-xs"
                        style={{ backgroundColor: catMeta.color }}
                      >
                        {catMeta.shortLabel}
                      </span>
                      {secret && (
                        <span className="px-2 py-0.5 rounded bg-[#B84A39] text-white text-[10px] font-bold border border-[#FAF7F0]/70 -rotate-3 shadow-xs">
                          私藏
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavoriteRoute(route.id);
                      }}
                      aria-label={isFav ? '取消收藏' : '收藏路线'}
                      className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
                        isFav
                          ? 'bg-[#B84A39] text-white'
                          : 'bg-black/30 text-white hover:bg-black/45'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* 卡片主体信息 */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B756F]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-[#1E4D3B] shrink-0" />
                        {route.area}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#8A948E]">
                        {route.stops.length} 站
                      </span>
                    </div>

                    <h2 className="text-[17px] font-bold text-[#1E4D3B] font-serif-cn leading-snug line-clamp-1">
                      {route.name}
                    </h2>

                    <div className="text-[12px] text-[#5C6B63] truncate">
                      {endpointText}
                    </div>

                    <div className="pt-1 flex items-center flex-wrap gap-x-2 gap-y-1 text-[12px] font-semibold text-[#1E2E28] tabular-nums">
                      <span>{summary.totalDistanceKm} km</span>
                      <span className="text-[#9AA8A0]">·</span>
                      <span>约 {summary.durationText}</span>
                      <span className="text-[#9AA8A0]">·</span>
                      <span className="text-[#B84A39]" title={summary.costBreakdownText}>
                        预计 {costText}
                      </span>
                      {summary.costBreakdownText && (
                        <span className="text-[10px] font-medium text-[#7D8680]">
                          （{summary.costBreakdownText}）
                        </span>
                      )}
                    </div>

                    {pitfall && (
                      <div className="mt-1 inline-flex items-start gap-1 px-2 py-1 rounded-lg bg-[#B84A39]/8 text-[#B84A39] text-[11px] leading-snug w-full">
                        <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{pitfall}</span>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};

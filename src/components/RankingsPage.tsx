import React, { useMemo, useState } from 'react';
import { Award, ThumbsUp } from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import { RECOMMENDED_ROUTES } from '../data/recommendedRoutes';
import { PresetRoute } from '../types';
import { computeRouteSummary, toPresetRoute } from '../utils/routeMatcher';

interface RankingsPageProps {
  onImportPreset: (preset: PresetRoute) => void;
  onToast: (msg: string) => void;
}

type RankTab = 'hot' | 'budget' | 'couple' | 'rainy';

const PK_VOTES_KEY = 'huguang_route_pk_votes_v1';

function loadPkVotes(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PK_VOTES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export const RankingsPage: React.FC<RankingsPageProps> = ({ onImportPreset, onToast }) => {
  const [tab, setTab] = useState<RankTab>('hot');
  const [votes, setVotes] = useState<Record<string, number>>(() => loadPkVotes());

  const handleVote = (routeId: string) => {
    const next = { ...votes, [routeId]: (votes[routeId] || 0) + 1 };
    setVotes(next);
    try {
      localStorage.setItem(PK_VOTES_KEY, JSON.stringify(next));
    } catch {
      // 忽略
    }
    onToast('投票成功 +1，已实时更新排名');
  };

  const enriched = useMemo(
    () =>
      RECOMMENDED_ROUTES.map((route) => {
        const localVotes = votes[route.id] || 0;
        const summary = computeRouteSummary(route, ALL_POIS);
        return {
          route,
          summary,
          preset: toPresetRoute(route, ALL_POIS),
          voteCount: localVotes,
        };
      }),
    [votes]
  );

  const ranked = useMemo(() => {
    if (tab === 'budget') {
      return [...enriched].sort((a, b) => a.summary.totalCost - b.summary.totalCost).slice(0, 8);
    }
    if (tab === 'couple') {
      return enriched
        .filter(
          (item) =>
            item.route.category === 'night' ||
            item.route.scenes.some((s) => /约会|摄影|氛围/.test(s)) ||
            /梧桐|滨江|夜景|蓝调|甜爱/.test(item.route.name)
        )
        .sort((a, b) => b.voteCount - a.voteCount || a.summary.totalDistanceKm - b.summary.totalDistanceKm)
        .slice(0, 8);
    }
    if (tab === 'rainy') {
      return enriched
        .filter(
          (item) =>
            item.route.category === 'exhibition' ||
            item.route.category === 'shopping' ||
            item.route.scenes.some((s) => /雨天|室内/.test(s))
        )
        .sort((a, b) => b.voteCount - a.voteCount || a.summary.totalDistanceKm - b.summary.totalDistanceKm)
        .slice(0, 8);
    }
    return [...enriched]
      .sort((a, b) => b.voteCount - a.voteCount || a.summary.totalCost - b.summary.totalCost)
      .slice(0, 10);
  }, [enriched, tab]);

  return (
    <main className="max-w-[1000px] mx-auto px-5 sm:px-8 py-8 min-h-[68vh] view-enter space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-dashed border-[#1E4D3B]/25 pb-5">
        <div>
          <span className="font-mono text-[10.5px] tracking-[0.16em] text-[#B84A39] uppercase">
            ROUTE RANKINGS //
          </span>
          <h1 className="mt-1 text-[28px] font-black text-[#1E4D3B] font-serif-cn flex items-center gap-2">
            <Award className="w-6 h-6 text-[#B84A39]" /> 人气榜单 & 路线 PK
          </h1>
          <p className="text-[13px] text-[#5C6B63] mt-1">
            仅按本设备本地投票与真实里程/花费排序（示例数据模式，未接入全网票数）。
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[#ECE6D9] overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              ['hot', '本周最受欢迎'],
              ['budget', '学生党最低 Top 8'],
              ['couple', '情侣约会榜'],
              ['rainy', '雨天室内榜'],
            ] as Array<[RankTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tab === key ? 'bg-[#1E4D3B] text-white' : 'text-[#5C6B63] hover:text-[#1E4D3B]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {ranked.map((item, idx) => (
          <article
            key={item.route.id}
            className="rounded-2xl bg-white border border-[#1E4D3B]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <span
                className={`w-9 h-9 rounded-full font-mono text-[15px] font-black flex items-center justify-center shrink-0 ${
                  idx === 0
                    ? 'bg-[#B84A39] text-white'
                    : idx === 1
                    ? 'bg-[#C88A3E] text-white'
                    : idx === 2
                    ? 'bg-[#1E4D3B] text-white'
                    : 'bg-[#ECE6D9] text-[#1E4D3B]'
                }`}
              >
                {idx + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-[16px] font-bold text-[#1E2E28] truncate font-serif-cn">
                  {item.route.name}
                </h3>
                <p className="text-[12px] text-[#5E6B64] mt-0.5 line-clamp-1">{item.route.note}</p>
                <div className="mt-1.5 text-[11.5px] font-semibold text-[#1E4D3B] tabular-nums">
                  {item.summary.totalDistanceKm} km · 约 {item.summary.durationText} · 预计 ¥{item.summary.totalCost} · {item.route.area}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleVote(item.route.id)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#FAF6EE] hover:bg-[#B84A39]/12 border border-[#1E4D3B]/15 text-[#B84A39] text-[12px] font-semibold cursor-pointer tabular-nums"
              >
                <ThumbsUp className="w-3.5 h-3.5" /> {item.voteCount}
              </button>
              <button
                type="button"
                onClick={() => onImportPreset(item.preset)}
                className="px-4 py-2 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap"
              >
                一键去走 →
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
};

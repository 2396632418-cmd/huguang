import React, { useMemo, useState } from 'react';
import { ChevronLeft, Copy, Footprints, ThumbsUp, TrainFront } from 'lucide-react';
import { planMetroLeg } from '../data/metroStations';
import { RouteStop } from '../types';
import { formatDuration } from '../utils/geo';
import { ItineraryTimeline } from '../utils/itinerary';

interface ShareVotePageProps {
  routeId: string;
  routeTitle: string;
  stops: RouteStop[];
  timeline: ItineraryTimeline;
  onBack: () => void;
  onToast: (msg: string) => void;
}

const VOTE_KEY_PREFIX = 'huguang_share_votes_v1_';

interface VoteState {
  want: Record<string, number>;
  far: Record<string, number>;
  suggestions: string[];
}

function loadVotes(routeId: string): VoteState {
  try {
    const raw = localStorage.getItem(VOTE_KEY_PREFIX + routeId);
    return raw ? (JSON.parse(raw) as VoteState) : { want: {}, far: {}, suggestions: [] };
  } catch {
    return { want: {}, far: {}, suggestions: [] };
  }
}

export const ShareVotePage: React.FC<ShareVotePageProps> = ({
  routeId,
  routeTitle,
  stops,
  timeline,
  onBack,
  onToast,
}) => {
  const [votes, setVotes] = useState<VoteState>(() => loadVotes(routeId));
  const [suggestInput, setSuggestInput] = useState('');

  const persist = (next: VoteState) => {
    setVotes(next);
    try {
      localStorage.setItem(VOTE_KEY_PREFIX + routeId, JSON.stringify(next));
    } catch {
      // 忽略配额错误
    }
  };

  const handleVote = (uid: string, kind: 'want' | 'far') => {
    const next: VoteState = {
      want: { ...votes.want },
      far: { ...votes.far },
      suggestions: [...votes.suggestions],
    };
    if (kind === 'want') next.want[uid] = (next.want[uid] || 0) + 1;
    else next.far[uid] = (next.far[uid] || 0) + 1;
    persist(next);
    onToast(kind === 'want' ? '已投「想去」+1' : '已反馈「太远了」+1');
  };

  const handleSuggest = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = suggestInput.trim();
    if (!clean) return;
    persist({
      ...votes,
      suggestions: [clean, ...votes.suggestions].slice(0, 12),
    });
    setSuggestInput('');
    onToast('已提交替换提议，群里伙伴刷新即可查看');
  };

  const shareUrl = useMemo(() => window.location.href, []);
  const totalCost = Math.round(timeline.totalTicketCost + timeline.totalTransportCost);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1E2E28] pb-12">
      <div className="max-w-[560px] mx-auto px-4 pt-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#1E4D3B]/15 text-[12.5px] font-semibold text-[#1E4D3B] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> 返回地图
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                onToast('已复制群投票分享链接，快发微信群吧');
              } catch {
                onToast('请复制浏览器地址栏链接分享给朋友');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1E4D3B] text-white text-[12px] font-semibold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> 复制群投票链接
          </button>
        </div>

        {/* 抬头卡片 */}
        <div className="rounded-2xl bg-white border border-[#1E4D3B]/15 p-5 shadow-xs space-y-2">
          <span className="inline-block px-2 py-0.5 rounded bg-[#B84A39]/12 text-[#B84A39] text-[10.5px] font-bold">
            一起逛 · 免登录群投票
          </span>
          <h1 className="text-[22px] font-bold text-[#1E4D3B] font-serif-cn">{routeTitle}</h1>
          <div className="text-[12.5px] text-[#5E6B64] tabular-nums">
            共 {stops.length} 站 · {timeline.totalDistanceKm} km · 约 {formatDuration(timeline.totalMinutes)} · 预估 ¥{totalCost}
          </div>
        </div>

        {/* 站点投票时间轴 */}
        <div className="space-y-2.5">
          {timeline.entries.map((entry, idx) => {
            const { stop, segmentAfter: seg, arriveText, leaveText } = entry;
            const nextStop = timeline.entries[idx + 1]?.stop;
            const m = nextStop ? planMetroLeg(stop, nextStop) : null;
            const isMetro = Boolean(nextStop && seg && m && !m.sameStation && (seg.mode === 'metro' || seg.crossRiver));

            return (
              <div key={stop.uid} className="space-y-1.5">
                <div className="rounded-xl bg-white border border-[#1E4D3B]/14 p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#1E4D3B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-[15px] font-bold text-[#1E2E28] truncate">
                        {stop.name}
                      </span>
                    </div>
                    <div className="mt-1 pl-7 text-[11px] text-[#5E6B64] tabular-nums">
                      {arriveText}-{leaveText} · {stop.district} · {stop.cost > 0 ? `¥${stop.cost}` : '免费'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleVote(stop.uid, 'want')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EBF0E8] hover:bg-[#1E4D3B] text-[#1E4D3B] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer tabular-nums"
                    >
                      <ThumbsUp className="w-3 h-3" /> 想去 {votes.want[stop.uid] || 0}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote(stop.uid, 'far')}
                      className="px-2.5 py-1.5 rounded-full bg-[#FAF6EE] hover:bg-[#B84A39]/15 text-[#5E6B64] hover:text-[#B84A39] border border-[#1E4D3B]/12 text-[11px] font-medium transition-colors cursor-pointer tabular-nums"
                    >
                      太远了 {votes.far[stop.uid] || 0}
                    </button>
                  </div>
                </div>

                {seg && nextStop && (
                  <div className="pl-6 text-[11px] text-[#5E6B64] flex items-center gap-1.5">
                    {isMetro && m ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F5EFE2] text-[#1E2E28]">
                        <TrainFront className="w-3 h-3 text-[#1E4D3B]" />
                        {m.lineLabel} {m.fromStation} → {m.toStation}（坐 {m.stationCount} 站）· ¥{m.cost}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Footprints className="w-3 h-3 text-[#1E4D3B]" />
                        步行 {Math.round(seg.km * 1000)}m · 约 {seg.minutes} 分钟
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 底部「提议替换一站」 */}
        <div className="rounded-2xl bg-white border border-dashed border-[#1E4D3B]/30 p-4 space-y-2.5">
          <div className="text-[13px] font-bold text-[#1E4D3B]">提议替换一站</div>
          <form onSubmit={handleSuggest} className="flex gap-2">
            <input
              type="text"
              value={suggestInput}
              onChange={(e) => setSuggestInput(e.target.value)}
              placeholder="例如：把第 2 站换成静安寺喝咖啡"
              className="flex-1 rounded-lg bg-[#FAF7F0] border border-[#1E4D3B]/20 px-3 py-2 text-[12.5px] outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#B84A39] hover:bg-[#9E3E30] text-white text-[12.5px] font-semibold cursor-pointer shrink-0"
            >
              提交
            </button>
          </form>
          {votes.suggestions.length > 0 && (
            <ul className="space-y-1 pt-1">
              {votes.suggestions.map((text, i) => (
                <li key={i} className="text-[12px] text-[#4A554E] bg-[#FAF7F0] px-2.5 py-1.5 rounded-lg">
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

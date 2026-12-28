import React, { useMemo } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import { RECOMMENDED_ROUTES } from '../data/recommendedRoutes';
import { SEASONAL_TOPICS } from '../data/seasonalTopics';
import { PresetRoute } from '../types';
import { computeRouteSummary, getRouteCoverImage, toPresetRoute } from '../utils/routeMatcher';
import { PoiImage } from './PoiImage';

interface SpecialTopicPageProps {
  topicId: string;
  onBack: () => void;
  onImportPreset: (preset: PresetRoute) => void;
}

export const SpecialTopicPage: React.FC<SpecialTopicPageProps> = ({
  topicId,
  onBack,
  onImportPreset,
}) => {
  const topic = useMemo(
    () => SEASONAL_TOPICS.find((t) => t.id === topicId) || SEASONAL_TOPICS[0],
    [topicId]
  );

  const topicRoutes = useMemo(
    () =>
      topic.routeIds
        .map((id) => RECOMMENDED_ROUTES.find((r) => r.id === id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [topic]
  );

  return (
    <main className="max-w-[1120px] mx-auto px-5 sm:px-8 py-8 min-h-[68vh] view-enter space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#1E4D3B]/15 text-[12.5px] font-semibold text-[#1E4D3B] cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" /> 返回首页
      </button>

      <section className="rounded-2xl bg-[#FBF4E4] border border-[#B84A39]/35 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-[680px]">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-[#B84A39] text-white text-[11px] font-bold">
              {topic.badge}
            </span>
            <span className="font-mono text-[11.5px] text-[#8E6421]">{topic.period}</span>
          </div>
          <h1 className="text-[26px] sm:text-[30px] font-black text-[#1E4D3B] font-serif-cn">
            {topic.title}
          </h1>
          <p className="text-[13.5px] text-[#5E5448] leading-relaxed">{topic.subtitle}</p>
        </div>
        <div className="w-[82px] h-[82px] rounded-full border-[1.8px] border-[#B84A39]/75 text-[#B84A39] flex flex-col items-center justify-center -rotate-8 bg-[#FAF7F0]/80 shrink-0 text-[8px] font-bold tracking-wider">
          <span>{topic.stampText}</span>
          <span className="w-10 h-[1px] bg-[#B84A39]/40 my-1" />
          <span>SHANGHAI</span>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {topicRoutes.map((route) => {
          const summary = computeRouteSummary(route, ALL_POIS);
          const cover = getRouteCoverImage(route, ALL_POIS);
          const preset = toPresetRoute(route, ALL_POIS);
          return (
            <article
              key={route.id}
              className="bg-white rounded-2xl border border-[#1E4D3B]/15 overflow-hidden flex flex-col shadow-xs"
            >
              <div className="aspect-[16/10] overflow-hidden">
                <PoiImage src={cover} alt={route.name} category="landmark" className="w-full h-full" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-[16px] font-bold text-[#1E4D3B] font-serif-cn">
                    {route.name}
                  </h3>
                  <p className="mt-1 text-[12px] text-[#5E6B64] line-clamp-2">{route.note}</p>
                  <div className="mt-2 text-[11.5px] font-semibold text-[#B84A39] tabular-nums">
                    约 {summary.durationText} · {summary.totalDistanceKm} km · 预计 ¥{summary.totalCost}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onImportPreset(preset)}
                  className="w-full py-2 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  直接载入出发 →
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="rounded-2xl bg-white border border-dashed border-[#1E4D3B]/25 p-5 space-y-2">
        <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1E4D3B]">
          <Sparkles className="w-4 h-4 text-[#B84A39]" /> 专题出行提醒
        </div>
        <ul className="list-disc pl-5 space-y-1 text-[12.5px] text-[#5E6B64]">
          {topic.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>
    </main>
  );
};

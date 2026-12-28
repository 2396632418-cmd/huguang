import React, { useMemo, useState } from 'react';
import { Award, Compass, Stamp, X } from 'lucide-react';
import { PoiItem, RouteStop } from '../types';
import {
  getAchievements,
  getDistrictProgress,
  getExplorerTitle,
  PassportState,
} from '../utils/passport';
import { StampSvg } from './StampSvg';

interface PassportModalProps {
  open: boolean;
  onClose: () => void;
  passport: PassportState;
  allPois: PoiItem[];
  currentStops: RouteStop[];
  currentDistanceKm: number;
  currentCost: number;
}

const STAMP_COLORS = ['#1E4D3B', '#B84A39', '#2B4C7E'];

export const PassportModal: React.FC<PassportModalProps> = ({
  open,
  onClose,
  passport,
  allPois,
  currentStops,
  currentDistanceKm,
  currentCost,
}) => {
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');

  const builtInPois = useMemo(() => allPois.filter((p) => !p.isCustom), [allPois]);
  const stampedSet = useMemo(() => new Set(passport.stampedPoiIds), [passport.stampedPoiIds]);

  const districtStats = useMemo(
    () => getDistrictProgress(allPois, passport.stampedPoiIds),
    [allPois, passport.stampedPoiIds]
  );

  const explorer = useMemo(
    () => getExplorerTitle(passport.stampedPoiIds.length),
    [passport.stampedPoiIds.length]
  );

  const achievements = useMemo(
    () => getAchievements(passport, currentStops, currentDistanceKm, currentCost, allPois),
    [passport, currentStops, currentDistanceKm, currentCost, allPois]
  );

  const displayPois = useMemo(() => {
    const base =
      selectedDistrict === 'ALL'
        ? builtInPois
        : builtInPois.filter((p) => p.district === selectedDistrict);
    // 已点亮的印章排在前面
    const unlocked = base.filter((p) => stampedSet.has(p.id));
    const locked = base.filter((p) => !stampedSet.has(p.id));
    return [...unlocked, ...locked].slice(0, selectedDistrict === 'ALL' ? 24 : 60);
  }, [builtInPois, selectedDistrict, stampedSet]);

  if (!open) return null;

  const unlockedAchCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C2420]/62 backdrop-blur-sm backdrop-enter"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] max-h-[88vh] flex flex-col rounded-2xl bg-[#FAF7F0] border-2 border-[#1E4D3B] shadow-[0_22px_56px_rgba(30,77,59,0.28)] overflow-hidden card-pop-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部护照抬头 */}
        <div className="shrink-0 px-5 py-4 bg-[#1E4D3B] text-[#FAF7F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F0]/14 border border-[#FAF7F0]/28 flex items-center justify-center shrink-0">
              <Stamp className="w-5 h-5 text-[#E8C98D]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[17px] font-bold font-serif-cn tracking-wide">
                  上海 16 区城市漫游护照
                </h3>
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#C89B54] text-[#1F2924]">
                  {explorer.title}
                </span>
              </div>
              <p className="text-[11px] text-[#DCE6E0] mt-0.5 truncate">{explorer.nextHint}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="关闭护照"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 可滚动内容区 */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-5">
          {/* 顶部三栏总览 */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white border border-[#1E4D3B]/20 p-3 text-center">
              <div className="text-[10.5px] text-[#5C6B63]">已解锁地标章</div>
              <div className="mt-1 text-[18px] font-bold text-[#1E4D3B] tabular-nums">
                {passport.stampedPoiIds.length}
                <span className="text-[11.5px] font-medium text-[#7A8780]"> / {builtInPois.length}</span>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#1E4D3B]/20 p-3 text-center">
              <div className="text-[10.5px] text-[#5C6B63]">累计漫游里程</div>
              <div className="mt-1 text-[18px] font-bold text-[#1F2924] tabular-nums">
                {passport.totalKm.toFixed(1)}
                <span className="text-[11.5px] font-medium text-[#7A8780]"> km</span>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#1E4D3B]/20 p-3 text-center">
              <div className="text-[10.5px] text-[#5C6B63]">隐藏成就徽章</div>
              <div className="mt-1 text-[18px] font-bold text-[#B84A39] tabular-nums">
                {unlockedAchCount}
                <span className="text-[11.5px] font-medium text-[#7A8780]"> / {achievements.length}</span>
              </div>
            </div>
          </div>

          {/* 隐藏彩蛋成就徽章墙 */}
          <section>
            <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#1E4D3B] mb-2.5">
              <Award className="w-4 h-4 text-[#C89B54]" />
              <span>隐藏彩蛋成就</span>
              <span className="text-[10.5px] font-normal text-[#5C6B63]">（满足条件自动点亮）</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {achievements.map((ach) => (
                <div
                  key={ach.id}
                  className={`rounded-xl border p-2.5 text-center transition-all ${
                    ach.unlocked
                      ? 'bg-[#FFFDF7] border-[#C89B54] shadow-sm'
                      : 'bg-[#F0ECE2]/70 border-dashed border-[#1E4D3B]/25 opacity-65 grayscale-[0.4]'
                  }`}
                >
                  <div className="text-[20px] leading-none">{ach.emoji}</div>
                  <div
                    className={`mt-1.5 text-[12px] font-bold ${
                      ach.unlocked ? 'text-[#1E4D3B]' : 'text-[#5C6B63]'
                    }`}
                  >
                    {ach.name}
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-[#6B7770] leading-snug">{ach.desc}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 16 区进度条网格 */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#1E4D3B]">
                <Compass className="w-4 h-4" />
                <span>上海 16 区收集进度</span>
              </div>
              {selectedDistrict !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedDistrict('ALL')}
                  className="text-[11px] font-medium text-[#1E4D3B] hover:underline cursor-pointer"
                >
                  查看全部区域
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {districtStats.map((d) => {
                const active = selectedDistrict === d.district;
                return (
                  <button
                    key={d.district}
                    type="button"
                    onClick={() =>
                      setSelectedDistrict((prev) => (prev === d.district ? 'ALL' : d.district))
                    }
                    className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#1E4D3B] border-[#1E4D3B] text-[#FAF7F0] shadow-sm'
                        : 'bg-white border-[#1E4D3B]/18 text-[#1F2924] hover:border-[#1E4D3B]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11.5px] font-semibold">
                      <span>{d.district}</span>
                      <span
                        className={`text-[10.5px] tabular-nums ${
                          active ? 'text-[#DCE6E0]' : 'text-[#5C6B63]'
                        }`}
                      >
                        {d.unlocked}/{d.total}
                      </span>
                    </div>
                    <div
                      className={`mt-1.5 h-1.5 rounded-full overflow-hidden ${
                        active ? 'bg-white/25' : 'bg-[#E8F0EC]'
                      }`}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${d.percent}%`,
                          backgroundColor: active ? '#E8C98D' : '#1E4D3B',
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 印章图鉴预览区 */}
          <section className="rounded-2xl bg-[#F3EDE0] border-[1.5px] border-dashed border-[#1E4D3B]/35 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-bold text-[#1E4D3B]">
                {selectedDistrict === 'ALL' ? '全部地标印章墙（精选预览）' : `${selectedDistrict} · 印章墙`}
              </span>
              <span className="text-[10.5px] text-[#5C6B63]">
                实色 = 已盖章 · 灰框 = 待解锁
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {displayPois.map((poi, idx) => {
                const isStamped = stampedSet.has(poi.id);
                const ts = passport.stampedAt[poi.id];
                const d = ts ? new Date(ts) : null;
                const dateText = d
                  ? `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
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
                    size={72}
                    inkOverride={STAMP_COLORS[idx % STAMP_COLORS.length]}
                    variant={(idx % 3) as 0 | 1 | 2}
                  />
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

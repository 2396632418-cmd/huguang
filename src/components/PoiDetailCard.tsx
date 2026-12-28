import React, { useEffect, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Heart,
  Minus,
  Navigation,
  Plus,
  Sparkles,
  Ticket,
  Timer,
  X,
} from 'lucide-react';
import { CATEGORY_META, PoiItem } from '../types';
import { requiresReservation } from '../utils/alerts';
import { buildSinglePoiLinks } from '../utils/mapLinks';
import { buildAmapNavUrl } from '../utils/openAmap';
import {
  addCustomPitfallTag,
  getBasePitfallTags,
  loadCustomPitfallsMap,
} from '../utils/pitfalls';
import {
  addLocalTipForPoi,
  getLocalTipsForPoi,
  LocalTipItem,
  toggleLikeLocalTip,
} from '../utils/localTips';
import { PoiImage } from './PoiImage';

interface PoiDetailCardProps {
  poi: PoiItem | null;
  inRoute: boolean;
  isFavorite: boolean;
  onClose: () => void;
  onAddToRoute: (poi: PoiItem) => void;
  onRemoveFromRoute: (poiId: string) => void;
  onToggleFavorite: (poiId: string) => void;
}

export const PoiDetailCard: React.FC<PoiDetailCardProps> = ({
  poi,
  inRoute,
  isFavorite,
  onClose,
  onAddToRoute,
  onRemoveFromRoute,
  onToggleFavorite,
}) => {
  const [showGoMenu, setShowGoMenu] = useState(false);
  const [tips, setTips] = useState<LocalTipItem[]>([]);
  const [tipInput, setTipInput] = useState('');
  const [pitfallMap, setPitfallMap] = useState<Record<string, string[]>>(() => loadCustomPitfallsMap());
  const [addingPitfall, setAddingPitfall] = useState(false);
  const [pitfallInput, setPitfallInput] = useState('');

  useEffect(() => {
    setShowGoMenu(false);
    setTipInput('');
    if (poi) {
      setTips(getLocalTipsForPoi(poi));
    } else {
      setTips([]);
    }
  }, [poi?.id]);

  if (!poi) return null;

  const handleAddTip = (e: React.FormEvent) => {
    e.preventDefault();
    const added = addLocalTipForPoi(poi.id, tipInput);
    if (!added) return;
    setTips((prev) => [added, ...prev]);
    setTipInput('');
  };

  const handleToggleLike = (tipId: string) => {
    const res = toggleLikeLocalTip(tipId);
    setTips((prev) =>
      prev.map((t) =>
        t.id === tipId ? { ...t, likedByMe: res.likedByMe, likes: t.likes + res.delta } : t
      )
    );
  };

  const meta = poi.isCustom ? CATEGORY_META.custom : CATEGORY_META[poi.category];
  const links = buildSinglePoiLinks(poi.name, poi.lat, poi.lng);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end sm:pr-6 pointer-events-auto bg-[#2C2926]/20 sm:bg-transparent backdrop-enter"
      onClick={onClose}
    >
      <article
        className="w-full sm:w-[376px] max-h-[86vh] overflow-y-auto custom-scroll rounded-t-[26px] sm:rounded-[22px] bg-[#FAF7F0]/96 backdrop-blur-xl shadow-[0_20px_50px_rgba(30,77,59,0.2)] border-[1.5px] border-[#1E4D3B] relative card-pop-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 手机端下滑提示把手 */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#C9C1B5]" />
        </div>

        {/* 顶部圆角封面图（骨架屏淡入 + 失败自动降级） */}
        <div className="relative h-[192px] aspect-[16/9] mx-2.5 mt-1 sm:mt-2.5 rounded-[20px] overflow-hidden">
          <PoiImage
            src={poi.imageUrl}
            alt={poi.name}
            category={poi.isCustom ? 'custom' : poi.category}
            priority
            className="w-full h-full"
            iconClassName="w-11 h-11 text-white/90"
          />

          {/* 左上角分类色徽章与行政区标签 */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full text-white shadow-sm backdrop-blur-sm"
              style={{ backgroundColor: meta.color }}
            >
              {meta.label}
            </span>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#2C2C2C]/55 text-white backdrop-blur-md">
              {poi.district}
            </span>
          </div>

          {/* 右上角关闭与收藏 */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(poi.id)}
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-[#B85A4A] text-white'
                  : 'bg-[#FAF7F1]/85 text-[#4A453F] hover:bg-white'
              }`}
              title={isFavorite ? '取消收藏' : '收藏'}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#FAF7F1]/85 text-[#4A453F] hover:bg-white flex items-center justify-center backdrop-blur-md cursor-pointer"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 卡片主体内容 */}
        <div className="px-5 pt-4 pb-5">
          {/* 标题与需预约提醒 */}
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[22px] font-bold text-[#2C2C2C] font-serif-cn leading-tight">
              {poi.name}
            </h3>
            {requiresReservation(poi) && (
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#B84A39]/12 text-[#B84A39] border border-[#B84A39]/30">
                需预约
              </span>
            )}
          </div>

          {/* 15~22字人话短评 */}
          {poi.shortComment && (
            <p className="mt-2 px-3 py-1.5 rounded-xl bg-[#F4EEE1] border-l-[3px] border-[#B84A39] text-[12.5px] font-semibold text-[#1F2924] leading-snug">
              {poi.shortComment}
            </p>
          )}

          {/* 3 条亮点小标签 */}
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {poi.highlights.map((hl) => (
              <span
                key={hl}
                className="text-[11px] font-medium px-2.5 py-0.5 rounded-full"
                style={{ color: meta.color, backgroundColor: meta.bgSoft }}
              >
                {hl}
              </span>
            ))}
          </div>

          {/* 避坑标记 + 「+ 补充避坑」轻量入口 */}
          {(() => {
            const baseTags = getBasePitfallTags(poi);
            const userTags = pitfallMap[poi.id] || [];
            return (
              <div className="mt-3 flex items-center flex-wrap gap-1.5">
                {baseTags.map((tag) => (
                  <span
                    key={tag}
                    className="bg-[#B84A39]/10 text-[#B84A39] text-[11px] px-1.5 py-0.5 rounded font-medium"
                  >
                    {tag}
                  </span>
                ))}
                {userTags.map((tag) => (
                  <span
                    key={`u-${tag}`}
                    className="bg-[#B84A39]/10 text-[#B84A39] border border-[#B84A39]/25 text-[11px] px-1.5 py-0.5 rounded font-medium"
                  >
                    {tag} · 本地补充
                  </span>
                ))}
                {!addingPitfall ? (
                  <button
                    type="button"
                    onClick={() => setAddingPitfall(true)}
                    className="text-[11px] text-[#5C6B63] hover:text-[#B84A39] px-1.5 py-0.5 cursor-pointer"
                  >
                    + 补充避坑
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!pitfallInput.trim()) return;
                      setPitfallMap(addCustomPitfallTag(poi.id, pitfallInput));
                      setPitfallInput('');
                      setAddingPitfall(false);
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    <input
                      type="text"
                      value={pitfallInput}
                      onChange={(e) => setPitfallInput(e.target.value)}
                      placeholder="如：周一闭馆"
                      maxLength={18}
                      autoFocus
                      className="w-28 rounded bg-white border border-[#B84A39]/35 px-1.5 py-0.5 text-[11px] outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-0.5 rounded bg-[#B84A39] text-white text-[10.5px] font-semibold cursor-pointer"
                    >
                      保存
                    </button>
                  </form>
                )}
              </div>
            );
          })()}

          {/* 2×2 实用信息网格 */}
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="rounded-2xl bg-[#FFFDF9]/90 border border-white p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-[#7D766D]">
                <Ticket className="w-3.5 h-3.5" style={{ color: meta.color }} />
                门票花费
              </div>
              <div className="mt-1 text-[12.5px] font-semibold text-[#2C2C2C] leading-snug">
                {poi.priceText}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9]/90 border border-white p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-[#7D766D]">
                <Clock className="w-3.5 h-3.5 text-[#5F7A61]" />
                开放时间
              </div>
              <div className="mt-1 text-[12px] font-semibold text-[#2C2C2C] leading-snug">
                {poi.openHours}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9]/90 border border-white p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-[#7D766D]">
                <Timer className="w-3.5 h-3.5 text-[#5B7C99]" />
                预计游览
              </div>
              <div className="mt-1 text-[12.5px] font-semibold text-[#2C2C2C] leading-snug">
                {poi.estimatedDuration}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9]/90 border border-white p-3">
              <div className="flex items-center gap-1 text-[10.5px] text-[#7D766D]">
                <Sparkles className="w-3.5 h-3.5 text-[#D9824C]" />
                推荐时间
              </div>
              <div className="mt-1 text-[12px] font-semibold text-[#2C2C2C] leading-snug">
                {poi.bestTime}
              </div>
            </div>
          </div>

          {/* 吸引点详情文案 */}
          <p className="mt-4 text-[13px] text-[#45403A] leading-relaxed">{poi.description}</p>

          {/* 本地人暗号（微点评便签） */}
          <div className="mt-4 rounded-2xl bg-[#F6F2E8] border-[1.5px] border-dashed border-[#1E4D3B]/35 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold text-[#1E4D3B] tracking-wide">
                📌 本地人暗号
              </span>
              <span className="text-[10px] text-[#5C6B63]">精炼避坑 · 限25字</span>
            </div>

            <div className="space-y-2">
              {tips.map((tip) => (
                <div
                  key={tip.id}
                  style={{ transform: `rotate(${tip.tiltDeg}deg)` }}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFDF8] border border-[#1E4D3B]/20 px-2.5 py-1.5 shadow-[0_2px_6px_rgba(30,77,59,0.06)] transition-transform hover:rotate-0"
                >
                  <p className="text-[11.5px] text-[#1F2924] leading-snug min-w-0">
                    {tip.isUser && (
                      <span className="mr-1 text-[9.5px] font-bold px-1 py-0.2 rounded bg-[#C89B54]/20 text-[#8A6728]">
                        我
                      </span>
                    )}
                    {tip.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleToggleLike(tip.id)}
                    className={`shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer tabular-nums ${
                      tip.likedByMe
                        ? 'bg-[#1E4D3B] border-[#1E4D3B] text-[#FAF7F0]'
                        : 'bg-[#FAF7F0] border-[#1E4D3B]/25 text-[#4F5E56] hover:border-[#1E4D3B]'
                    }`}
                  >
                    👍 {tip.likes}
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddTip} className="flex items-center gap-1.5 pt-0.5">
              <input
                type="text"
                maxLength={25}
                value={tipInput}
                onChange={(e) => setTipInput(e.target.value)}
                placeholder="写一句你的避坑暗号（限25字）"
                className="flex-1 min-w-0 rounded-full bg-white border border-[#1E4D3B]/25 px-3 py-1.5 text-[11px] text-[#1F2924] placeholder:text-[#8E9690] outline-none focus:border-[#1E4D3B]"
              />
              <button
                type="submit"
                disabled={!tipInput.trim()}
                className="shrink-0 px-3 py-1.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[11px] font-semibold hover:bg-[#173D2F] disabled:opacity-40 cursor-pointer"
              >
                贴上去
              </button>
            </form>
          </div>

          {/* 「去这里」外部地图展开菜单 */}
          {showGoMenu && (
            <div className="mt-4 rounded-2xl bg-[#FFFDF9] border border-[#E6DFD3] p-3 space-y-2">
              <div className="text-[11px] font-medium text-[#6D665D]">
                唤起外部地图前往「{poi.name}」（坐标已精准纠偏）：
              </div>
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={links.amapWeb}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 py-2 rounded-xl bg-[#2C2C2C] text-white text-[11.5px] font-medium hover:opacity-90"
                >
                  高德 <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={links.baiduWeb}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 py-2 rounded-xl bg-[#5F7A61] text-white text-[11.5px] font-medium hover:opacity-90"
                >
                  百度 <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={links.appleMaps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 py-2 rounded-xl bg-[#EDE7DC] text-[#2C2C2C] text-[11.5px] font-medium hover:bg-[#E0D8CB]"
                >
                  苹果 <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          )}

          {/* 底部双主操作按钮 */}
          <div className="mt-4 flex items-center gap-2.5">
            {inRoute ? (
              <button
                type="button"
                onClick={() => onRemoveFromRoute(poi.id)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#EFEAE0] text-[#B85A4A] text-[13px] font-semibold hover:bg-[#E5DCD0] transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                从路线移除
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddToRoute(poi)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-full text-white text-[13px] font-semibold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                style={{ backgroundColor: meta.color }}
              >
                <Plus className="w-4 h-4" />
                加入当前路线
              </button>
            )}

            <a
              href={buildAmapNavUrl(poi.name, poi.lat, poi.lng, 'walk')}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-full bg-[#E8F0EC] border border-[#1E4D3B]/45 text-[#1E4D3B] text-[12.5px] font-bold hover:bg-[#1E4D3B] hover:text-[#FAF7F0] transition-colors shrink-0"
              title="一键打开高德地图导航"
            >
              ↗ 高德
            </a>

            <button
              type="button"
              onClick={() => setShowGoMenu((v) => !v)}
              className="flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[12.5px] font-semibold hover:bg-[#173D2F] transition-colors cursor-pointer shrink-0"
            >
              <Navigation className="w-3.5 h-3.5" />
              更多
            </button>
          </div>
        </div>
      </article>
    </div>
  );
};

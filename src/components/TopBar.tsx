import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Check,
  Compass,
  Dices,
  Flag,
  Footprints,
  Landmark,
  Leaf,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Sunset,
  Ticket,
  Trees,
  Umbrella,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  CUSTOM_KIND_META,
  MAIN_CATEGORIES,
  MOOD_PRESETS,
  MoodKey,
  PoiCategory,
  PoiItem,
} from '../types';
import { GeocodeResult, searchShanghaiAddress } from '../utils/geocode';

const MOOD_ICONS: Record<MoodKey, React.FC<{ className?: string }>> = {
  rainy: Umbrella,
  solo: Leaf,
  sunset: Sunset,
  free: Ticket,
  bike: Bike,
  guests: Compass,
};

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  allPois: PoiItem[];
  selectedCategories: PoiCategory[];
  onToggleCategory: (cat: PoiCategory) => void;
  onSelectAllCategories: () => void;
  activeMood: MoodKey | null;
  onToggleMood: (mood: MoodKey) => void;
  districts: string[];
  activeDistrict: string;
  onDistrictChange: (district: string) => void;
  onResetFilters: () => void;
  onGoHome: () => void;
  onOpenAiPreview: () => void;
  onOpenBlindBox: () => void;
  onSelectCuratedPoi: (poi: PoiItem) => void;
  onQuickAddPoi: (poi: PoiItem, role: 'append' | 'start') => void;
  onQuickAddGeocode: (result: GeocodeResult, role: 'append' | 'start') => void;
  totalCount: number;
  filteredCount: number;
  hideMobileFilters?: boolean;
  onOpenAuth?: () => void;
  authLabel?: string;
}

const CATEGORY_ICON: Record<PoiCategory, React.ReactNode> = {
  landmark: <Landmark className="w-3.5 h-3.5" />,
  park: <Trees className="w-3.5 h-3.5" />,
  shopping: <ShoppingBag className="w-3.5 h-3.5" />,
  citywalk: <Footprints className="w-3.5 h-3.5" />,
  cafe: <Sparkles className="w-3.5 h-3.5" />,
};

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  allPois,
  selectedCategories,
  onToggleCategory,
  onSelectAllCategories,
  activeMood,
  onToggleMood,
  districts,
  activeDistrict,
  onDistrictChange,
  onResetFilters,
  onGoHome,
  onOpenAiPreview,
  onOpenBlindBox,
  onSelectCuratedPoi,
  onQuickAddPoi,
  onQuickAddGeocode,
  totalCount,
  filteredCount,
  hideMobileFilters = false,
  onOpenAuth,
  authLabel,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoResults, setGeoResults] = useState<GeocodeResult[]>([]);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const isAllActive = selectedCategories.length === 0;
  const hasFilter =
    selectedCategories.length > 0 ||
    activeMood !== null ||
    activeDistrict !== 'all' ||
    searchQuery.trim().length > 0;
  const singleCategoryColor =
    selectedCategories.length === 1 ? CATEGORY_META[selectedCategories[0]].color : '#C86D51';

  // 点击搜索框外部收起下拉
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // 防抖调用 Nominatim 上海范围地址搜索
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setGeoResults([]);
      setGeoLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setGeoLoading(true);
      try {
        const res = await searchShanghaiAddress(q, controller.signal);
        setGeoResults(res);
      } catch {
        // 取消请求或网络异常时忽略
      } finally {
        setGeoLoading(false);
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // 本地「沪逛精选地点」匹配结果
  const curatedMatches = (() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allPois
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q) ||
          p.highlights.some((h) => h.toLowerCase().includes(q))
      )
      .slice(0, 5);
  })();

  const showDropdown = dropdownOpen && searchQuery.trim().length >= 1;

  return (
    <header className="fixed top-0 left-0 right-0 z-30 pointer-events-none flex flex-col gap-1.5 bg-[#FAF7F0]/96 backdrop-blur-md border-b border-[#1E4D3B]/12 px-4 lg:h-[60px] lg:justify-center py-2 lg:py-0">
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-2.5 pointer-events-none">
        {/* 1. 品牌区（墨绿圆角方形 Logo + 沪逛 / HUGUANG 带小红点） */}
        <button
          type="button"
          onClick={onGoHome}
          title="返回沪逛封面首页"
          className="pointer-events-auto flex items-center gap-2 shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
        >
          <div className="w-8 h-8 rounded-[9px] bg-[#1E4D3B] text-[#FAF7F0] flex items-center justify-center shadow-xs relative">
            <Compass className="w-4 h-4" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#B84A39] border border-[#FAF7F0]" />
          </div>
          <div className="leading-none text-left">
            <div className="text-[15px] font-extrabold tracking-wide text-[#1E4D3B] font-serif-cn">沪逛</div>
            <div className="text-[8px] tracking-[0.22em] text-[#6B756F] font-semibold uppercase mt-0.5">
              HUGUANG
            </div>
          </div>
        </button>

        {/* 2. 搜索框（浅米白圆角胶囊） */}
        <div
          ref={searchBoxRef}
          className="relative z-50 pointer-events-auto flex-1 min-w-[170px] max-w-[260px]"
        >
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F3EFE6] border border-[#1E4D3B]/12 focus-within:border-[#1E4D3B]/45 focus-within:bg-white transition-colors">
            <Search className="w-3.5 h-3.5 text-[#6B756F] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="搜索景点、商圈、地铁站"
              className="w-full bg-transparent text-[12.5px] text-[#2C3531] placeholder:text-[#8E9490] outline-none"
            />
            {geoLoading ? (
              <Loader2 className="w-3.5 h-3.5 text-[#C86D51] animate-spin shrink-0" />
            ) : searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setGeoResults([]);
                }}
                className="text-[#767068] hover:text-[#2C2C2C] p-0.5 rounded-full cursor-pointer"
                aria-label="清空搜索"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {/* 搜索下拉分组面板 */}
          {showDropdown && (
            <div className="absolute z-[60] left-0 right-0 sm:w-[340px] top-[calc(100%+8px)] rounded-3xl glass-panel p-2.5 shadow-2xl max-h-[62vh] overflow-y-auto custom-scroll space-y-2.5 card-pop-enter">
              {/* 分组 1：沪逛精选地点 */}
              <div>
                <div className="px-2 py-1 text-[10.5px] font-semibold tracking-wider text-[#8A8278] uppercase">
                  沪逛精选地点 ({curatedMatches.length})
                </div>
                {curatedMatches.length === 0 ? (
                  <div className="px-2 py-1.5 text-[11.5px] text-[#9A938A]">
                    精选库中暂无完全匹配（共 {totalCount} 处），看看下方任意地址搜索 ↓
                  </div>
                ) : (
                  <div className="space-y-1">
                    {curatedMatches.map((poi) => {
                      const meta = poi.isCustom ? CATEGORY_META.custom : CATEGORY_META[poi.category];
                      return (
                        <div
                          key={poi.id}
                          className="rounded-2xl px-2.5 py-2 hover:bg-[#FFFDF9]/90 flex items-center justify-between gap-2 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCuratedPoi(poi);
                              setDropdownOpen(false);
                            }}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: meta.color }}
                              />
                              <span className="text-[12.5px] font-semibold text-[#2C2C2C] truncate">
                                {poi.name}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-[#837B72] pl-3.5 truncate">
                              {poi.district} · {poi.isCustom ? '已保存自定义点' : meta.shortLabel}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAddPoi(poi, 'start');
                                setDropdownOpen(false);
                              }}
                              className="px-2 py-1 rounded-full text-[10.5px] font-medium bg-[#EFEAE0] text-[#4A453F] hover:bg-[#E2DBD0] cursor-pointer inline-flex items-center gap-0.5"
                              title="设为路线起点"
                            >
                              <Flag className="w-2.5 h-2.5" /> 起点
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAddPoi(poi, 'append');
                                setDropdownOpen(false);
                              }}
                              className="px-2 py-1 rounded-full text-[10.5px] font-medium text-white cursor-pointer inline-flex items-center gap-0.5"
                              style={{ backgroundColor: meta.color }}
                            >
                              <Plus className="w-2.5 h-2.5" /> 加入
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="border-t border-[#EAE2D6]" />

              {/* 分组 2：自定义地址（OpenStreetMap Nominatim 实时检索） */}
              <div>
                <div className="px-2 py-1 flex items-center justify-between text-[10.5px] font-semibold tracking-wider text-[#5B544C] uppercase">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#3D3D3D]" />
                    自定义地址（上海全城检索）
                  </span>
                  {geoLoading && <span className="text-[10px] font-normal text-[#C86D51]">搜索中…</span>}
                </div>

                {searchQuery.trim().length < 2 ? (
                  <div className="px-2 py-1.5 text-[11px] text-[#9A938A]">
                    再多输入一个字即可检索酒店、餐厅、地铁站或任意街道…
                  </div>
                ) : !geoLoading && geoResults.length === 0 ? (
                  <div className="px-2 py-1.5 text-[11px] text-[#9A938A]">
                    未搜到匹配地址，也可直接开启底部「点图加点」或在地图右键标记。
                  </div>
                ) : (
                  <div className="space-y-1">
                    {geoResults.map((res) => (
                      <div
                        key={res.id}
                        className="rounded-2xl px-2.5 py-2 hover:bg-[#FFFDF9]/90 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.2 rounded-full text-[9.5px] font-semibold bg-[#3D3D3D] text-white shrink-0">
                              {CUSTOM_KIND_META[res.suggestedKind].shortLabel}
                            </span>
                            <span className="text-[12.5px] font-semibold text-[#2C2C2C] truncate">
                              {res.name}
                            </span>
                          </div>
                          <div className="text-[10.5px] text-[#837B72] truncate mt-0.5">
                            {res.address}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onQuickAddGeocode(res, 'start');
                              setDropdownOpen(false);
                            }}
                            className="px-2 py-1 rounded-full text-[10.5px] font-medium bg-[#EFEAE0] text-[#3D3D3D] hover:bg-[#E2DBD0] cursor-pointer"
                            title="设为路线起点"
                          >
                            起点
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickAddGeocode(res, 'append');
                              setDropdownOpen(false);
                            }}
                            className="px-2 py-1 rounded-full text-[10.5px] font-medium bg-[#3D3D3D] text-white hover:bg-[#2C2C2C] cursor-pointer"
                          >
                            +加入
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 3. 分类筛选胶囊（5 个单排） */}
        <nav
          className={`pointer-events-auto items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-0.5 ${
            hideMobileFilters ? 'hidden lg:flex' : 'flex'
          }`}
          aria-label="场景分类多选"
        >
          <button
            type="button"
            onClick={onSelectAllCategories}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer border whitespace-nowrap ${
              isAllActive
                ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                : 'bg-white text-[#1E4D3B] border-[#1E4D3B]/20 hover:border-[#1E4D3B]'
            }`}
          >
            全部地点
          </button>
          {MAIN_CATEGORIES.map((key) => {
            const meta = CATEGORY_META[key];
            const active = selectedCategories.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleCategory(key)}
                className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                    : 'bg-white text-[#1E4D3B] border-[#1E4D3B]/20 hover:border-[#1E4D3B]'
                }`}
              >
                {active ? <Check className="w-3 h-3" strokeWidth={2.8} /> : CATEGORY_ICON[key]}
                <span>{meta.label}</span>
              </button>
            );
          })}
        </nav>

        {/* 4. 右侧功能区：盲盒路线 + / 登录注册 */}
        <div className="pointer-events-auto hidden md:flex items-center gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={onOpenBlindBox}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#1E4D3B] text-white text-[12px] font-semibold hover:bg-[#163A2C] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>盲盒路线 +</span>
          </button>
          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white border border-[#1E4D3B]/25 text-[#1E4D3B] text-[12px] font-medium hover:border-[#1E4D3B] transition-colors cursor-pointer whitespace-nowrap"
            >
              {authLabel || '登录/注册'}
            </button>
          )}
        </div>
      </div>

      {/* 第二行仅在移动端抽屉收起时展示（桌面端严格保持单行 60px） */}
      <div
        className={`items-center gap-1.5 overflow-x-auto no-scrollbar pointer-events-auto max-w-full lg:hidden ${
          hideMobileFilters ? 'hidden' : 'flex'
        }`}
      >
        {MOOD_PRESETS.map((mood) => {
          const active = activeMood === mood.key;
          const IconComp = MOOD_ICONS[mood.key];
          return (
            <button
              key={mood.key}
              type="button"
              onClick={() => onToggleMood(mood.key)}
              title={mood.desc}
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border ${
                active
                  ? 'bg-[#1E4D3B] text-white border-[#1E4D3B] shadow-sm'
                  : 'bg-[#FAF7F1]/88 backdrop-blur-md text-[#1E4D3B] border-[#1E4D3B]/25 hover:bg-white hover:border-[#1E4D3B]/55'
              }`}
            >
              <IconComp className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
              <span>{mood.label}</span>
            </button>
          );
        })}
        <span className="shrink-0 w-[1px] h-3.5 bg-[#C9C1B5]/70 mx-0.5" />
        {selectedCategories.length >= 2 && (
          <span className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#C86D51]/14 text-[#A94E35] border border-[#C86D51]/25 backdrop-blur-md tabular-nums">
            已选 {selectedCategories.length} 类 · 共 {filteredCount} 个地点
          </span>
        )}
        <button
          type="button"
          onClick={() => onDistrictChange('all')}
          className={`shrink-0 px-3 py-1 rounded-full text-[11.5px] font-medium transition-all cursor-pointer border ${
            activeDistrict === 'all'
              ? 'bg-[#3D3D3D] text-[#FFFDF9] border-[#3D3D3D] shadow-sm'
              : 'bg-[#FAF7F1]/80 backdrop-blur-md text-[#5B544C] border-white/75 hover:bg-white/90'
          }`}
        >
          全区 ({districts.length})
        </button>
        {districts.map((dist) => {
          const active = activeDistrict === dist;
          return (
            <button
              key={dist}
              type="button"
              onClick={() => onDistrictChange(active ? 'all' : dist)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-all cursor-pointer border ${
                active
                  ? 'text-[#FFFDF9] shadow-sm border-transparent'
                  : 'bg-[#FAF7F1]/78 backdrop-blur-md text-[#5B544C] border-white/75 hover:bg-white/90'
              }`}
              style={active ? { backgroundColor: singleCategoryColor } : undefined}
            >
              {dist}
            </button>
          );
        })}
        {hasFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium text-[#B85A4A] bg-[#FAF7F1]/88 backdrop-blur-md border border-[#B85A4A]/25 hover:bg-[#B85A4A]/10 cursor-pointer"
          >
            重置
          </button>
        )}
      </div>
    </header>
  );
};

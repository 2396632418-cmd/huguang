import React, { useMemo, useState } from 'react';
import { Heart, MapPin, Plus, ShieldCheck, ThumbsUp, Upload, X } from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import { PoiItem, PresetRoute } from '../types';
import { PoiImage } from './PoiImage';

export interface ForumPost {
  id: string;
  title: string;
  author: string;
  summary: string;
  area: string;
  scene: string;
  budgetPerPerson: number;
  stopNames: string[];
  photo?: string;
  likes: number;
  favs: number;
  createdAt: string;
  isUserPost?: boolean;
}

const FORUM_STORAGE_KEY = 'huguang_forum_posts_v1';
const FORUM_LIKED_KEY = 'huguang_forum_liked_v1';
const FORUM_FAVED_KEY = 'huguang_forum_faved_v1';

const SEED_POSTS: ForumPost[] = [
  {
    id: 'post-seed-1',
    title: '周六早 8 点半的武康路，几乎没有游客',
    author: '安福路常驻选手',
    summary: '趁咖啡店刚开门去买一杯热澳白，从五原路一路走到乌鲁木齐中路，光影打在老洋房上绝了。',
    area: '徐汇区',
    scene: '梧桐慢走',
    budgetPerPerson: 38,
    stopNames: ['武康大楼', '武康路 — 安福路', '五原路', '乌鲁木齐中路'],
    photo: '/images/citywalk/武康路 — 安福路.jpg',
    likes: 0,
    favs: 0,
    createdAt: '2026-12-26',
  },
  {
    id: 'post-seed-2',
    title: '学生党 40 元内逛吃虹口老建筑一下午',
    author: '山阴路散步侠',
    summary: '鲁迅公园喂完鸽子走去甜爱路，再去多伦路看老洋房，最后 1933 老场坊拍大片，全程免费。',
    area: '虹口区',
    scene: '出片打卡',
    budgetPerPerson: 32,
    stopNames: ['鲁迅公园', '甜爱路', '多伦路文化名人街', '1933老场坊'],
    photo: '/images/park/鲁迅公园.jpg',
    likes: 0,
    favs: 0,
    createdAt: '2026-12-25',
  },
  {
    id: 'post-seed-3',
    title: '雨天躲进徐家汇书院 + 商圈吃顿热锅',
    author: '徐汇打工人',
    summary: '下雨完全不影响周末幸福感，上午免费看书发呆，中午去港汇或美罗城吃顿寿喜烧，地铁直达不淋雨。',
    area: '徐汇区',
    scene: '雨天室内',
    budgetPerPerson: 88,
    stopNames: ['徐家汇书院', '徐家汇天主堂', '徐汇滨江（西岸自然艺术公园／滨江绿地）'],
    photo: '/images/landmark/徐家汇书院.jpg',
    likes: 0,
    favs: 0,
    createdAt: '2026-12-24',
  },
  {
    id: 'post-seed-4',
    title: '外滩蓝调时刻 + 轮渡 2 元过江看陆家嘴',
    author: '北外滩吹风队',
    summary: '不要只挤在南京东路口！傍晚坐 2 元轮渡过江到陆家嘴滨江，回头看万国建筑亮灯氛围拉满。',
    area: '黄浦区',
    scene: '约会夜景',
    budgetPerPerson: 165,
    stopNames: ['外滩', '陆家嘴滨江', '东方明珠'],
    photo: '/images/landmark/外滩.jpg',
    likes: 0,
    favs: 0,
    createdAt: '2026-12-23',
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface ForumPageProps {
  onImportPreset: (preset: PresetRoute) => void;
  onToast: (msg: string) => void;
}

type BudgetFilter = 'all' | 'under50' | 'under100' | 'treat';
type SortKey = 'likes' | 'favs';

export const ForumPage: React.FC<ForumPageProps> = ({ onImportPreset, onToast }) => {
  const [userPosts, setUserPosts] = useState<ForumPost[]>(() => loadJson(FORUM_STORAGE_KEY, []));
  const [likedIds, setLikedIds] = useState<string[]>(() => loadJson(FORUM_LIKED_KEY, []));
  const [favedIds, setFavedIds] = useState<string[]>(() => loadJson(FORUM_FAVED_KEY, []));

  const [areaFilter, setAreaFilter] = useState('全部');
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('likes');

  const [showPublish, setShowPublish] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [area, setArea] = useState('徐汇区');
  const [budget, setBudget] = useState('60');
  const [stopsInput, setStopsInput] = useState('武康大楼, 复兴公园');
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [confirmedOriginal, setConfirmedOriginal] = useState(false);

  const allPosts = useMemo(() => [...userPosts, ...SEED_POSTS], [userPosts]);

  const filteredPosts = useMemo(() => {
    const list = allPosts.filter((p) => {
      if (areaFilter !== '全部' && p.area !== areaFilter) return false;
      if (budgetFilter === 'under50' && p.budgetPerPerson > 50) return false;
      if (budgetFilter === 'under100' && p.budgetPerPerson > 100) return false;
      if (budgetFilter === 'treat' && p.budgetPerPerson <= 100) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.isUserPost && !b.isUserPost) return -1;
      if (!a.isUserPost && b.isUserPost) return 1;
      const aCount = sortBy === 'likes' ? a.likes + (likedIds.includes(a.id) ? 1 : 0) : a.favs + (favedIds.includes(a.id) ? 1 : 0);
      const bCount = sortBy === 'likes' ? b.likes + (likedIds.includes(b.id) ? 1 : 0) : b.favs + (favedIds.includes(b.id) ? 1 : 0);
      return bCount - aCount;
    });
  }, [allPosts, areaFilter, budgetFilter, sortBy, likedIds, favedIds]);

  const toggleLike = (id: string) => {
    const next = likedIds.includes(id) ? likedIds.filter((x) => x !== id) : [...likedIds, id];
    setLikedIds(next);
    localStorage.setItem(FORUM_LIKED_KEY, JSON.stringify(next));
  };

  const toggleFav = (id: string) => {
    const next = favedIds.includes(id) ? favedIds.filter((x) => x !== id) : [...favedIds, id];
    setFavedIds(next);
    localStorage.setItem(FORUM_FAVED_KEY, JSON.stringify(next));
    onToast(next.includes(id) ? '已收藏帖子' : '已取消收藏');
  };

  const handleImportPost = (post: ForumPost) => {
    const matchedIds = post.stopNames
      .map((name) => {
        const clean = name.trim().toLowerCase();
        const found: PoiItem | undefined = ALL_POIS.find(
          (p) => p.name.toLowerCase().includes(clean) || clean.includes(p.name.toLowerCase())
        );
        return found?.id;
      })
      .filter((id): id is string => Boolean(id));

    if (matchedIds.length === 0) {
      onToast('暂未匹配到内置景点坐标，已为你打开地图');
      window.location.hash = '#/map';
      return;
    }

    onImportPreset({
      id: post.id,
      title: post.title,
      subtitle: post.stopNames.join(' → '),
      description: post.summary,
      coverTag: post.scene,
      travelMode: 'walk',
      poiIds: matchedIds,
    });
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      onToast('请填写帖子标题和一句种草理由');
      return;
    }
    if (!confirmedOriginal) {
      onToast('请先勾选「原创内容与图片版权确认」');
      return;
    }
    const stopNames = stopsInput
      .split(/[,，、\s→]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const newPost: ForumPost = {
      id: `user-post-${Date.now()}`,
      title: title.trim(),
      author: '我（沪逛漫游者）',
      summary: summary.trim(),
      area,
      scene: '社区自荐',
      budgetPerPerson: Math.max(0, Number(budget) || 0),
      stopNames: stopNames.length > 0 ? stopNames : ['武康大楼', '复兴公园'],
      photo,
      likes: 1,
      favs: 0,
      createdAt: new Date().toISOString().slice(0, 10),
      isUserPost: true,
    };
    const next = [newPost, ...userPosts];
    setUserPosts(next);
    localStorage.setItem(FORUM_STORAGE_KEY, JSON.stringify(next));
    setTitle('');
    setSummary('');
    setPhoto(undefined);
    setConfirmedOriginal(false);
    setShowPublish(false);
    onToast('发布成功！帖子已出现在论坛列表中');
  };

  return (
    <main className="max-w-[1120px] mx-auto px-5 sm:px-8 py-8 min-h-[70vh] view-enter space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-dashed border-[#1E4D3B]/25 pb-5">
        <div>
          <span className="font-mono text-[10.5px] tracking-[0.16em] text-[#B84A39] uppercase">
            LOCAL FORUM //
          </span>
          <h1 className="mt-1 text-[28px] font-black text-[#1E4D3B] font-serif-cn">
            沪逛论坛 · 路线种草广场
          </h1>
          <p className="text-[13px] text-[#5C6B63] mt-1">
            看看本地人周末真实都在逛哪，喜欢的帖子一键导入为你的行程。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowPublish(true)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[13px] font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          发布我的路线
        </button>
      </div>

      {/* 筛选与排序栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['全部', '徐汇区', '黄浦区', '虹口区', '静安区', '浦东新区'].map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAreaFilter(a)}
              className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                areaFilter === a
                  ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                  : 'bg-white text-[#2C3531] border-[#1E4D3B]/15 hover:border-[#1E4D3B]'
              }`}
            >
              {a}
            </button>
          ))}
          <span className="w-[1px] h-4 bg-[#1E4D3B]/15 mx-0.5" />
          {(
            [
              ['all', '全部预算'],
              ['under50', '人均50以内'],
              ['under100', '人均100以内'],
              ['treat', '请客不心疼'],
            ] as Array<[BudgetFilter, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setBudgetFilter(k)}
              className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                budgetFilter === k
                  ? 'bg-[#B84A39] text-white border-[#B84A39]'
                  : 'bg-white text-[#5E6B64] border-[#1E4D3B]/15 hover:border-[#B84A39]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-0.5 rounded-full bg-[#ECE6D9] text-[11.5px]">
          <button
            type="button"
            onClick={() => setSortBy('likes')}
            className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
              sortBy === 'likes' ? 'bg-white text-[#1E4D3B]' : 'text-[#5C6B63]'
            }`}
          >
            按点赞
          </button>
          <button
            type="button"
            onClick={() => setSortBy('favs')}
            className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
              sortBy === 'favs' ? 'bg-white text-[#1E4D3B]' : 'text-[#5C6B63]'
            }`}
          >
            按收藏
          </button>
        </div>
      </div>

      {/* 帖子列表（含空筛选状态提示） */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#1E4D3B]/30 p-12 text-center space-y-3">
          <div className="text-[15px] font-bold text-[#1E4D3B]">当前筛选条件下暂无帖子</div>
          <p className="text-[12.5px] text-[#5C6B63]">
            可以放宽区域或预算条件，或者自己发布一条路线笔记。
          </p>
          <button
            type="button"
            onClick={() => {
              setAreaFilter('全部');
              setBudgetFilter('all');
            }}
            className="px-4 py-2 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12px] font-semibold cursor-pointer"
          >
            重置筛选
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredPosts.map((post) => {
          const liked = likedIds.includes(post.id);
          const faved = favedIds.includes(post.id);
          return (
            <article
              key={post.id}
              className="rounded-2xl bg-white border border-[#1E4D3B]/15 overflow-hidden shadow-xs flex flex-col justify-between"
            >
              <div>
                {post.photo && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#EFECE3]">
                    <PoiImage
                      src={post.photo}
                      alt={post.title}
                      category="citywalk"
                      className="w-full h-full"
                    />
                  </div>
                )}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B756F]">
                    <span className="inline-flex items-center gap-1.5 text-[#1E4D3B] font-semibold">
                      <MapPin className="w-3 h-3" /> {post.area} · {post.scene}
                      {!post.isUserPost && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EFECE3] text-[#6B6559] text-[9.5px] font-bold">
                          编辑精选 · 示例
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-[#B84A39] tabular-nums">
                      人均约 ¥{post.budgetPerPerson}
                    </span>
                  </div>
                  <h3 className="text-[17px] font-bold text-[#1E2E28] font-serif-cn">
                    {post.title}
                  </h3>
                  <p className="text-[12.5px] text-[#5E6B64] leading-relaxed">{post.summary}</p>
                  <div className="text-[11px] text-[#6B756F] bg-[#FAF7F0] rounded-lg px-2.5 py-1.5">
                    路线：{post.stopNames.join(' → ')}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#1E4D3B]/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer tabular-nums ${
                      liked ? 'bg-[#B84A39] text-white' : 'bg-[#FAF6EE] text-[#5E6B64]'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" /> {post.likes + (liked ? 1 : 0)}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFav(post.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer tabular-nums ${
                      faved ? 'bg-[#1E4D3B] text-white' : 'bg-[#FAF6EE] text-[#5E6B64]'
                    }`}
                  >
                    <Heart className={`w-3 h-3 ${faved ? 'fill-current' : ''}`} /> {post.favs + (faved ? 1 : 0)}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleImportPost(post)}
                  className="px-3.5 py-1.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  一键导入行程 →
                </button>
              </div>
            </article>
          );
        })}
      </div>
      )}

      {/* 发布路线弹窗（含原创确认与图片审核声明） */}
      {showPublish && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setShowPublish(false)}
        >
          <form
            onSubmit={handlePublish}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] rounded-2xl bg-[#FAF7F0] border-[1.5px] border-[#1E4D3B] p-6 shadow-2xl space-y-3.5 relative max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setShowPublish(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-black/5 text-[#5C6B63] cursor-pointer"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
            <h2 className="text-[20px] font-bold text-[#1E4D3B] font-serif-cn">发布我的沪逛路线</h2>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="标题（例如：周日不赶路的愚园路慢行）"
              className="w-full rounded-xl bg-white border border-[#1E4D3B]/20 px-3.5 py-2 text-[13px] outline-none"
            />
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="一句种草理由（说说为什么值得去第二次）"
              className="w-full rounded-xl bg-white border border-[#1E4D3B]/20 px-3.5 py-2 text-[13px] outline-none resize-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="rounded-xl bg-white border border-[#1E4D3B]/20 px-3 py-2 text-[12.5px] outline-none"
              >
                {['徐汇区', '黄浦区', '虹口区', '静安区', '浦东新区', '长宁区', '杨浦区'].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="人均预算(元)"
                className="rounded-xl bg-white border border-[#1E4D3B]/20 px-3 py-2 text-[12.5px] outline-none"
              />
            </div>
            <input
              type="text"
              value={stopsInput}
              onChange={(e) => setStopsInput(e.target.value)}
              placeholder="途径站点（用逗号隔开，如：武康大楼, 复兴公园）"
              className="w-full rounded-xl bg-white border border-[#1E4D3B]/20 px-3.5 py-2 text-[12.5px] outline-none"
            />
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#1E4D3B]/25 text-[12px] font-medium text-[#1E4D3B] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {photo ? '已选封面图（点击更换）' : '上传实拍照片（可选）'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setPhoto(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>

            <div className="rounded-xl bg-[#F3EFE6] px-3 py-2 text-[11px] text-[#5C6B63] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1E4D3B] shrink-0 mt-0.5" />
              <span>图片审核提示：请勿上传涉及侵权、隐私或不适内容，当前为前端演示版，发布内容保存在本地浏览器中。</span>
            </div>

            <label className="flex items-center gap-2 text-[12px] text-[#2C3531] cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedOriginal}
                onChange={(e) => setConfirmedOriginal(e.target.checked)}
                className="accent-[#1E4D3B]"
              />
              <span>我确认本帖文案与所上传照片为原创或已获授权</span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#1E4D3B] hover:bg-[#163A2C] text-white text-[13.5px] font-bold cursor-pointer"
            >
              立即发布
            </button>
          </form>
        </div>
      )}
    </main>
  );
};

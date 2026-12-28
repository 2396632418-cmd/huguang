import { PoiItem } from '../types';

const TIPS_STORAGE_KEY = 'huguang_local_tips_v1';
const LIKES_STORAGE_KEY = 'huguang_local_tip_likes_v1';

export interface LocalTipItem {
  id: string;
  text: string;
  likes: number;
  likedByMe?: boolean;
  isUser?: boolean;
  tiltDeg: number;
}

interface StoredTipsMap {
  [poiId: string]: Array<{ id: string; text: string; createdAt: number; tiltDeg: number }>;
}

interface StoredLikesMap {
  [tipId: string]: { extraLikes: number; likedByMe: boolean };
}

function loadStoredTips(): StoredTipsMap {
  try {
    const raw = localStorage.getItem(TIPS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredTipsMap) : {};
  } catch {
    return {};
  }
}

function saveStoredTips(data: StoredTipsMap) {
  try {
    localStorage.setItem(TIPS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 忽略存储限制
  }
}

function loadStoredLikes(): StoredLikesMap {
  try {
    const raw = localStorage.getItem(LIKES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredLikesMap) : {};
  } catch {
    return {};
  }
}

function saveStoredLikes(data: StoredLikesMap) {
  try {
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 忽略存储限制
  }
}

/** 按分类与 vibeTags 生成 1~2 条精炼实用预设暗号（<= 25字） */
function buildPresetTips(poi: PoiItem): Array<{ id: string; text: string; baseLikes: number; tiltDeg: number }> {
  const tags = poi.vibeTags || [];
  const tips: Array<{ id: string; text: string; baseLikes: number; tiltDeg: number }> = [];

  if (poi.category === 'park') {
    tips.push({
      id: `preset-${poi.id}-1`,
      text: tags.includes('人少清幽') ? '往里走50米草坪最安静' : '工作日上午阳光和空气最好',
      baseLikes: 12,
      tiltDeg: -1.4,
    });
    if (tags.includes('有长椅发呆')) {
      tips.push({
        id: `preset-${poi.id}-2`,
        text: '带杯冰美式找树荫长椅发呆绝配',
        baseLikes: 9,
        tiltDeg: 1.2,
      });
    }
  } else if (poi.category === 'landmark') {
    tips.push({
      id: `preset-${poi.id}-1`,
      text: tags.includes('落日出片') ? '日落前半小时到机位光线最绝' : '周二下午人最少，拍照不排队',
      baseLikes: 18,
      tiltDeg: -1.2,
    });
    if (/闭馆/.test(poi.openHours || '')) {
      tips.push({
        id: `preset-${poi.id}-2`,
        text: '留意周一闭馆，提前卡点入场',
        baseLikes: 14,
        tiltDeg: 1.3,
      });
    }
  } else if (poi.category === 'shopping') {
    tips.push({
      id: `preset-${poi.id}-1`,
      text: '3楼露台/连廊视角拍街景很出片',
      baseLikes: 15,
      tiltDeg: -1.1,
    });
    if (tags.includes('室内不怕下雨')) {
      tips.push({
        id: `preset-${poi.id}-2`,
        text: '下雨天躲这里连逛带吃超舒服',
        baseLikes: 8,
        tiltDeg: 1.4,
      });
    }
  } else if (poi.category === 'citywalk') {
    tips.push({
      id: `preset-${poi.id}-1`,
      text: '拐进旁边小支路，人少更有味道',
      baseLikes: 16,
      tiltDeg: -1.5,
    });
    if (tags.includes('落日出片')) {
      tips.push({
        id: `preset-${poi.id}-2`,
        text: '傍晚蓝调时刻散步吹风超浪漫',
        baseLikes: 11,
        tiltDeg: 1.1,
      });
    }
  } else {
    tips.push({
      id: `preset-${poi.id}-1`,
      text: '随手记下你的私藏避坑小贴士',
      baseLikes: 3,
      tiltDeg: -0.8,
    });
  }

  return tips.slice(0, 2);
}

export function getLocalTipsForPoi(poi: PoiItem): LocalTipItem[] {
  const likesMap = loadStoredLikes();
  const storedMap = loadStoredTips();

  const presets = buildPresetTips(poi).map((p) => {
    const ls = likesMap[p.id];
    return {
      id: p.id,
      text: p.text,
      likes: p.baseLikes + (ls?.extraLikes ?? 0),
      likedByMe: Boolean(ls?.likedByMe),
      isUser: false,
      tiltDeg: p.tiltDeg,
    };
  });

  const userTips = (storedMap[poi.id] || []).map((u) => {
    const ls = likesMap[u.id];
    return {
      id: u.id,
      text: u.text,
      likes: 1 + (ls?.extraLikes ?? 0),
      likedByMe: Boolean(ls?.likedByMe),
      isUser: true,
      tiltDeg: u.tiltDeg,
    };
  });

  return [...userTips, ...presets];
}

export function addLocalTipForPoi(poiId: string, rawText: string): LocalTipItem | null {
  const text = rawText.trim().slice(0, 25);
  if (!text) return null;
  const stored = loadStoredTips();
  const list = stored[poiId] || [];
  const tiltDeg = Number((((Date.now() % 5) - 2) * 0.9).toFixed(1));
  const entry = {
    id: `ut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    createdAt: Date.now(),
    tiltDeg,
  };
  stored[poiId] = [entry, ...list];
  saveStoredTips(stored);
  return {
    id: entry.id,
    text: entry.text,
    likes: 1,
    likedByMe: false,
    isUser: true,
    tiltDeg: entry.tiltDeg,
  };
}

export function toggleLikeLocalTip(tipId: string): { likedByMe: boolean; delta: number } {
  const map = loadStoredLikes();
  const curr = map[tipId] || { extraLikes: 0, likedByMe: false };
  const nextLiked = !curr.likedByMe;
  const delta = nextLiked ? 1 : -1;
  map[tipId] = {
    extraLikes: Math.max(0, curr.extraLikes + delta),
    likedByMe: nextLiked,
  };
  saveStoredLikes(map);
  return { likedByMe: nextLiked, delta };
}

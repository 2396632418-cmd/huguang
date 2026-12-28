import { AuthAdapter, PoiItem, SavedRoute, UserProfile } from '../types';

const STORAGE_KEYS = {
  ACTIVE_ROUTE: 'huguang_active_route_v2',
  SAVED_ROUTES: 'huguang_saved_routes_v2',
  FAVORITES: 'huguang_favorites_v2',
  CUSTOM_POIS: 'huguang_custom_pois_v1',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 隐私模式或空间已满时静默降级
  }
}

export function loadActiveRoute(): SavedRoute | null {
  return safeRead<SavedRoute | null>(STORAGE_KEYS.ACTIVE_ROUTE, null);
}

export function saveActiveRoute(route: SavedRoute): void {
  safeWrite(STORAGE_KEYS.ACTIVE_ROUTE, route);
}

export function loadSavedRoutes(): SavedRoute[] {
  return safeRead<SavedRoute[]>(STORAGE_KEYS.SAVED_ROUTES, []);
}

export function saveSavedRoutes(routes: SavedRoute[]): void {
  safeWrite(STORAGE_KEYS.SAVED_ROUTES, routes);
}

export function loadFavoriteIds(): string[] {
  return safeRead<string[]>(STORAGE_KEYS.FAVORITES, []);
}

export function saveFavoriteIds(ids: string[]): void {
  safeWrite(STORAGE_KEYS.FAVORITES, ids);
}

export function loadCustomPois(): PoiItem[] {
  return safeRead<PoiItem[]>(STORAGE_KEYS.CUSTOM_POIS, []);
}

export function saveCustomPois(pois: PoiItem[]): void {
  safeWrite(STORAGE_KEYS.CUSTOM_POIS, pois);
}

/** 预留游客模式默认适配器（后续可无缝替换为微信/手机号登录） */
export const guestAuthAdapter: AuthAdapter = {
  async getCurrentUser(): Promise<UserProfile> {
    return {
      id: 'guest-local',
      nickname: '沪逛漫游者（游客模式）',
      provider: 'guest',
    };
  },
  async signOut(): Promise<void> {},
};

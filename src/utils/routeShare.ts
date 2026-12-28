import { PoiItem, RouteStop, TravelMode } from '../types';

const MODE_LIST: TravelMode[] = ['walk', 'bike', 'metro', 'bus', 'taxi'];

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string | null {
  try {
    const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const bin = atob(normalized + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function normalizeMode(raw: string | null | undefined): TravelMode {
  if (!raw) return 'walk';
  const low = raw.toLowerCase();
  if (low === 'subway') return 'metro';
  if (MODE_LIST.includes(low as TravelMode)) return low as TravelMode;
  return 'walk';
}

/**
 * 将当前路线编码为简短可逆口令 `HG-...`
 * 格式：优先使用 allPois 索引压缩（如 0.12.35&m），体积极小且 1:1 可逆还原
 */
export function encodeRouteCode(
  stops: RouteStop[],
  mode: TravelMode,
  allPois?: PoiItem[]
): string {
  if (stops.length === 0) return 'HG-EMPTY';
  const modeCode = MODE_LIST.indexOf(mode);
  const safeMode = modeCode >= 0 ? modeCode : 0;

  if (allPois && allPois.length > 0) {
    const builtInPois = allPois.filter((p) => !p.isCustom);
    const idToIdx = new Map<string, number>();
    builtInPois.forEach((p, idx) => {
      idToIdx.set(p.id, idx);
    });
    const allBuiltIn = stops.every((s) => idToIdx.has(s.poiId));
    if (allBuiltIn) {
      const compact = stops
        .map((s) => (idToIdx.get(s.poiId) as number).toString(36))
        .join('.');
      return `HG-${safeMode}-${compact}`;
    }
  }

  const rawIds = stops.map((s) => s.poiId).join(',');
  return `HG-B${safeMode}-${toBase64Url(rawIds)}`;
}

/** 生成直达 Hash 链接（#/map?route=...&mode=...） */
export function buildRouteShareUrl(
  stops: RouteStop[],
  mode: TravelMode,
  allPois?: PoiItem[]
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';
  const code = encodeRouteCode(stops, mode, allPois);
  const urlMode = mode === 'metro' ? 'subway' : mode;
  return `${origin}#/map?route=${encodeURIComponent(code)}&mode=${urlMode}`;
}

export interface DecodedRouteResult {
  pois: PoiItem[];
  mode: TravelMode;
  code: string;
}

/**
 * 解析好友分享口令 `HG-...`、完整 URL 或逗号分隔站点 ID
 */
export function decodeRouteShare(
  input: string,
  allPois: PoiItem[]
): DecodedRouteResult | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let routeParam = trimmed;
  let modeHint: TravelMode | null = null;

  // 1. 支持完整 URL 或 #/map?route=... 片段
  const routeMatch = /[?&]route=([^&#\s]+)/i.exec(trimmed);
  if (routeMatch) {
    routeParam = decodeURIComponent(routeMatch[1]);
  }
  const modeMatch = /[?&]mode=([^&#\s]+)/i.exec(trimmed);
  if (modeMatch) {
    modeHint = normalizeMode(decodeURIComponent(modeMatch[1]));
  }

  // 从一段小红书分享文案中自动提取 HG-xxxx 口令
  const hgMatch = /(HG-[A-Za-z0-9._-]+)/.exec(routeParam);
  if (hgMatch) {
    routeParam = hgMatch[1];
  }

  const builtInPois = allPois.filter((p) => !p.isCustom);
  const poiById = new Map(allPois.map((p) => [p.id, p]));

  // 2. 解析 Base64 备用口令 HG-B{mode}-{b64}
  if (/^HG-B[0-4]-/.test(routeParam)) {
    const modeIdx = Number(routeParam.charAt(4));
    const b64 = routeParam.slice(6);
    const decoded = fromBase64Url(b64);
    if (!decoded) return null;
    const pois = decoded
      .split(',')
      .map((id) => poiById.get(id.trim()))
      .filter((p): p is PoiItem => Boolean(p));
    if (pois.length === 0) return null;
    return {
      pois,
      mode: modeHint ?? MODE_LIST[modeIdx] ?? 'walk',
      code: routeParam,
    };
  }

  // 3. 解析紧凑索引口令 HG-{mode}-{idx36.idx36...}
  const compactMatch = /^HG-([0-4])-([0-9a-zA-Z.]+)$/.exec(routeParam);
  if (compactMatch) {
    const modeIdx = Number(compactMatch[1]);
    const indices = compactMatch[2]
      .toLowerCase()
      .split('.')
      .map((s) => parseInt(s, 36))
      .filter((n) => !Number.isNaN(n) && n >= 0 && n < builtInPois.length);
    const pois = indices.map((i) => builtInPois[i]).filter(Boolean);
    if (pois.length === 0) return null;
    return {
      pois,
      mode: modeHint ?? MODE_LIST[modeIdx] ?? 'walk',
      code: routeParam,
    };
  }

  // 4. 兼容直接传逗号分隔的 poiId（如 ?route=the-bund,xintiandi&mode=subway）
  const ids = routeParam
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length > 0) {
    const pois = ids
      .map((id) => poiById.get(id))
      .filter((p): p is PoiItem => Boolean(p));
    if (pois.length > 0) {
      return {
        pois,
        mode: modeHint ?? 'walk',
        code: routeParam,
      };
    }
  }

  return null;
}

/** 生成用于票根展示的简短可读口令 */
export function shortDisplayCode(code: string): string {
  if (code.length <= 16) return code;
  return `${code.slice(0, 14)}…`;
}

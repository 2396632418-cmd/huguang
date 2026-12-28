import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Loader2 } from 'lucide-react';
import {
  CATEGORY_META,
  CustomKind,
  FreehandPath,
  LatLng,
  MapStyle,
  PoiItem,
  RouteStop,
  StopCategory,
  TravelMode,
} from '../types';
import { gcj02ToWgs84, haversineKm, wgs84ToGcj02 } from '../utils/geo';
import { evaluateSegment, isCrossHuangpuRiver } from '../utils/itinerary';
import { loadPassport } from '../utils/passport';

interface MapCanvasProps {
  pois: PoiItem[];
  /** 全量地点库（用于行程内标点点击时始终还原真实分类与实拍图，不受顶部筛选影响） */
  allPois: PoiItem[];
  stops: RouteStop[];
  freehandPaths: FreehandPath[];
  mapStyle: MapStyle;
  travelMode: TravelMode;
  routeColor: string;
  selectedPoiId: string | null;
  userLocation: LatLng | null;
  locating: boolean;
  isDrawMode: boolean;
  isAddPinMode: boolean;
  fitBoundsToken: number;
  focusTarget: { lat: number; lng: number; zoom?: number; token: number } | null;
  onSelectPoi: (poi: PoiItem) => void;
  onMapAddPin: (latLng: LatLng) => void;
  onAddFreehandPath: (points: LatLng[]) => void;
  onRequestLocate: () => void;
}

const TILE_CONFIG: Record<
  MapStyle,
  { url: string; attribution: string; subdomains?: string; isGcj02?: boolean }
> = {
  sand: {
    url: 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}',
    attribution: '&copy; 高德地图 AutoNavi',
    subdomains: '1234',
    isGcj02: true,
  },
  light: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
};

const SHANGHAI_CENTER: [number, number] = [31.222, 121.468];

/** 沪逛高德风低饱和小圆徽章配色 */
const DOT_COLORS: Record<StopCategory, string> = {
  landmark: '#B84A39', // 经典朱砂红
  park: '#2E6F56',     // 公园森林绿
  shopping: '#C88A3E', // 商圈暖琥珀
  citywalk: '#3E6B89', // Citywalk 湖蓝
  cafe: '#7A5640',     // 深咖啡
  custom: '#3D3D3D',   // 深炭灰
};

/** 地图站名轻量简称/截断（超过 7 个字自动省略或取核心名，避免满屏拥挤） */
function formatMapShortName(name: string): string {
  if (name.includes('巨富长')) return '巨富长';
  if (name.includes('TX淮海')) return 'TX淮海';
  if (name.includes('上海环贸')) return '上海环贸';
  if (name.includes('豫园 — 城隍庙')) return '豫园老城厢';
  if (name.includes('兴国路小游园')) return '华山绿地';
  if (name.includes('世博文化公园')) return '世博文化园';
  if (name.includes('共青国家森林公园')) return '共青森林公园';
  if (name.includes('吴淞炮台湾')) return '炮台湾湿地';
  if (name.includes('浦东美术馆')) return '浦东美术馆';
  if (name.includes('上海展览中心')) return '上海展览中心';
  const cleaned = name
    .replace(/（.*?）/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/\s*[|｜&—／/].*$/, '')
    .trim();
  return cleaned.length > 7 ? `${cleaned.slice(0, 6)}…` : cleaned;
}

const HOT_LANDMARK_IDS = new Set([
  'the-bund',
  'oriental-pearl',
  'yuyuan',
  'shanghai-museum',
  'sh-museum-east',
  'jingan-temple',
  'wukang-mansion',
  'wukang-road',
  'xintiandi',
  'fuxing-park',
  'north-bund',
  'pudong-art-museum',
  'century-park',
  'gongqing-forest',
  'chenshan-botanical',
  'zhujiajiao',
  'disney',
  'shanghai-tower',
]);

const CATEGORY_SVG: Record<StopCategory, string> = {
  landmark:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>',
  park:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/></svg>',
  shopping:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  citywalk:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/></svg>',
  cafe:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>',
  custom:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
};

/** 自定义地点细分图标（酒店 Bed / 餐厅 Utensils / 车站 Train / 咖啡 Coffee / 其他 MapPin） */
const CUSTOM_KIND_SVG: Record<CustomKind, string> = {
  hotel:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>',
  dining:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
  transit:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h0"/><path d="M16 15h0"/></svg>',
  cafe: CATEGORY_SVG.cafe,
  other: CATEGORY_SVG.custom,
};

export const MapCanvas: React.FC<MapCanvasProps> = ({
  pois,
  allPois,
  stops,
  freehandPaths,
  mapStyle,
  travelMode,
  routeColor,
  selectedPoiId,
  userLocation,
  locating,
  isDrawMode,
  isAddPinMode,
  fitBoundsToken,
  focusTarget,
  onSelectPoi,
  onMapAddPin,
  onAddFreehandPath,
  onRequestLocate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const satTileLayerRef = useRef<L.TileLayer | null>(null);
  const clusterLayerRef = useRef<L.LayerGroup | null>(null);
  const customPoiLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const freehandLayerRef = useRef<L.LayerGroup | null>(null);
  const userLocLayerRef = useRef<L.LayerGroup | null>(null);
  const tempDrawLineRef = useRef<L.Polyline | null>(null);
  const isDrawingRef = useRef(false);
  const draftPointsRef = useRef<LatLng[]>([]);
  const [mapZoom, setMapZoom] = useState(12);
  const [isSatellite, setIsSatellite] = useState(false);

  const onSelectPoiRef = useRef(onSelectPoi);
  const onMapAddPinRef = useRef(onMapAddPin);
  const onAddFreehandPathRef = useRef(onAddFreehandPath);
  const isAddPinModeRef = useRef(isAddPinMode);
  const isDrawModeRef = useRef(isDrawMode);
  const isGcj02Ref = useRef(Boolean(TILE_CONFIG[mapStyle].isGcj02));

  onSelectPoiRef.current = onSelectPoi;
  onMapAddPinRef.current = onMapAddPin;
  onAddFreehandPathRef.current = onAddFreehandPath;
  isAddPinModeRef.current = isAddPinMode;
  isDrawModeRef.current = isDrawMode;
  isGcj02Ref.current = Boolean(TILE_CONFIG[mapStyle].isGcj02);

  /** 应用数据始终为 WGS-84；在高德 GCJ-02 底图上渲染时自动转为火星坐标，零偏移 */
  const toMapLatLng = (lat: number, lng: number): [number, number] => {
    if (TILE_CONFIG[mapStyle].isGcj02) {
      const g = wgs84ToGcj02(lat, lng);
      return [g.lat, g.lng];
    }
    return [lat, lng];
  };

  /** 将地图点击/手绘点从当前底图坐标系还原为标准 WGS-84 */
  const fromMapLatLng = (lat: number, lng: number): LatLng => {
    if (isGcj02Ref.current) {
      return gcj02ToWgs84(lat, lng);
    }
    return { lat, lng };
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;
    // 防御 React StrictMode 二次挂载导致的 "Map container is already initialized"
    if ((container as unknown as { _leaflet_id?: number })._leaflet_id) {
      delete (container as unknown as { _leaflet_id?: number })._leaflet_id;
    }

    const map = L.map(container, {
      center: toMapLatLng(SHANGHAI_CENTER[0], SHANGHAI_CENTER[1]),
      zoom: 12,
      minZoom: 9,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
    });

    const cfg = TILE_CONFIG[mapStyle];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains ?? 'abc',
      maxZoom: 19,
      detectRetina: true,
    }).addTo(map);

    satTileLayerRef.current = L.tileLayer(
      'https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
      {
        subdomains: ['1', '2', '3', '4'],
        maxZoom: 18,
        opacity: 0,
        attribution: '&copy; 高德地图 · 影像',
      }
    ).addTo(map);

    freehandLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    customPoiLayerRef.current = L.layerGroup().addTo(map);
    clusterLayerRef.current = L.layerGroup().addTo(map);
    userLocLayerRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setMapZoom(map.getZoom());
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (isDrawModeRef.current) return;
      if (isAddPinModeRef.current) {
        onMapAddPinRef.current(fromMapLatLng(e.latlng.lat, e.latlng.lng));
      }
    });

    // 支持地图任意空白处右键直接标记自定义点
    map.on('contextmenu', (e: L.LeafletMouseEvent) => {
      if (isDrawModeRef.current) return;
      e.originalEvent.preventDefault();
      onMapAddPinRef.current(fromMapLatLng(e.latlng.lat, e.latlng.lng));
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const cfg = TILE_CONFIG[mapStyle];
    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(cfg.url);
    }
    if (tileLayerRef.current) {
      tileLayerRef.current.setOpacity(isSatellite ? 0 : 1);
    }
    if (satTileLayerRef.current) {
      satTileLayerRef.current.setOpacity(isSatellite ? 1 : 0);
    }
  }, [mapStyle, isSatellite]);

  // 用户实时定位脉冲蓝点
  useEffect(() => {
    const layer = userLocLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userLocation) return;
    const locPt = toMapLatLng(userLocation.lat, userLocation.lng);

    L.circle(locPt, {
      radius: 180,
      color: '#3B82F6',
      weight: 1,
      opacity: 0.25,
      fillColor: '#3B82F6',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(layer);

    const icon = L.divIcon({
      className: 'sh-poi-marker',
      html: '<div class="user-loc-pulse"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker(locPt, { icon, zIndexOffset: 1000, title: '我的当前位置' }).addTo(layer);
  }, [userLocation, mapStyle]);

  // 手绘轨迹交互
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) return;

    if (isDrawMode) {
      map.dragging.disable();
      map.doubleClickZoom.disable();
    } else {
      map.dragging.enable();
      map.doubleClickZoom.enable();
      isDrawingRef.current = false;
      draftPointsRef.current = [];
      if (tempDrawLineRef.current) {
        map.removeLayer(tempDrawLineRef.current);
        tempDrawLineRef.current = null;
      }
      return;
    }

    const toLatLng = (clientX: number, clientY: number): LatLng => {
      const rect = container.getBoundingClientRect();
      const pt = map.containerPointToLatLng(L.point(clientX - rect.left, clientY - rect.top));
      return { lat: pt.lat, lng: pt.lng };
    };

    const startDraw = (clientX: number, clientY: number) => {
      isDrawingRef.current = true;
      const first = toLatLng(clientX, clientY);
      draftPointsRef.current = [first];
      if (tempDrawLineRef.current) map.removeLayer(tempDrawLineRef.current);
      tempDrawLineRef.current = L.polyline([[first.lat, first.lng]], {
        color: '#C86D51',
        weight: 3.5,
        dashArray: '7, 8',
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0.92,
      }).addTo(map);
    };

    const moveDraw = (clientX: number, clientY: number) => {
      if (!isDrawingRef.current) return;
      const next = toLatLng(clientX, clientY);
      const pts = draftPointsRef.current;
      const prev = pts[pts.length - 1];
      if (prev && Math.abs(next.lat - prev.lat) < 0.00004 && Math.abs(next.lng - prev.lng) < 0.00004) return;
      pts.push(next);
      tempDrawLineRef.current?.addLatLng([next.lat, next.lng]);
    };

    const endDraw = () => {
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;
      const finalized = [...draftPointsRef.current];
      draftPointsRef.current = [];
      if (tempDrawLineRef.current) {
        map.removeLayer(tempDrawLineRef.current);
        tempDrawLineRef.current = null;
      }
      if (finalized.length >= 2) {
        onAddFreehandPathRef.current(finalized.map((p) => fromMapLatLng(p.lat, p.lng)));
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      container.setPointerCapture(e.pointerId);
      startDraw(e.clientX, e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDrawingRef.current) return;
      e.preventDefault();
      moveDraw(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!isDrawingRef.current) return;
      if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId);
      endDraw();
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      map.dragging.enable();
      map.doubleClickZoom.enable();
    };
  }, [isDrawMode]);

  useEffect(() => {
    const layer = freehandLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    freehandPaths.forEach((path) => {
      if (path.points.length < 2) return;
      L.polyline(
        path.points.map((p) => toMapLatLng(p.lat, p.lng)),
        { color: '#FFFFFF', weight: 7, opacity: 0.72, lineCap: 'round', lineJoin: 'round', interactive: false }
      ).addTo(layer);

      L.polyline(
        path.points.map((p) => toMapLatLng(p.lat, p.lng)),
        { color: '#5B7C99', weight: 3.5, dashArray: '6, 8', opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false }
      ).addTo(layer);
    });
  }, [freehandPaths, mapStyle]);

  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (stops.length >= 2) {
      const coords = stops.map((s) => toMapLatLng(s.lat, s.lng));
      L.polyline(coords, {
        color: '#FAF7F1',
        weight: 8.5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);

      L.polyline(coords, {
        color: '#1E4D3B',
        weight: 4,
        opacity: 0.96,
        dashArray: travelMode === 'walk' ? '8, 8' : undefined,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);

      // 跨黄浦江段在轨迹中点标注「⛴️ 2元轮渡」或「🚇 地铁过江」
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i];
        const b = stops[i + 1];
        if (!isCrossHuangpuRiver(a, b)) continue;
        const km = haversineKm(a, b) * 1.28;
        const badgeText = km <= 3.5 ? '⛴️ 2元轮渡' : '🚇 地铁过江';
        const midLat = (a.lat + b.lat) / 2;
        const midLng = (a.lng + b.lng) / 2;
        const midIcon = L.divIcon({
          className: 'sh-poi-marker',
          html: `<div style="
            transform: translate(-50%, calc(-50% - 14px));
            white-space: nowrap;
            padding: 2px 7px;
            border-radius: 9999px;
            background: #FAF7F0;
            color: #1E4D3B;
            border: 1.5px solid #1E4D3B;
            font-size: 10px;
            font-weight: 800;
            box-shadow: 0 3px 10px rgba(30,77,59,0.22);
          ">${badgeText}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker(toMapLatLng(midLat, midLng), {
          icon: midIcon,
          interactive: false,
          zIndexOffset: 950,
        }).addTo(layer);
      }
    }

    // 只有已选路线站点才允许显示大号实心编号徽章（墨绿 #1E4D3B 实底白字 + 白色双层描边）
    stops.forEach((stop, index) => {
      const isSelected = selectedPoiId === stop.poiId;
      const scale = isSelected ? 1.14 : 1;

      const html = `
        <div class="sh-poi-pin relative flex flex-col items-center cursor-pointer" style="transform: translate(-50%, -100%) scale(${scale});">
          <div style="
            width: 30px;
            height: 30px;
            border-radius: 9999px;
            background: #1E4D3B;
            color: #FAF7F0;
            font-size: 13px;
            font-weight: 800;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 3px solid #FFFFFF;
            box-shadow: 0 0 0 1.5px rgba(30,77,59,0.28), 0 6px 14px rgba(30, 77, 59, 0.30);
          ">${stop.checked ? '✓' : index + 1}</div>
          <div style="
            margin-top: 3px;
            padding: 1.5px 8px;
            border-radius: 9999px;
            background: rgba(250, 248, 242, 0.97);
            color: #1E4D3B;
            font-size: 11px;
            font-weight: 700;
            white-space: nowrap;
            box-shadow: 0 2px 8px rgba(30, 77, 59, 0.14);
            border: 1px solid rgba(30,77,59,0.45);
          ">${stop.name}</div>
        </div>
      `;

      const icon = L.divIcon({
        className: 'sh-poi-marker',
        html,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker(toMapLatLng(stop.lat, stop.lng), {
        icon,
        zIndexOffset: isSelected ? 900 : 600 + index,
      }).addTo(layer);

      marker.on('click', () => {
        const matched = allPois.find((p) => p.id === stop.poiId);
        if (matched) {
          onSelectPoiRef.current(matched);
        } else {
          onSelectPoiRef.current({
            id: stop.poiId,
            name: stop.name,
            district: stop.district || '上海',
            category: stop.category === 'custom' ? 'cafe' : stop.category,
            customKind: stop.customKind,
            lat: stop.lat,
            lng: stop.lng,
            ticketPrice: stop.cost,
            priceText: stop.cost === 0 ? '自由消费' : `约 ¥${stop.cost}`,
            openHours: '自定义时间',
            durationMinutes: stop.stayMinutes,
            estimatedDuration: `${stop.stayMinutes} 分钟`,
            bestTime: '全天皆宜',
            highlights: ['私藏自定义点位', '可自由编辑备注', '支持导航跳转'],
            description: stop.note || '你在地图上自由添加的专属漫游点位，可在行程面板中随时调整停留时长、花费与备注。',
            isCustom: stop.category === 'custom',
          });
        }
      });
    });
  }, [stops, travelMode, routeColor, allPois, selectedPoiId, mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const clusterLayer = clusterLayerRef.current;
    const customLayer = customPoiLayerRef.current;
    if (!map || !clusterLayer || !customLayer) return;
    clusterLayer.clearLayers();
    customLayer.clearLayers();

    const stopPoiIds = new Set(stops.map((s) => s.poiId));
    const stampedSet = new Set(loadPassport().stampedPoiIds);
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const padX = isMobile ? 8 : 5;
    const padY = isMobile ? 6 : 4;

    // 碰撞避让已占矩形（把「圆标 + 文字 + 安全间距」当成一个整体）
    type Box = { x1: number; y1: number; x2: number; y2: number };
    const occupied: Box[] = [];
    const overlaps = (b: Box) =>
      occupied.some(
        (o) =>
          b.x1 < o.x2 + padX &&
          b.x2 > o.x1 - padX &&
          b.y1 < o.y2 + padY &&
          b.y2 > o.y1 - padY
      );

    // 1. 先注册已选路线站点的占框（最高优先级）
    stops.forEach((s) => {
      const pt = map.project(toMapLatLng(s.lat, s.lng), mapZoom);
      occupied.push({ x1: pt.x - 46, y1: pt.y - 40, x2: pt.x + 46, y2: pt.y + 18 });
    });

    // 2. 按优先级排序：选中/自定义 > 热门地标 > 公园/商圈 > 普通点
    const priorityOf = (p: PoiItem) => {
      if (selectedPoiId === p.id) return 100;
      if (p.isCustom) return 90;
      if (HOT_LANDMARK_IDS.has(p.id)) return 70;
      if (p.category === 'landmark') return 55;
      if (p.category === 'park' || p.category === 'shopping') return 40;
      return 25;
    };

    const sortedCandidates = pois
      .filter((p) => !stopPoiIds.has(p.id))
      .sort((a, b) => priorityOf(b) - priorityOf(a));

    // 多重 1.5px 白描边（高德同款，清晰锐利、不套厚白底框）
    const whiteStroke =
      '1.4px 0 0 #FFFFFF, -1.4px 0 0 #FFFFFF, 0 1.4px 0 #FFFFFF, 0 -1.4px 0 #FFFFFF, 0.9px 0.9px 0 #FFFFFF, -0.9px -0.9px 0 #FFFFFF';

    sortedCandidates.forEach((poi) => {
      const isCustom = Boolean(poi.isCustom);
      const isSelected = selectedPoiId === poi.id;
      const isStamped = stampedSet.has(poi.id);
      const color = isCustom ? '#3D3D3D' : DOT_COLORS[poi.category];
      const iconSvg = isCustom
        ? CUSTOM_KIND_SVG[poi.customKind || 'other']
        : CATEGORY_SVG[poi.category];
      const shortName = formatMapShortName(poi.name);
      const pt = map.project(toMapLatLng(poi.lat, poi.lng), mapZoom);

      const fullDot = isSelected ? 26 : isCustom ? 22 : 20;
      const fullHalf = fullDot / 2;
      const textW = Math.max(32, shortName.length * (isMobile ? 12.2 : 11.2) + 6);
      const textH = 16;

      // 整体包围盒检测（圆标 + 站名 + 间距）
      type Dir = 'right' | 'left' | 'bottom' | 'top' | 'none';
      const dirs: Array<{ dir: Dir; union: Box }> = [
        {
          dir: 'right',
          union: {
            x1: pt.x - fullHalf,
            y1: pt.y - Math.max(fullHalf, textH / 2),
            x2: pt.x + fullHalf + 4 + textW,
            y2: pt.y + Math.max(fullHalf, textH / 2),
          },
        },
        {
          dir: 'left',
          union: {
            x1: pt.x - fullHalf - 4 - textW,
            y1: pt.y - Math.max(fullHalf, textH / 2),
            x2: pt.x + fullHalf,
            y2: pt.y + Math.max(fullHalf, textH / 2),
          },
        },
        {
          dir: 'bottom',
          union: {
            x1: pt.x - Math.max(fullHalf, textW / 2),
            y1: pt.y - fullHalf,
            x2: pt.x + Math.max(fullHalf, textW / 2),
            y2: pt.y + fullHalf + 3 + textH,
          },
        },
        {
          dir: 'top',
          union: {
            x1: pt.x - Math.max(fullHalf, textW / 2),
            y1: pt.y - fullHalf - 3 - textH,
            x2: pt.x + Math.max(fullHalf, textW / 2),
            y2: pt.y + fullHalf,
          },
        },
      ];

      let chosenDir: Dir = 'none';
      if (isSelected || isCustom) {
        chosenDir = 'right';
        occupied.push(dirs[0].union);
      } else {
        for (const cand of dirs) {
          if (!overlaps(cand.union)) {
            chosenDir = cand.dir;
            occupied.push(cand.union);
            break;
          }
        }
      }

      // 放不下文字时：手机端与密集区直接降级为 12px 极简小圆点（悬停可看站名+短评）
      const isCompactDot = chosenDir === 'none' && !isSelected && !isCustom;
      const dotSize = isCompactDot ? 12 : fullDot;
      if (isCompactDot) {
        const r = dotSize / 2;
        occupied.push({ x1: pt.x - r, y1: pt.y - r, x2: pt.x + r, y2: pt.y + r });
      }

      const stampBadge =
        isStamped && !isCompactDot
          ? `<span style="
              position: absolute;
              top: -3px;
              right: -3px;
              width: 10px;
              height: 10px;
              border-radius: 9999px;
              background: #B84A39;
              border: 1.2px solid #FFFFFF;
              color: #FFFFFF;
              font-size: 7px;
              font-weight: 900;
              display: flex;
              align-items: center;
              justify-content: center;
              line-height: 1;
            ">✓</span>`
          : '';

      const posStyle =
        chosenDir === 'right'
          ? `position:absolute;left:${dotSize + 4}px;top:50%;transform:translateY(-50%);`
          : chosenDir === 'left'
          ? `position:absolute;right:${dotSize + 4}px;top:50%;transform:translateY(-50%);`
          : chosenDir === 'bottom'
          ? `position:absolute;top:${dotSize + 2}px;left:50%;transform:translateX(-50%);`
          : chosenDir === 'top'
          ? `position:absolute;bottom:${dotSize + 2}px;left:50%;transform:translateX(-50%);`
          : '';

      // 悬停时才展现轻量短评提示（默认画布极致干净，绝不堆叠文字）
      const hoverHint = poi.shortComment
        ? `<div style="font-size:9.5px;font-weight:500;color:#B84A39;margin-top:1px;">${poi.shortComment.slice(0, 14)}</div>`
        : '';

      const html = isCompactDot
        ? `
          <div class="sh-poi-pin cursor-pointer" style="position:relative;width:${dotSize}px;height:${dotSize}px;transform:translate(-50%,-50%);">
            <div style="
              width: ${dotSize}px;
              height: ${dotSize}px;
              border-radius: 9999px;
              background: ${color};
              border: 1.6px solid #FFFFFF;
              box-shadow: 0 1px 4px rgba(31, 41, 36, 0.28);
            "></div>
            <div class="sh-poi-hover-label" style="
              position:absolute;
              top:${dotSize + 4}px;
              left:50%;
              transform:translateX(-50%);
              padding:2px 8px;
              border-radius:8px;
              background:rgba(250,247,240,0.97);
              border:1px solid rgba(30,77,59,0.42);
              color:#1E4D3B;
              font-size:10.5px;
              font-weight:600;
              white-space:nowrap;
              box-shadow:0 3px 10px rgba(30,77,59,0.14);
            ">${shortName}${hoverHint}</div>
          </div>
        `
        : `
          <div class="sh-poi-pin ${isSelected ? 'is-selected' : ''} cursor-pointer" style="position:relative;width:${dotSize}px;height:${dotSize}px;transform:translate(-50%,-50%);">
            <div style="
              position: relative;
              width: ${dotSize}px;
              height: ${dotSize}px;
              border-radius: 9999px;
              background: ${color};
              border: ${isSelected ? '2.2px' : '1.6px'} solid #FFFFFF;
              display: flex;
              align-items: center;
              justify-content: center;
              box-shadow: 0 2px 6px rgba(31, 41, 36, 0.24);
            ">${iconSvg}${stampBadge}</div>
            <div style="${posStyle}pointer-events:none;">
              <span style="
                font-size: 11px;
                font-weight: ${isSelected ? 600 : 500};
                color: ${isSelected ? '#1E4D3B' : '#1F2924'};
                white-space: nowrap;
                text-shadow: ${whiteStroke};
              ">${shortName}</span>
            </div>
          </div>
        `;

      const icon = L.divIcon({
        className: 'sh-poi-marker',
        html,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker(toMapLatLng(poi.lat, poi.lng), {
        icon,
        zIndexOffset: isSelected ? 550 : isCustom ? 420 : !isCompactDot ? 280 : 120,
        title: `${poi.name} · ${poi.shortComment || poi.district}`,
      });
      marker.on('click', () => onSelectPoiRef.current(poi));
      marker.addTo(isSelected || isCustom ? customLayer : clusterLayer);
    });
  }, [pois, stops, selectedPoiId, mapStyle, mapZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitBoundsToken === 0) return;

    const timer = window.setTimeout(() => {
      if (!mapRef.current) return;
      map.invalidateSize({ animate: false });

      if (stops.length === 0) {
        map.flyTo(toMapLatLng(SHANGHAI_CENTER[0], SHANGHAI_CENTER[1]), 12, { duration: 0.8 });
        return;
      }
      if (stops.length === 1) {
        map.flyTo(toMapLatLng(stops[0].lat, stops[0].lng), 15, { duration: 0.8 });
        return;
      }
      const bounds = L.latLngBounds(stops.map((s) => toMapLatLng(s.lat, s.lng)));
      const isDesktop = window.innerWidth >= 1024;
      map.fitBounds(bounds, {
        paddingTopLeft: isDesktop ? [420, 100] : [40, 100],
        paddingBottomRight: isDesktop ? [80, 80] : [40, 220],
        maxZoom: 15,
        animate: true,
        duration: 0.8,
      });
    }, 120);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitBoundsToken, mapStyle]);

  // 平滑飞行居中，并计算偏移量避免标点被 PC 左侧悬浮面板遮挡
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    const targetZoom = focusTarget.zoom ?? 15;
    const targetCoord = toMapLatLng(focusTarget.lat, focusTarget.lng);
    if (window.innerWidth >= 1024) {
      const point = map.project(targetCoord, targetZoom);
      // 向左偏移像素 = 左侧面板宽度的一半，让标点落在右侧开阔区域中心
      const offsetPoint = L.point(point.x - 165, point.y - 10);
      const offsetLatLng = map.unproject(offsetPoint, targetZoom);
      map.flyTo(offsetLatLng, targetZoom, { duration: 0.7 });
    } else {
      map.flyTo(targetCoord, targetZoom, { duration: 0.7 });
    }
  }, [focusTarget, mapStyle]);

  const mapStyleClass = isSatellite
    ? 'map-style-satellite'
    : mapStyle === 'sand'
    ? 'map-style-sand'
    : mapStyle === 'light'
    ? 'map-style-light'
    : 'map-style-osm';

  const modeCursorClass = isDrawMode
    ? 'cursor-draw-map'
    : isAddPinMode
    ? 'cursor-crosshair-map'
    : '';

  return (
    <>
      <div
        ref={containerRef}
        className={`fixed inset-0 w-full h-full z-0 ${mapStyleClass} ${modeCursorClass}`}
        style={{ touchAction: isDrawMode ? 'none' : 'auto' }}
      />

      {/* 桌面端右上角：地图 | 卫星 切换 + 竖排 + / - / 定位控件 */}
      <div className="hidden lg:flex fixed top-[76px] right-4 z-20 flex-col items-end gap-2.5">
        <div className="flex items-center bg-white/95 backdrop-blur-md border border-[#1E4D3B]/15 rounded-xl p-0.5 shadow-[0_4px_14px_rgba(30,77,59,0.1)] text-[11.5px] font-semibold">
          <button
            type="button"
            onClick={() => setIsSatellite(false)}
            className={`px-3 py-1 rounded-[9px] transition-colors cursor-pointer ${
              !isSatellite ? 'bg-[#1E4D3B] text-white' : 'text-[#5E6B64] hover:text-[#1E4D3B]'
            }`}
          >
            地图
          </button>
          <button
            type="button"
            onClick={() => setIsSatellite(true)}
            className={`px-3 py-1 rounded-[9px] transition-colors cursor-pointer ${
              isSatellite ? 'bg-[#1E4D3B] text-white' : 'text-[#5E6B64] hover:text-[#1E4D3B]'
            }`}
          >
            卫星
          </button>
        </div>

        <div className="flex flex-col bg-white/95 backdrop-blur-md border border-[#1E4D3B]/15 rounded-xl overflow-hidden shadow-[0_4px_14px_rgba(30,77,59,0.1)] divide-y divide-[#1E4D3B]/10">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title="放大地图"
            className="w-9 h-9 flex items-center justify-center text-[16px] font-bold text-[#1E4D3B] hover:bg-[#EBF0E8] cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title="缩小地图"
            className="w-9 h-9 flex items-center justify-center text-[16px] font-bold text-[#1E4D3B] hover:bg-[#EBF0E8] cursor-pointer"
          >
            −
          </button>
          <button
            type="button"
            onClick={onRequestLocate}
            title="定位到我的当前位置"
            className="w-9 h-9 flex items-center justify-center text-[#1E4D3B] hover:bg-[#EBF0E8] cursor-pointer"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#1E4D3B]" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* 桌面端左下角：半透明白底复古图例小卡（动态匹配当前路线实际地铁线路） + 手绘梧桐叶水印 */}
      <div className="hidden lg:flex fixed bottom-5 left-[412px] z-20 items-end gap-4 pointer-events-none">
        {(() => {
          const usedLines = new Map<string, string>();
          let hasWalkOrOther = false;
          let hasFerry = false;
          for (let i = 0; i < stops.length - 1; i++) {
            const segMode = stops[i].nextMode ?? travelMode;
            const seg = evaluateSegment(stops[i], stops[i + 1], segMode);
            if (seg.label === '跨江轮渡') {
              hasFerry = true;
            } else if (seg.mode === 'metro' && seg.metroPlan && !seg.metroPlan.sameStation) {
              if (seg.metroPlan.lineLabel) {
                usedLines.set(seg.metroPlan.lineLabel, seg.metroPlan.lineColor);
              }
              if (seg.metroPlan.isTransfer && seg.metroPlan.transferLine) {
                usedLines.set(
                  seg.metroPlan.transferLine,
                  seg.metroPlan.transferLineColor || '#1E4D3B'
                );
              }
            } else {
              hasWalkOrOther = true;
            }
          }
          const lineEntries = Array.from(usedLines.entries());
          return (
            <div className="flex flex-col gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/92 backdrop-blur-md border border-[#1E4D3B]/15 shadow-[0_4px_16px_rgba(30,77,59,0.08)] text-[11px] text-[#2C3531]">
              {(hasWalkOrOther || stops.length <= 1) && (
                <div className="flex items-center gap-2">
                  <span className="w-5 border-t-[2.5px] border-dashed border-[#1E4D3B]" />
                  <span>步行/慢行路线</span>
                </div>
              )}
              {hasFerry && (
                <div className="flex items-center gap-2">
                  <span className="w-5 border-t-[2.5px] border-dotted border-[#4A80B5]" />
                  <span>跨江轮渡</span>
                </div>
              )}
              {lineEntries.map(([lineName, color]) => (
                <div key={lineName} className="flex items-center gap-2">
                  <span className="w-5 border-t-[2.5px]" style={{ borderColor: color }} />
                  <span>地铁 {lineName}</span>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E4D3B] ml-1.5 mr-1" />
                <span>推荐站点</span>
              </div>
            </div>
          );
        })()}

        <div className="flex items-center gap-1.5 text-[#1E4D3B]/48 font-serif-cn italic text-[13px] tracking-wider pb-1 select-none">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 20V8M12 13L8.5 10.5M12 11L15.5 9M12 8C10 8 8.5 6.3 8.5 4.8C10.5 4.8 11.4 5.7 12 7C12.6 5.7 13.5 4.8 15.5 4.8C15.5 6.3 14 8 12 8Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>梧桐成荫 · 慢走徐汇 ♡</span>
        </div>
      </div>

      {/* 手机端右下角圆形毛玻璃「定位」按钮 */}
      <button
        type="button"
        onClick={onRequestLocate}
        title="定位到我的当前位置并按距离排序附近地点"
        className="lg:hidden fixed bottom-[98px] right-3 z-20 w-11 h-11 rounded-full glass-pill flex items-center justify-center text-[#3D3D3D] hover:bg-white transition-all cursor-pointer active:scale-95"
      >
        {locating ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
        ) : (
          <LocateFixed className={`w-4 h-4 ${userLocation ? 'text-[#3B82F6]' : 'text-[#4A453F]'}`} />
        )}
      </button>
    </>
  );
};

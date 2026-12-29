import React, { useEffect, useState } from 'react';
import { Coffee, Footprints, Landmark, MapPin, ShoppingBag, Trees } from 'lucide-react';
import { StopCategory } from '../types';

/**
 * 图片合规总开关：
 * - false：全站断开未核实授权的实拍图展示，统一使用「分类主题色 + 票根/印章纹理 + 地点名大字」手账风占位
 * - true：恢复展示已授权图片（public/images/ 原始文件均已完整保留）
 */
export const SHOW_UNVERIFIED_PHOTOS = false;

/** 分类主题色规范（手账票根占位专用） */
export const JOURNAL_PLACEHOLDER_COLORS: Record<StopCategory, string> = {
  landmark: '#B85A4A',
  park: '#5F7A61',
  shopping: '#D9824C',
  citywalk: '#5B7C99',
  cafe: '#8C6A54',
  custom: '#3D3D3D',
};

const CATEGORY_EN_LABEL: Record<StopCategory, string> = {
  landmark: 'LANDMARK',
  park: 'PARK',
  shopping: 'SHOPPING',
  citywalk: 'CITYWALK',
  cafe: 'CAFE',
  custom: 'CUSTOM',
};

/** 模块级已加载图片缓存 */
const loadedImageCache = new Set<string>();

interface PoiImageProps {
  src?: string;
  alt: string;
  category: StopCategory;
  className?: string;
  /** 占位图标尺寸 */
  iconClassName?: string;
  /** 降级占位时是否展示地点名大字 */
  showFallbackLabel?: boolean;
  /** 首屏核心封面图开启：eager 加载 */
  priority?: boolean;
}

/** 安全编码本地图片 URL（自动适配 Vite base 子路径） */
export function encodeAssetPath(rawPath: string): string {
  if (/^https?:\/\//i.test(rawPath) || rawPath.startsWith('data:')) {
    return rawPath;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const withBase =
    rawPath.startsWith('/') && !rawPath.startsWith(normalizedBase)
      ? `${normalizedBase}${rawPath.slice(1)}`
      : rawPath;
  return encodeURI(withBase);
}

const FALLBACK_ICON: Record<StopCategory, (cls: string) => React.ReactNode> = {
  landmark: (cls) => <Landmark className={cls} strokeWidth={1.6} />,
  park: (cls) => <Trees className={cls} strokeWidth={1.6} />,
  shopping: (cls) => <ShoppingBag className={cls} strokeWidth={1.6} />,
  citywalk: (cls) => <Footprints className={cls} strokeWidth={1.6} />,
  cafe: (cls) => <Coffee className={cls} strokeWidth={1.6} />,
  custom: (cls) => <MapPin className={cls} strokeWidth={1.6} />,
};

function cleanDisplayTitle(raw: string): string {
  return raw.replace(/（.*?）/g, '').replace(/\s*[|｜&—／/].*$/, '').trim() || raw.trim() || '上海';
}

export const PoiImage: React.FC<PoiImageProps> = ({
  src,
  alt,
  category,
  className = 'w-full h-full',
  iconClassName = 'w-5 h-5 text-white/90',
  showFallbackLabel = true,
  priority = false,
}) => {
  const allowRealPhoto = SHOW_UNVERIFIED_PHOTOS && Boolean(src);
  const encodedSrc = allowRealPhoto && src ? encodeAssetPath(src) : '';
  const [loaded, setLoaded] = useState(() =>
    Boolean(encodedSrc && (loadedImageCache.has(encodedSrc) || priority))
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(Boolean(encodedSrc && (loadedImageCache.has(encodedSrc) || priority)));
  }, [encodedSrc, priority]);

  const bgColor = JOURNAL_PLACEHOLDER_COLORS[category] || '#5B7C99';
  const enLabel = CATEGORY_EN_LABEL[category] || 'SHANGHAI';
  const displayTitle = cleanDisplayTitle(alt);

  // 合规手账风占位（主题色底 + 票根虚线框 + 邮戳圆环纹理 + 地点名大字）
  if (!allowRealPhoto || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden select-none ${className}`}
        style={{
          backgroundColor: bgColor,
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.14) 0.8px, transparent 0.8px), linear-gradient(135deg, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0.14) 100%)',
          backgroundSize: '10px 10px, 100% 100%',
        }}
        role="img"
        aria-label={alt}
      >
        {/* 票根内框（虚线） */}
        <div
          className="absolute inset-1.5 rounded-[inherit] pointer-events-none"
          style={{ border: '1px dashed rgba(250, 247, 240, 0.34)' }}
        />

        {/* 右上角复古淡邮戳纹理 */}
        <div
          className="absolute -top-3 -right-3 w-14 h-14 rounded-full pointer-events-none flex items-center justify-center -rotate-12"
          style={{
            border: '1.5px solid rgba(250, 247, 240, 0.28)',
            boxShadow: 'inset 0 0 0 3px transparent, inset 0 0 0 4px rgba(250, 247, 240, 0.16)',
          }}
        >
          <span className="text-[6px] font-mono font-bold tracking-[0.12em] text-white/30">
            沪逛
          </span>
        </div>

        {/* 左下角微光圆晕 */}
        <div className="absolute -bottom-6 -left-6 w-16 h-16 rounded-full bg-white/8 pointer-events-none" />

        {/* 核心视觉：分类图标 + 地点名大字 + 英文小标 */}
        <div className="relative z-10 flex flex-col items-center justify-center px-2.5 text-center max-w-full">
          <div className="opacity-90 mb-1">{FALLBACK_ICON[category](iconClassName)}</div>
          {showFallbackLabel && (
            <>
              <span
                className="font-serif-cn font-bold text-[#FAF7F0] tracking-wide leading-snug break-words max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
                style={{
                  fontSize:
                    displayTitle.length >= 10
                      ? 'clamp(9.5px, 1.5cqw, 13px)'
                      : displayTitle.length >= 7
                      ? 'clamp(10px, 1.8cqw, 16px)'
                      : 'clamp(11px, 2.2cqw, 20px)',
                }}
              >
                {displayTitle}
              </span>
              <span className="mt-0.5 text-[7.5px] font-mono tracking-[0.2em] text-[#FAF7F0]/70 uppercase">
                {enLabel}
              </span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EDE7DC] ${className}`}>
      {!loaded && !priority && (
        <div className="absolute inset-0 bg-gradient-to-br from-[#F2EDE4] via-[#E8E0D4] to-[#EFEAE0] animate-pulse" />
      )}
      <img
        src={encodedSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={() => {
          loadedImageCache.add(encodedSrc);
          setLoaded(true);
        }}
        onError={() => {
          setFailed(true);
        }}
        className={`w-full h-full object-cover transition-opacity duration-300 ease-out ${
          loaded || priority ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

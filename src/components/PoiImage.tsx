import React, { useEffect, useState } from 'react';
import { Coffee, Footprints, Landmark, MapPin, ShoppingBag, Trees } from 'lucide-react';
import { CATEGORY_META, StopCategory } from '../types';

/** 模块级已加载图片缓存：避免切换分类/返回首页时重复闪白 */
const loadedImageCache = new Set<string>();

interface PoiImageProps {
  src?: string;
  alt: string;
  category: StopCategory;
  className?: string;
  /** 占位图标尺寸 */
  iconClassName?: string;
  /** 降级占位时是否展示下方标签文案 */
  showFallbackLabel?: boolean;
  /** 首屏核心封面图开启：eager 加载 + fetchPriority="high" + 初始不透明 */
  priority?: boolean;
}

/** 安全编码本地图片 URL（自动适配 Vite base 子路径，保留 & 等合法路径字符） */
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

export const PoiImage: React.FC<PoiImageProps> = ({
  src,
  alt,
  category,
  className = 'w-full h-full',
  iconClassName = 'w-10 h-10 text-white/90',
  showFallbackLabel = true,
  priority = false,
}) => {
  const encodedSrc = src ? encodeAssetPath(src) : '';
  const [loaded, setLoaded] = useState(() =>
    Boolean(encodedSrc && (loadedImageCache.has(encodedSrc) || priority))
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(Boolean(encodedSrc && (loadedImageCache.has(encodedSrc) || priority)));
  }, [encodedSrc, priority]);

  const meta = CATEGORY_META[category];

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden ${className}`}
        style={{ background: meta.gradient }}
      >
        <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-white/10" />
        <div className="absolute -bottom-8 -left-5 w-20 h-20 rounded-full bg-black/10" />
        {FALLBACK_ICON[category](iconClassName)}
        {showFallbackLabel && (
          <span className="mt-1.5 px-2 text-center text-[10px] tracking-[0.14em] text-white/85 font-medium truncate max-w-full">
            {alt}
          </span>
        )}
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
          console.warn('[PoiImage] 图片加载失败:', encodedSrc, `(${alt})`);
          setFailed(true);
        }}
        className={`w-full h-full object-cover transition-opacity duration-300 ease-out ${
          loaded || priority ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

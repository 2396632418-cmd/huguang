import React from 'react';
import { StopCategory } from '../types';

interface StampSvgProps {
  poiId: string;
  name: string;
  category: StopCategory;
  dateText: string;
  checked?: boolean;
  rotationDeg?: number;
  size?: number;
  /** 可选指定印泥主色（如 #1E4D3B / #B84A39 / #2B4C7E） */
  inkOverride?: string;
  /** 可选指定形状变体（0: 圆邮戳, 1: 长方藏书票, 2: 方邮票齿边） */
  variant?: 0 | 1 | 2;
  /** 是否刚盖章，触发“啪”下落微动效 */
  justStamped?: boolean;
}

/** 复古低饱和印泥色映射（全 HEX 确保 html2canvas 完美渲染） */
const INK_COLORS: Record<StopCategory, string> = {
  landmark: '#B24C3C', // 朱砂红
  park: '#4A6B4D',     // 墨绿
  shopping: '#C26C36', // 琥珀棕橙
  citywalk: '#436582', // 靛蓝灰
  cafe: '#7A5640',     // 深咖啡
  custom: '#3D3D3D',   // 碳灰墨
};

/** 知名地标专属极简 SVG 线稿图标 */
function renderLandmarkMotif(poiId: string, category: StopCategory, stroke: string) {
  switch (poiId) {
    case 'wukang-mansion':
    case 'wukang-road':
      // 武康大楼船形剪影
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 29V15l7-6 7 6v14" />
          <path d="M9 29h20" />
          <path d="M16 18h6M16 22h6M19 9v20" />
        </g>
      );
    case 'the-bund':
    case 'waibaidu-bridge':
      // 外滩钟楼轮廓
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 29V14h12v15" />
          <path d="M15 14l4-6 4 6" />
          <circle cx="19" cy="19" r="3" />
          <path d="M19 17.5V19l1.2 1" />
          <path d="M9 29h20" />
        </g>
      );
    case 'tianai-road':
      // 甜爱路爱心邮筒
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="14" y="13" width="10" height="16" rx="4" />
          <path d="M16.5 19c0-1.4 2.5-1.6 2.5 0 0-1.6 2.5-1.4 2.5 0 0 2-2.5 3.3-2.5 3.3S16.5 21 16.5 19z" />
          <path d="M16 16h6" />
        </g>
      );
    case 'oriental-pearl':
      // 东方明珠
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 6v23" />
          <circle cx="19" cy="13" r="2.2" />
          <circle cx="19" cy="21" r="3.4" />
          <path d="M13 29l4.5-6M25 29l-4.5-6" />
        </g>
      );
    case 'xintiandi':
    case 'zhangyuan-fengshengli':
      // 石库门门头
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 29V15l9-5 9 5v14" />
          <path d="M15 29v-9a4 4 0 0 1 8 0v9" />
          <path d="M12 15h14" />
        </g>
      );
    case 'gongqing-forest':
      // 共青森林松树
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 8l-6 8h4l-5 7h14l-5-7h4l-6-8z" />
          <path d="M19 23v6" />
        </g>
      );
    case 'jingan-temple':
      // 静安寺金顶
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 17c4-2 6-5 9-9 3 4 5 7 9 9" />
          <path d="M12 17v12h14V17" />
          <path d="M17 29v-5h4v5" />
        </g>
      );
    default:
      break;
  }

  // 通用分类极简线稿
  if (category === 'park') {
    return (
      <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 9c6 2 8 9 3 15-3 3-8 2-10-2 0-6 2-11 7-13z" />
        <path d="M19 13v15M19 20l3-2" />
      </g>
    );
  }
  if (category === 'shopping') {
    return (
      <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 14h14l-1.5 14h-11L12 14z" />
        <path d="M15.5 14v-2a3.5 3.5 0 0 1 7 0v2" />
      </g>
    );
  }
  if (category === 'citywalk') {
    return (
      <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="15" cy="16" rx="2.4" ry="3.8" transform="rotate(-12 15 16)" />
        <ellipse cx="23" cy="22" rx="2.4" ry="3.8" transform="rotate(10 23 22)" />
        <circle cx="14.5" cy="22" r="1.1" />
        <circle cx="22.5" cy="27.5" r="1.1" />
      </g>
    );
  }
  if (category === 'landmark') {
    return (
      <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 29V18a8 8 0 0 1 16 0v11" />
        <path d="M9 29h20M19 10V7" />
      </g>
    );
  }
  return (
    <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 28s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z" />
      <circle cx="19" cy="16" r="2.3" />
    </g>
  );
}

/**
 * 极简线稿「上海地标印章」组件
 * - 已打卡：朱砂红 / 墨绿 / 靛蓝实章
 * - 未打卡：浅灰虚线留白章位
 */
export const StampSvg: React.FC<StampSvgProps> = ({
  poiId,
  name,
  category,
  dateText,
  checked = false,
  rotationDeg = 0,
  size = 86,
  inkOverride,
  variant,
  justStamped = false,
}) => {
  const shortName = name.replace(/（.*?）/g, '').slice(0, 6);
  const activeInk = inkOverride || INK_COLORS[category];
  const ink = checked ? activeInk : '#B5AFA4';
  const fillBg = checked ? `${activeInk}16` : 'transparent';
  const dash = checked ? undefined : '3 3';
  const shapeVariant: 0 | 1 | 2 =
    variant !== undefined
      ? variant
      : poiId.length % 3 === 1 && category !== 'park'
      ? 1
      : poiId.length % 3 === 2
      ? 2
      : 0;
  const isRect = shapeVariant === 1;
  const isSquareStamp = shapeVariant === 2;

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${isRect ? Math.round(size * 0.86) : size}px`,
        transform: `rotate(${rotationDeg}deg)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        transition: 'transform 0.2s ease, opacity 0.2s ease',
      }}
    >
      <div
        className={justStamped ? 'stamp-slam' : undefined}
        style={{ width: '100%', height: '100%' }}
      >
        <svg
          viewBox={isRect ? '0 0 92 78' : '0 0 84 84'}
          width="100%"
          height="100%"
          style={{ overflow: 'visible' }}
        >
          {isRect ? (
            <>
              {/* 长方藏书票章 */}
              <rect
                x="3"
                y="3"
                width="86"
                height="72"
                rx="8"
                fill={fillBg}
                stroke={ink}
                strokeWidth="2.4"
                strokeDasharray={dash}
              />
              <rect
                x="8.5"
                y="8.5"
                width="75"
                height="61"
                rx="5"
                fill="none"
                stroke={ink}
                strokeWidth="0.95"
                strokeDasharray={dash}
              />
              <g transform="translate(27, 7)">{renderLandmarkMotif(poiId, category, ink)}</g>
              <text
                x="46"
                y="52"
                textAnchor="middle"
                fontSize={shortName.length >= 5 ? '10.2' : '11.5'}
                fontWeight="700"
                fill={ink}
                fontFamily='"Noto Serif SC", "Songti SC", Georgia, serif'
              >
                {shortName}
              </text>
              <text
                x="46"
                y="63.5"
                textAnchor="middle"
                fontSize="7.2"
                fontWeight="600"
                letterSpacing="0.8"
                fill={ink}
              >
                {checked ? dateText : '点此盖章'}
              </text>
            </>
          ) : isSquareStamp ? (
            <>
              {/* 复古方邮票齿边章 */}
              <rect
                x="5"
                y="5"
                width="74"
                height="74"
                rx="4"
                fill={fillBg}
                stroke={ink}
                strokeWidth="2.2"
                strokeDasharray={checked ? '4 2.2' : '3 3'}
              />
              <rect
                x="10.5"
                y="10.5"
                width="63"
                height="63"
                rx="3"
                fill="none"
                stroke={ink}
                strokeWidth="1.2"
                strokeDasharray={dash}
              />
              <g transform="translate(23, 12)">{renderLandmarkMotif(poiId, category, ink)}</g>
              <text
                x="42"
                y="55"
                textAnchor="middle"
                fontSize={shortName.length >= 5 ? '9.8' : '11'}
                fontWeight="700"
                fill={ink}
                fontFamily='"Noto Serif SC", "Songti SC", Georgia, serif'
              >
                {shortName}
              </text>
              <text
                x="42"
                y="66.5"
                textAnchor="middle"
                fontSize="7"
                fontWeight="600"
                letterSpacing="0.8"
                fill={ink}
              >
                {checked ? dateText : '点此盖章'}
              </text>
            </>
          ) : (
            <>
              {/* 圆形纪念邮戳章 */}
              <circle
                cx="42"
                cy="42"
                r="38.5"
                fill={fillBg}
                stroke={ink}
                strokeWidth="2.4"
                strokeDasharray={dash}
              />
              <circle
                cx="42"
                cy="42"
                r="32.5"
                fill="none"
                stroke={ink}
                strokeWidth="0.95"
                strokeDasharray={dash}
              />
              <g transform="translate(23, 11)">{renderLandmarkMotif(poiId, category, ink)}</g>
              <text
                x="42"
                y="54.5"
                textAnchor="middle"
                fontSize={shortName.length >= 5 ? '9.6' : '10.8'}
                fontWeight="700"
                fill={ink}
                fontFamily='"Noto Serif SC", "Songti SC", Georgia, serif'
              >
                {shortName}
              </text>
              <text
                x="42"
                y="66"
                textAnchor="middle"
                fontSize="7"
                fontWeight="600"
                letterSpacing="0.8"
                fill={ink}
              >
                {checked ? dateText : '点此盖章'}
              </text>
            </>
          )}
        </svg>
      </div>
    </div>
  );
};

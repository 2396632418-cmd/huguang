import React, { useState } from 'react';
import {
  Layers,
  MapPinPlus,
  Maximize2,
  PenTool,
  Trash2,
} from 'lucide-react';
import { MapStyle, TravelMode } from '../types';
import { TRANSPORT_OPTIONS } from '../utils/transport';

interface BottomDockProps {
  travelMode: TravelMode;
  onModeChange: (mode: TravelMode) => void;
  isDrawMode: boolean;
  onToggleDrawMode: () => void;
  isAddPinMode: boolean;
  onToggleAddPinMode: () => void;
  mapStyle: MapStyle;
  onMapStyleChange: (style: MapStyle) => void;
  freehandCount: number;
  onClearFreehand: () => void;
  onFitBounds: () => void;
}

const STYLE_LABELS: Record<MapStyle, string> = {
  sand: '高德浅色',
  light: '极简灰白',
  osm: 'OSM 街道',
};

export const BottomDock: React.FC<BottomDockProps> = ({
  travelMode,
  onModeChange,
  isDrawMode,
  onToggleDrawMode,
  isAddPinMode,
  onToggleAddPinMode,
  mapStyle,
  onMapStyleChange,
  freehandCount,
  onClearFreehand,
  onFitBounds,
}) => {
  const [showStyleMenu, setShowStyleMenu] = useState(false);

  return (
    <div className="hidden">
      {/* 模式提示条 */}
      {(isDrawMode || isAddPinMode) && (
        <div className="pointer-events-auto glass-pill px-4 py-1.5 rounded-full text-[12px] font-medium flex items-center gap-2 text-[#2C2C2C]">
          <span className="w-2 h-2 rounded-full bg-[#C86D51] animate-pulse" />
          {isDrawMode ? (
            <>
              <span>手绘模式已开启：在地图上按住鼠标自由画出虚线轨迹</span>
              {freehandCount > 0 && (
                <button
                  type="button"
                  onClick={onClearFreehand}
                  className="ml-1 inline-flex items-center gap-1 text-[#C86D51] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  清空({freehandCount})
                </button>
              )}
            </>
          ) : (
            <span>加点模式已开启：点击地图任意位置即可添加自定义漫游点位</span>
          )}
        </div>
      )}

      {/* 图层选择器浮层 */}
      {showStyleMenu && (
        <div className="pointer-events-auto glass-panel rounded-2xl p-1.5 flex items-center gap-1">
          {(['sand', 'light', 'osm'] as MapStyle[]).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => {
                onMapStyleChange(style);
                setShowStyleMenu(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-[12px] font-medium transition-all cursor-pointer ${
                mapStyle === style
                  ? 'bg-[#2C2C2C] text-[#FAF7F1]'
                  : 'text-[#554E46] hover:bg-black/5'
              }`}
            >
              {STYLE_LABELS[style]}
            </button>
          ))}
        </div>
      )}

      {/* 主操作胶囊 */}
      <div className="pointer-events-auto glass-pill rounded-full p-1.5 flex items-center gap-1 max-w-[92vw] overflow-x-auto no-scrollbar">
        {/* 5 种交通方式切换：步行 / 骑行 / 地铁 / 公交 / 打车 */}
        <div className="flex items-center bg-[#E8F0EC] rounded-full p-0.5 border border-[#1E4D3B]/15 shrink-0">
          {TRANSPORT_OPTIONS.map((opt) => {
            const active = travelMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onModeChange(opt.key)}
                title={opt.key === 'metro' ? '2026.12.01 上海轨交新票价估算' : `${opt.label}模式`}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11.5px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1E4D3B] text-[#FAF7F0] shadow-sm'
                    : 'text-[#5C6B63] hover:text-[#1F2924]'
                }`}
              >
                <span className="text-[12px] leading-none">{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="w-[1px] h-5 bg-[#2C2C2C]/10 mx-0.5 shrink-0" />

        {/* 自由加点 */}
        <button
          type="button"
          onClick={onToggleAddPinMode}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            isAddPinMode
              ? 'bg-[#2C2C2C] text-[#FAF7F1] shadow-sm'
              : 'text-[#4A453F] hover:bg-black/5'
          }`}
        >
          <MapPinPlus className="w-3.5 h-3.5 shrink-0" />
          <span>点图加点</span>
        </button>

        {/* 手绘轨迹 */}
        <button
          type="button"
          onClick={onToggleDrawMode}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            isDrawMode
              ? 'bg-[#C86D51] text-[#FFFDF9] shadow-sm'
              : 'text-[#4A453F] hover:bg-black/5'
          }`}
        >
          <PenTool className="w-3.5 h-3.5 shrink-0" />
          <span>手绘轨迹</span>
        </button>

        <div className="w-[1px] h-5 bg-[#2C2C2C]/10 mx-0.5 shrink-0" />

        {/* 图层切换 */}
        <button
          type="button"
          onClick={() => setShowStyleMenu((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            showStyleMenu ? 'bg-[#2C2C2C] text-[#FAF7F1]' : 'text-[#4A453F] hover:bg-black/5'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{STYLE_LABELS[mapStyle]}</span>
        </button>

        {/* 全览路线 */}
        <button
          type="button"
          onClick={onFitBounds}
          title="缩放至整条路线视野"
          className="p-2 rounded-full text-[#4A453F] hover:bg-black/5 transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

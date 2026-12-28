import { TravelMode } from '../types';

export interface TransportMeta {
  key: TravelMode;
  emoji: string;
  label: string;
  shortLabel: string;
}

export const TRANSPORT_OPTIONS: TransportMeta[] = [
  { key: 'walk', emoji: '🚶', label: '步行', shortLabel: '步行' },
  { key: 'bike', emoji: '🚲', label: '骑行', shortLabel: '骑行' },
  { key: 'metro', emoji: '🚇', label: '地铁', shortLabel: '地铁' },
  { key: 'bus', emoji: '🚌', label: '公交', shortLabel: '公交' },
  { key: 'taxi', emoji: '🚕', label: '打车', shortLabel: '打车' },
];

export const TRANSPORT_META: Record<TravelMode, TransportMeta> = {
  walk: TRANSPORT_OPTIONS[0],
  bike: TRANSPORT_OPTIONS[1],
  metro: TRANSPORT_OPTIONS[2],
  bus: TRANSPORT_OPTIONS[3],
  taxi: TRANSPORT_OPTIONS[4],
};

/**
 * 2026年12月1日 上海轨交新票价阶梯（按里程 d km 计算）
 * 0-4km: 3元 | 4-8km: 4元 | 8-12km: 5元 | 12-16km: 6元 | 16-23km: 7元
 * 23-30km: 8元 | 30-40km: 9元 | 40-50km: 10元 | >50km: 每15km加1元
 */
export function calcShanghaiMetroFare(distanceKm: number): number {
  const d = Math.max(0, distanceKm);
  if (d <= 0) return 0;
  if (d <= 4) return 3;
  if (d <= 8) return 4;
  if (d <= 12) return 5;
  if (d <= 16) return 6;
  if (d <= 23) return 7;
  if (d <= 30) return 8;
  if (d <= 40) return 9;
  if (d <= 50) return 10;
  return 10 + Math.ceil((d - 50) / 15);
}

export interface TransportEstimate {
  mode: TravelMode;
  emoji: string;
  label: string;
  km: number;
  minutes: number;
  /** 数值型估算车费（元），用于顶部总花费累加 */
  cost: number;
  /** 展示用车费文案（如 ¥0 / ~¥1.5 / ¥4 / ¥2~4 / ~¥19） */
  costText: string;
  /** 小字补充提示 */
  subTip?: string;
  /** 步行距离过远或跨江时的橙色建议提示 */
  warningText?: string;
  isEstimated: boolean;
}

/** 根据估算道路/轨交里程 d（km）与交通方式，计算耗时（分钟）和票价（元） */
export function estimateTransport(
  distanceKm: number,
  mode: TravelMode,
  crossRiver = false
): TransportEstimate {
  const d = Number(Math.max(0, distanceKm).toFixed(2));
  const meta = TRANSPORT_META[mode];

  if (d <= 0) {
    return {
      mode,
      emoji: meta.emoji,
      label: meta.label,
      km: 0,
      minutes: 0,
      cost: 0,
      costText: '¥0',
      isEstimated: false,
    };
  }

  switch (mode) {
    case 'walk': {
      // 按约 80 米/分钟计算真实步行耗时，禁止硬编码固定分钟
      const minutes = Math.max(1, Math.round((d * 1000) / 80));
      const tooFar = d > 2.5 || crossRiver;
      return {
        mode,
        emoji: meta.emoji,
        label: meta.label,
        km: d,
        minutes,
        cost: 0,
        costText: '¥0',
        warningText: tooFar
          ? crossRiver
            ? '跨黄浦江，建议切地铁/公交'
            : '距离较远，建议切地铁/公交'
          : undefined,
        isEstimated: false,
      };
    }

    case 'bike': {
      const minutes = Math.max(1, Math.ceil((d / 13) * 60));
      // 前 15 分钟 1.5 元，之后每 15 分钟 +1 元
      const extraBlocks = minutes > 15 ? Math.ceil((minutes - 15) / 15) : 0;
      const cost = Number((1.5 + extraBlocks * 1).toFixed(1));
      return {
        mode,
        emoji: meta.emoji,
        label: meta.label,
        km: d,
        minutes,
        cost,
        costText: `~¥${Number.isInteger(cost) ? cost : cost.toFixed(1)}`,
        isEstimated: true,
      };
    }

    case 'metro': {
      const minutes = 8 + Math.ceil((d / 30) * 60);
      const cost = calcShanghaiMetroFare(d);
      return {
        mode,
        emoji: meta.emoji,
        label: meta.label,
        km: d,
        minutes,
        cost,
        costText: `¥${cost}`,
        subTip: '交通卡/乘车码满90元9折',
        isEstimated: false,
      };
    }

    case 'bus': {
      const minutes = 6 + Math.ceil((d / 16) * 60);
      const isLongSuburb = d > 15;
      const cost = isLongSuburb ? 3 : 2;
      return {
        mode,
        emoji: meta.emoji,
        label: meta.label,
        km: d,
        minutes,
        cost,
        costText: isLongSuburb ? '¥2~4' : '¥2',
        isEstimated: isLongSuburb,
      };
    }

    case 'taxi': {
      const minutes = 3 + Math.ceil((d / 25) * 60);
      const extraKm = Math.max(0, d - 3);
      const cost = Math.round(16 + extraKm * 2.7);
      return {
        mode,
        emoji: meta.emoji,
        label: meta.label,
        km: d,
        minutes,
        cost,
        costText: `~¥${cost}`,
        subTip: '估（非实时报价）',
        isEstimated: true,
      };
    }
  }
}

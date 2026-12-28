import { BlindBoxWeather } from './blindBox';

export interface ShanghaiLiveWeather {
  condition: BlindBoxWeather;
  emoji: string;
  label: string;
  tempC: number | null;
  windKmh: number | null;
  isLive: boolean;
}

const FALLBACK_WEATHER: ShanghaiLiveWeather = {
  condition: 'sunny',
  emoji: '☀️',
  label: '晴',
  tempC: null,
  windKmh: null,
  isLive: false,
};

/** 根据 WMO weather_code 映射为「沪逛」三档天气场景 */
function mapWmoCode(code: number, tempC: number, windKmh: number): Pick<ShanghaiLiveWeather, 'condition' | 'emoji' | 'label'> {
  // 雨雪 / 雷暴 / 阵雨
  if (
    (code >= 51 && code <= 67) ||
    (code >= 71 && code <= 77) ||
    (code >= 80 && code <= 99)
  ) {
    if (code >= 71 && code <= 77) return { condition: 'rainy', emoji: '❄️', label: '雪' };
    return { condition: 'rainy', emoji: '🌧️', label: '雨' };
  }
  // 降温或大风
  if (tempC <= 8 || windKmh >= 24) {
    return { condition: 'windy', emoji: '💨', label: windKmh >= 24 ? '大风' : '降温' };
  }
  if (code === 0) return { condition: 'sunny', emoji: '☀️', label: '晴' };
  if (code === 1 || code === 2) return { condition: 'sunny', emoji: '⛅', label: '多云' };
  return { condition: 'sunny', emoji: '☁️', label: '阴' };
}

/** 从免 Key 的 Open-Meteo API 获取上海实时天气（失败优雅降级） */
export async function fetchShanghaiWeather(): Promise<ShanghaiLiveWeather> {
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=31.2304&longitude=121.4737&current=temperature_2m,weather_code,wind_speed_10m&timezone=Asia%2FShanghai';
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return FALLBACK_WEATHER;
    const data = await res.json();
    const cur = data?.current;
    if (!cur || typeof cur.weather_code !== 'number') return FALLBACK_WEATHER;
    const tempC = typeof cur.temperature_2m === 'number' ? Math.round(cur.temperature_2m) : null;
    const windKmh = typeof cur.wind_speed_10m === 'number' ? Math.round(cur.wind_speed_10m) : 0;
    const mapped = mapWmoCode(cur.weather_code, tempC ?? 18, windKmh);
    return {
      ...mapped,
      tempC,
      windKmh,
      isLive: true,
    };
  } catch {
    return FALLBACK_WEATHER;
  }
}

export type DayTimeSlot = 'morning' | 'midday' | 'afternoon' | 'evening';

/** 判断当前上海本地时间段，用于盲盒「此时此刻」智能加权 */
export function getCurrentTimeSlot(now: Date = new Date()): {
  slot: DayTimeSlot;
  label: string;
  tip: string;
} {
  const h = now.getHours();
  if (h < 10) {
    return { slot: 'morning', label: '上午时段', tip: '优先推梧桐区避人潮、公园吸氧线' };
  }
  if (h >= 14 && h < 16) {
    return { slot: 'afternoon', label: '午后时段', tip: '优先推咖啡逛店、室内看展线' };
  }
  if (h >= 16) {
    return { slot: 'evening', label: '傍晚/夜游', tip: '已优先推荐夜上海与蓝调时刻路线' };
  }
  return { slot: 'midday', label: '午间时段', tip: '为你均衡搭配顺路慢行方案' };
}

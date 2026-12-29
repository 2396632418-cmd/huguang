/**
 * 2026年12月1日起生效的上海地铁最新阶梯票价计算（纯函数）
 * - 0 < d <= 4   → ¥3
 * - 4 < d <= 8   → ¥4
 * - 8 < d <= 12  → ¥5
 * - 12 < d <= 16 → ¥6
 * - 16 < d <= 23 → ¥7
 * - 23 < d <= 30 → ¥8
 * - 30 < d <= 40 → ¥9
 * - 40 < d <= 50 → ¥10
 * - d > 50       → 10 + Math.ceil((d - 50) / 15)
 */
export function calculateShanghaiMetroFare(distanceKm: number): number {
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

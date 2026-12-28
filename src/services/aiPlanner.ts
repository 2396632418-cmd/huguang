import { PoiItem, TravelMode } from '../types';

export interface AiPlanRequest {
  prompt: string;
  budgetHint?: number;
  preferredMode?: TravelMode;
  rainyDay?: boolean;
}

export interface AiPlanResult {
  status: 'coming_soon' | 'ready';
  title: string;
  summary: string;
  suggestedPoiIds: string[];
  estimatedBudget: number;
  mode: TravelMode;
}

/**
 * 纯前端本地意图解析器（无 Coming Soon 空壳）
 * 支持输入如「杨浦区 公园」「免费 看展」「夜游 外滩」等组合词，立即从真实 POI 库返回匹配推荐
 */
export async function planRouteWithAI(
  request: AiPlanRequest,
  availablePois: PoiItem[]
): Promise<AiPlanResult> {
  const q = request.prompt.trim().toLowerCase();
  const matched = availablePois.filter((p) => {
    if (p.isCustom) return false;
    let score = 0;
    if (q.includes('免费') || q.includes('0元') || q.includes('穷逛')) {
      if (p.ticketPrice === 0) score += 2;
      else return false;
    }
    if (q.includes('雨') || q.includes('室内')) {
      if (p.vibeTags?.includes('室内不怕下雨') || p.category === 'shopping') score += 2;
    }
    if (q.includes('公园') || q.includes('草坪') || q.includes('发呆')) {
      if (p.category === 'park') score += 3;
    }
    if (q.includes('看展') || q.includes('博物馆') || q.includes('美术馆')) {
      if (/博物馆|美术馆|艺术|纪念馆|展览/.test(p.name + p.description)) score += 3;
    }
    if (q.includes('徐汇') && p.district.includes('徐汇')) score += 3;
    if (q.includes('黄浦') && p.district.includes('黄浦')) score += 3;
    if (q.includes('静安') && p.district.includes('静安')) score += 3;
    if (q.includes('浦东') && p.district.includes('浦东')) score += 3;
    if (q.includes('杨浦') && p.district.includes('杨浦')) score += 3;
    if (q.includes('虹口') && p.district.includes('虹口')) score += 3;
    if (q.includes('长宁') && p.district.includes('长宁')) score += 3;
    return score >= 2;
  });

  const picks = (matched.length >= 2 ? matched : availablePois.filter((p) => !p.isCustom)).slice(0, 4);
  const names = picks.map((p) => p.name).join(' → ');
  const estBudget = picks.reduce((sum, p) => sum + (p.ticketPrice || 0), 0);

  return {
    status: 'ready',
    title: '本地意图解析结果',
    summary: `为你从真实上海地点库中匹配到 ${picks.length} 站：${names}（预估门票 ¥${estBudget}）。`,
    suggestedPoiIds: picks.map((p) => p.id),
    estimatedBudget: estBudget,
    mode: request.preferredMode ?? 'walk',
  };
}

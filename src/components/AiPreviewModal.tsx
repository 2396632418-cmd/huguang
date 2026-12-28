import React, { useState } from 'react';
import { Calendar, CheckCircle2, CloudRain, Compass, Sparkles, Wallet, X } from 'lucide-react';
import { ALL_POIS } from '../data/pois';
import { RECOMMENDED_ROUTES } from '../data/recommendedRoutes';
import { planRouteWithAI } from '../services/aiPlanner';

interface AiPreviewModalProps {
  open: boolean;
  initialPrompt?: string;
  onClose: () => void;
  onTryPreset: () => void;
}

const EXAMPLE_PROMPTS = [
  '周五下午想在徐汇看展+喝咖啡，预算100元内',
  '周日带爸妈轻松逛，少走路、能坐下休息',
  '下雨天不想淋雨，求室内好拍又好逛的半日线',
];

export const AiPreviewModal: React.FC<AiPreviewModalProps> = ({
  open,
  initialPrompt = '',
  onClose,
  onTryPreset,
}) => {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [previewMsg, setPreviewMsg] = useState<string | null>(null);

  if (!open) return null;

  const handlePreview = async () => {
    const res = await planRouteWithAI({ prompt: prompt || EXAMPLE_PROMPTS[0] }, ALL_POIS);
    setPreviewMsg(res.summary);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-enter"
      style={{ backgroundColor: 'rgba(40, 36, 32, 0.36)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] rounded-[24px] sign-card p-6 sm:p-7 relative card-pop-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#5B544C] cursor-pointer"
          aria-label="关闭"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1E4D3B]/10 text-[#1E4D3B] text-[11.5px] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          本地意图解析 · 即时匹配
        </div>

        <h3 className="mt-3 text-[22px] font-bold text-[#2C2C2C] font-serif-cn">
          智能路线速搜
        </h3>
        <p className="mt-1.5 text-[13px] text-[#6A635A] leading-relaxed">
          输入片区、主题或预算（如“徐汇 看展”“免费 公园”“夜游”），立即从 {ALL_POIS.length}+ 处上海地点与 {RECOMMENDED_ROUTES.length} 条精选路线中为你匹配方案。
        </p>

        {/* 能力亮点网格 */}
        <div className="grid grid-cols-2 gap-2.5 mt-4">
          {[
            { icon: <Wallet className="w-3.5 h-3.5 text-[#D9824C]" />, text: '自动控预算与人均花费' },
            { icon: <Calendar className="w-3.5 h-3.5 text-[#5F7A61]" />, text: '避开周一闭馆自动排期' },
            { icon: <CloudRain className="w-3.5 h-3.5 text-[#5B7C99]" />, text: '雨天室内备选智能切换' },
            { icon: <Compass className="w-3.5 h-3.5 text-[#B85A4A]" />, text: '地理顺路度优化不折返' },
          ].map((item) => (
            <div
              key={item.text}
              className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#FFFDF9]/85 border border-white/80 text-[12px] text-[#4A453F]"
            >
              {item.icon}
              <span>{item.text}</span>
            </div>
          ))}
        </div>

        {/* 拟真输入框体验 */}
        <div className="mt-4">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              setPreviewMsg(null);
            }}
            placeholder="周五下午想在徐汇看展+喝咖啡，预算100元内..."
            className="w-full rounded-2xl bg-[#FFFDF9]/92 border border-white px-4 py-3 text-[13px] text-[#2C2C2C] placeholder:text-[#9C948A] outline-none resize-none shadow-inner focus:border-[#C86D51]/45"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {EXAMPLE_PROMPTS.map((eg) => (
              <button
                key={eg}
                type="button"
                onClick={() => {
                  setPrompt(eg);
                  setPreviewMsg(null);
                }}
                className="text-[10.5px] px-2.5 py-1 rounded-full bg-[#EFEAE0]/90 text-[#5C554C] hover:bg-[#E5DEC9] transition-colors cursor-pointer"
              >
                {eg}
              </button>
            ))}
          </div>
        </div>

        {previewMsg && (
          <div className="mt-3.5 rounded-2xl bg-[#5F7A61]/10 border border-[#5F7A61]/25 p-3 flex items-start gap-2 text-[12px] text-[#3F5241] leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-[#5F7A61] shrink-0 mt-0.5" />
            <span>{previewMsg}</span>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePreview}
            className="flex-1 py-2.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[13px] font-semibold hover:bg-[#173D2F] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4 text-[#C89B54]" />
            抢先体验解析预告
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onTryPreset();
            }}
            className="px-4 py-2.5 rounded-full sign-pill text-[13px] font-medium cursor-pointer"
          >
            先逛预设路线
          </button>
        </div>
      </div>
    </div>
  );
};

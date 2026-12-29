import React, { useState } from 'react';
import { Compass, MessageCircle, PlaySquare, Share2 } from 'lucide-react';

/** 备案号留空位配置（后续正式备案完成后填写即可） */
const ICP_FILING_TEXT = '';

interface SiteFooterProps {
  onGoHome: () => void;
  onGoMap: () => void;
  onGoMyRoutes: () => void;
  onGoFaq: () => void;
  onToast: (msg: string) => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  onGoHome,
  onGoMap,
  onGoMyRoutes,
  onGoFaq,
  onToast,
}) => {
  const [subEmail, setSubEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [policyModal, setPolicyModal] = useState<string | null>(null);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subEmail.trim())) {
      onToast('请输入有效的邮箱地址再订阅');
      return;
    }
    try {
      localStorage.setItem('huguang_newsletter_email', subEmail.trim());
    } catch {
      // 忽略
    }
    setSubscribed(true);
    setSubEmail('');
    onToast('已保存邮箱到本地演示（暂未接入邮件发送服务）');
  };

  return (
    <footer className="w-full bg-[#1E4D3B] text-white mt-14">
      <div className="max-w-[1240px] mx-auto px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* 列 1：品牌 */}
          <div className="lg:col-span-3 space-y-3">
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-white text-[#1E4D3B] flex items-center justify-center shrink-0">
                <Compass className="w-[18px] h-[18px]" strokeWidth={2.2} />
              </div>
              <div className="leading-none">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[17px] font-extrabold tracking-tight">沪逛</span>
                  <span className="text-[10px] tracking-[0.16em] text-white/80 font-semibold">
                    HUGUANG
                  </span>
                </div>
                <div className="text-[10px] text-white/70 mt-0.5">上海本地人漫游指南</div>
              </div>
            </button>

            <p className="text-[13px] text-white/85 pt-1">让每一次周末，都值得出门。</p>

            <div className="flex items-center gap-2.5 pt-1">
              {[
                { label: '小红书', icon: <Share2 className="w-3.5 h-3.5" /> },
                { label: '微信', icon: <MessageCircle className="w-3.5 h-3.5" /> },
                { label: '抖音', icon: <PlaySquare className="w-3.5 h-3.5" /> },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => onToast(`即将开放「沪逛」官方${s.label}账号`)}
                  title={s.label}
                  className="w-8 h-8 rounded-full border border-white/25 hover:bg-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  {s.icon}
                </button>
              ))}
            </div>
          </div>

          {/* 列 2：探索导航（全部指向真实页面） */}
          <div className="lg:col-span-2">
            <h4 className="text-[14px] font-bold text-white mb-3.5">探索导航</h4>
            <ul className="space-y-2.5 text-[13px] text-white/75">
              {[
                { label: '首页抽签', action: onGoHome },
                { label: '探索地图', action: onGoMap },
                { label: '我的自选与卡册', action: onGoMyRoutes },
                { label: '人气榜单', action: () => { window.location.hash = '#/rankings'; } },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* 列 3：帮助中心（全部指向真实页面） */}
          <div className="lg:col-span-2">
            <h4 className="text-[14px] font-bold text-white mb-3.5">帮助中心</h4>
            <ul className="space-y-2.5 text-[13px] text-white/75">
              {[
                { label: '常见问题', action: onGoFaq },
                { label: '沪逛论坛', action: () => { window.location.hash = '#/forum'; } },
                { label: '路线规划器', action: onGoMap },
                { label: '隐私说明', action: () => setPolicyModal('隐私政策') },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* 列 4：订阅每周上海路线 */}
          <div className="lg:col-span-5 lg:pl-6">
            <h4 className="text-[14px] font-bold text-white mb-2">订阅每周上海路线（本地演示）</h4>
            <p className="text-[13px] text-white/75 mb-3.5">
              邮件周刊功能即将开放；当前仅在浏览器本地保存，不会发送邮件。
            </p>
            <form onSubmit={handleSubscribe} className="flex items-center gap-2 max-w-[380px]">
              <input
                type="email"
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="输入你的邮箱地址（演示）"
                className="flex-1 min-w-0 rounded-lg bg-white px-3.5 py-2.5 text-[13px] text-[#2C3531] placeholder:text-[#8A948E] outline-none"
              />
              <button
                type="submit"
                className="shrink-0 bg-[#B84A39] hover:bg-[#9E3E30] text-white px-5 py-2.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {subscribed ? '已记录(演示)' : '记录邮箱'}
              </button>
            </form>
            <p className="text-[11px] text-white/55 mt-2">无后端邮件服务，仅本地演示交互。</p>
          </div>
        </div>

        {/* 最底部版权细线栏 */}
        <div className="border-t border-white/15 mt-10 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/70">
          <div className="flex items-center gap-2">
            <span>© 2026 沪逛 HUGUANG · 让上海更好逛</span>
            {ICP_FILING_TEXT && <span>{ICP_FILING_TEXT}</span>}
          </div>
          <div className="flex items-center gap-2.5">
            {['隐私政策', '用户协议', 'Cookie 设置'].map((label, idx) => (
              <React.Fragment key={label}>
                {idx > 0 && <span className="opacity-40">｜</span>}
                <button
                  type="button"
                  onClick={() => setPolicyModal(label)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {label}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* 简洁条款弹窗（隐私政策 / 用户协议 / Cookie 设置） */}
      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setPolicyModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[440px] rounded-2xl bg-[#FAF7F0] text-[#2C3531] border border-[#1E4D3B]/20 p-6 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[18px] font-bold text-[#1E4D3B] font-serif-cn">{policyModal}</h3>
            <p className="text-[13px] text-[#5C6B63] leading-relaxed">
              「沪逛 HUGUANG」当前为纯前端免登录体验版。你的收藏路线、自选草稿、漫游印章护照与模拟登录状态均仅保存在本地浏览器 LocalStorage 中，不会上传至任何第三方服务器。
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="px-4 py-1.5 rounded-full bg-[#1E4D3B] text-white text-[12.5px] font-semibold cursor-pointer hover:bg-[#163A2C]"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};

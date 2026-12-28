import React, { useState } from 'react';
import { ChevronDown, MessageSquarePlus } from 'lucide-react';

interface FaqPageProps {
  onToast: (msg: string) => void;
}

const FAQ_ITEMS = [
  {
    q: '周一闭馆如何避雷？',
    a: '系统会自动读取你当前的星期几。每逢周一，首页推荐与盲盒抽签都会自动跳过上海博物馆、豫园、四行仓库、西岸美术馆等周一闭馆场馆，并在推荐路线卡片上醒目标注「今日闭馆」朱砂红角标。',
  },
  {
    q: '如何一键导入高德地图导航？',
    a: '进入地图页后，在左侧行程时间轴的每一站右上角或景点详情卡底部点击「↗ 高德」，即可携带精准纠偏后的 GCJ-02 坐标与名称一键跳转。手机端会自动尝试拉起高德 App，电脑端则打开网页版。',
  },
  {
    q: '预算与门票是否包含学生票优惠？',
    a: '推荐路线显示的预算区间（如 ¥0-70）默认按成人常规票及简餐估算。像豫园、上海自然博物馆（学生票 ¥12）、朱家角联票等均提供全日制本科及以下学生半价/优惠，具体可查看各路线说明中的备注提示。',
  },
  {
    q: '如何分享路线口令给朋友一键抄作业？',
    a: '在地图页点击「导出海报」，票根右下角会自动生成专属口令（如 HG-0-1m.2w.1.3y），点击「复制文案」即可把口令连同路线亮点发给朋友；对方在「沪逛」首页或地图页推荐栏粘贴该口令，就能 1:1 还原同款路线。',
  },
  {
    q: '跨黄浦江路线怎么算交通方式和票价？',
    a: '当你把浦西（如外滩）和浦东（如陆家嘴）串联在一起时，系统会自动识别跨江并切换为「⛴️ 跨江轮渡（10 分钟 · ¥2）」或「🚇 地铁 2 号线过江」，并严格按 2026 年 12 月 1 日上海轨交新票价阶梯计算总交通费。',
  },
  {
    q: '我的收藏、草稿和印章会丢失吗？',
    a: 'MVP 阶段免登录即用，所有收藏路线、自定义打点、本地人暗号与 16 区漫游护照均保存在浏览器 localStorage 中。只要不清理浏览器缓存，下次打开都会完整保留。',
  },
];

export const FaqPage: React.FC<FaqPageProps> = ({ onToast }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [feedback, setFeedback] = useState('');
  const [contact, setContact] = useState('');

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) {
      onToast('请先写下你的意见或路线纠错信息');
      return;
    }
    try {
      const prev = JSON.parse(localStorage.getItem('huguang_feedback_list') || '[]');
      prev.unshift({ text: feedback.trim(), contact: contact.trim(), at: Date.now() });
      localStorage.setItem('huguang_feedback_list', JSON.stringify(prev.slice(0, 30)));
    } catch {
      // 忽略
    }
    setFeedback('');
    setContact('');
    onToast('感谢反馈！我们已记录，会尽快核实更新路线信息');
  };

  return (
    <main className="max-w-[880px] mx-auto px-5 sm:px-8 py-8 min-h-[66vh] view-enter">
      <div className="pb-5 border-b border-dashed border-[#1E4D3B]/30">
        <span className="font-mono text-[10.5px] tracking-[0.18em] text-[#5C6B63] uppercase">
          HELP &amp; FAQ //
        </span>
        <h1 className="mt-1 text-[28px] font-black text-[#1F2924] font-serif-cn">
          常见问题
        </h1>
        <p className="mt-1 text-[13px] text-[#5C6B63]">
          关于闭馆避雷、高德跳转、学生票预算与口令抄作业的快速解答。
        </p>
      </div>

      {/* 折叠面板 */}
      <section className="mt-6 space-y-2.5">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="rounded-2xl bg-[#FAF8F2] border border-[#1E4D3B]/20 overflow-hidden transition-all"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F2EDE1]/60 transition-colors"
              >
                <span className="text-[14.5px] font-bold text-[#1F2924]">{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#1E4D3B] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-[13px] text-[#4C5952] leading-relaxed border-t border-dashed border-[#1E4D3B]/15 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* 意见反馈 / 路线纠错入口 */}
      <section className="mt-8 rounded-2xl bg-[#FAF8F2] border-[1.5px] border-[#1E4D3B] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-[#1E4D3B] font-bold text-[15px]">
          <MessageSquarePlus className="w-4 h-4" />
          <span>意见反馈 / 路线纠错</span>
        </div>
        <p className="mt-1 text-[12px] text-[#5C6B63]">
          如果发现某个景点开放时间、门票或闭馆日有变化，欢迎告诉我们，让「沪逛」更靠谱。
        </p>
        <form onSubmit={handleSubmitFeedback} className="mt-4 space-y-3">
          <textarea
            rows={3}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="例如：XX 展馆本周临时调整了开放时间 / 希望新增某条宝藏小马路…"
            className="w-full rounded-xl bg-white border border-[#1E4D3B]/30 px-3.5 py-2.5 text-[13px] text-[#1F2924] outline-none focus:border-[#1E4D3B] resize-none"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="可选联系方式（邮箱 / 微信号）"
              className="flex-1 rounded-full bg-white border border-[#1E4D3B]/30 px-4 py-2 text-[12.5px] text-[#1F2924] outline-none focus:border-[#1E4D3B]"
            />
            <button
              type="submit"
              className="px-6 py-2 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[13px] font-bold hover:bg-[#173D2F] cursor-pointer shrink-0"
            >
              提交反馈
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};

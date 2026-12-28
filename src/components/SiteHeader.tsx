import React from 'react';
import { Compass, LogOut } from 'lucide-react';
import { MockUser } from './AuthModal';

export type SiteNavKey = 'home' | 'presets' | 'map' | 'forum' | 'my-routes' | 'faq';

interface SiteHeaderProps {
  activeNav: SiteNavKey;
  user: MockUser | null;
  onGoHome: () => void;
  onGoPresets: () => void;
  onGoMap: () => void;
  onGoForum: () => void;
  onGoMyRoutes: () => void;
  onGoFaq: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLogout: () => void;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  activeNav,
  user,
  onGoHome,
  onGoPresets,
  onGoMap,
  onGoForum,
  onGoMyRoutes,
  onGoFaq,
  onOpenAuth,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const navItems: Array<{ key: SiteNavKey; label: string; action: () => void }> = [
    { key: 'home', label: '首页', action: onGoHome },
    { key: 'presets', label: '精选路线', action: onGoPresets },
    { key: 'map', label: '探索地图', action: onGoMap },
    { key: 'forum', label: '论坛', action: onGoForum },
    { key: 'my-routes', label: '我的自选', action: onGoMyRoutes },
    { key: 'faq', label: '常见问题', action: onGoFaq },
  ];

  return (
    <header
      className="sticky top-0 z-40 w-full bg-[#FAF7F0]/95 backdrop-blur-md"
      style={{ borderBottom: '1px solid rgba(30, 77, 59, 0.08)' }}
    >
      <div className="max-w-[1240px] mx-auto h-[68px] px-6 flex items-center justify-between gap-4">
        {/* 左侧品牌区：32x32 圆角墨绿方形 Logo + 沪逛/HUGUANG + 竖线分隔 + 细体副标 */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-3 text-left shrink-0 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-[#1E4D3B] text-white flex items-center justify-center shrink-0">
            <Compass className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </div>
          <div className="leading-none flex flex-col">
            <span className="text-[19px] font-extrabold text-[#1E4D3B] tracking-tight leading-none">
              沪逛
            </span>
            <span className="text-[8.5px] font-semibold tracking-[0.18em] text-[#6B756F] mt-0.5 leading-none">
              HUGUANG
            </span>
          </div>
          <span className="hidden sm:block w-[1px] h-5 bg-[#1E4D3B]/18 mx-0.5" />
          <span className="hidden sm:block text-[12px] font-normal text-[#6B756F] tracking-wide">
            上海本地人漫游指南
          </span>
        </button>

        {/* 中间主导航：5 个频道，单行居中，间距 32px；激活态朱砂红文字 + 2px 短下划线 */}
        <nav className="hidden md:flex items-center gap-8" aria-label="主导航">
          {navItems.map((item) => {
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.action}
                className={`relative py-2 text-[14px] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#B84A39] font-semibold'
                    : 'text-[#2C3531] font-medium hover:text-[#1E4D3B]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-5 h-[2px] rounded-full bg-[#B84A39]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* 右侧账户区：登录（纯文字） + 免费注册 →（墨绿实底胶囊） */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8F0EC] hover:bg-[#DCE7E1] text-[#1E4D3B] text-[12.5px] font-semibold cursor-pointer transition-colors"
              >
                <span className="w-5 h-5 rounded-full bg-[#1E4D3B] text-white text-[10px] font-bold flex items-center justify-center uppercase">
                  {user.nickname.slice(0, 1)}
                </span>
                <span className="max-w-[84px] truncate hidden sm:inline">{user.nickname}</span>
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-36 rounded-xl bg-white border border-[#1E4D3B]/15 shadow-lg py-1.5 z-50 text-[12.5px]">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onGoMyRoutes();
                    }}
                    className="w-full text-left px-3.5 py-2 text-[#2C3531] hover:bg-[#E8F0EC]/70 cursor-pointer"
                  >
                    我的自选
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onGoMyRoutes();
                    }}
                    className="w-full text-left px-3.5 py-2 text-[#2C3531] hover:bg-[#E8F0EC]/70 cursor-pointer"
                  >
                    印章护照
                  </button>
                  <div className="my-1 border-t border-[#1E4D3B]/10" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3.5 py-2 text-[#B84A39] hover:bg-[#B84A39]/10 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    退出登录
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="text-[14px] font-medium text-[#2C3531] hover:text-[#1E4D3B] cursor-pointer whitespace-nowrap"
              >
                登录
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="bg-[#1E4D3B] hover:bg-[#163A2C] text-white px-4 py-2 rounded-full text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                免费注册 →
              </button>
            </>
          )}
        </div>
      </div>

      {/* 手机端横向导航 */}
      <div className="md:hidden flex items-center gap-4 px-5 pb-2.5 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const active = activeNav === item.key;
          return (
            <button
              key={`m-${item.key}`}
              type="button"
              onClick={item.action}
              className={`relative shrink-0 pb-1 text-[12.5px] cursor-pointer ${
                active ? 'text-[#B84A39] font-semibold' : 'text-[#2C3531] font-medium'
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#B84A39]" />
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
};

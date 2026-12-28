import React, { useState } from 'react';
import { Mail, ShieldCheck, X } from 'lucide-react';

export interface MockUser {
  email: string;
  nickname: string;
  loggedInAt: number;
}

const AUTH_STORAGE_KEY = 'huguang_auth_user_v1';

export function loadMockUser(): MockUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MockUser) : null;
  } catch {
    return null;
  }
}

export function saveMockUser(user: MockUser | null): void {
  try {
    if (user) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // 忽略隐私模式配额错误
  }
}

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (user: MockUser, message: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleSendCode = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('请先输入有效的邮箱地址');
      return;
    }
    setError('');
    setCodeSent(true);
    // 预留后续接入真实邮件验证码接口
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('请输入有效的邮箱地址');
      return;
    }
    if (mode === 'login' && password.length < 6) {
      setError('请输入至少 6 位密码');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('请设置至少 6 位密码');
      return;
    }

    const user: MockUser = {
      email: cleanEmail,
      nickname: cleanEmail.split('@')[0].slice(0, 12) || '沪逛漫游者',
      loggedInAt: Date.now(),
    };
    saveMockUser(user);
    onSuccess(
      user,
      mode === 'login' ? `欢迎回来，${user.nickname}` : `注册成功，欢迎加入沪逛`
    );
    setEmail('');
    setPassword('');
    setCode('');
    setCodeSent(false);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B231F]/60 backdrop-blur-sm backdrop-enter"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'login' ? '登录沪逛账号' : '免费注册沪逛'}
        className="w-full max-w-[400px] rounded-2xl bg-[#FAF7F0] border-[1.5px] border-[#1E4D3B] shadow-[0_24px_60px_rgba(30,77,59,0.28)] p-6 relative"
        style={{ backgroundColor: '#FAF7F0' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full hover:bg-[#1E4D3B]/10 flex items-center justify-center text-[#5C6B63] cursor-pointer"
          aria-label="关闭"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 text-[#1E4D3B]">
          <Mail className="w-5 h-5" />
          <span className="text-[11px] font-bold tracking-[0.14em] uppercase">
            HUGUANG ACCOUNT
          </span>
        </div>

        <h3 className="mt-2 text-[22px] font-bold text-[#1F2924] font-serif-cn">
          {mode === 'login' ? '登录沪逛账号' : '免费注册沪逛'}
        </h3>
        <p className="mt-1 text-[12px] text-[#5C6B63]">
          {mode === 'login'
            ? '同步收藏路线、自选草稿与 16 区漫游印章护照'
            : '当前为前端体验版（LocalStorage 模拟登录态）'}
        </p>

        {/* 登录 / 注册切换 */}
        <div className="mt-4 grid grid-cols-2 bg-[#ECE6D9] p-1 rounded-full">
          {(['login', 'register'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError('');
              }}
              className={`py-1.5 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
                mode === tab
                  ? 'bg-[#FAF7F0] text-[#1E4D3B] shadow-xs'
                  : 'text-[#5C6B63] hover:text-[#1F2924]'
              }`}
            >
              {tab === 'login' ? '账号登录' : '免费注册'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-[11.5px] font-semibold text-[#1F2924] mb-1">
              邮箱地址
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl bg-white border border-[#1E4D3B]/30 px-3.5 py-2.5 text-[13px] text-[#1F2924] outline-none focus:border-[#1E4D3B]"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-[11.5px] font-semibold text-[#1F2924] mb-1">
                邮箱验证码（体验版可选填）
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="6 位验证码"
                  className="flex-1 rounded-xl bg-white border border-[#1E4D3B]/30 px-3.5 py-2.5 text-[13px] text-[#1F2924] outline-none focus:border-[#1E4D3B]"
                />
                <button
                  type="button"
                  onClick={handleSendCode}
                  className="shrink-0 px-3.5 py-2.5 rounded-xl bg-[#E8F0EC] border border-[#1E4D3B]/35 text-[12px] font-semibold text-[#1E4D3B] hover:bg-[#DCE7E1] cursor-pointer"
                >
                  {codeSent ? '已发送' : '获取验证码'}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11.5px] font-semibold text-[#1F2924] mb-1">
              {mode === 'login' ? '登录密码' : '设置密码（至少 6 位）'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-white border border-[#1E4D3B]/30 px-3.5 py-2.5 text-[13px] text-[#1F2924] outline-none focus:border-[#1E4D3B]"
            />
          </div>

          {error && (
            <p className="text-[11.5px] font-medium text-[#B84A39]">{error}</p>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[13.5px] font-bold hover:bg-[#173D2F] transition-colors cursor-pointer shadow-sm"
          >
            {mode === 'login' ? '登录 →' : '立即注册 →'}
          </button>
        </form>

        <div className="mt-4 pt-3 border-t border-dashed border-[#1E4D3B]/20 flex items-center justify-center gap-1.5 text-[10.5px] text-[#5C6B63]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#1E4D3B]" />
          <span>已预留后端鉴权接口位 · 当前游客数据本地安全存储</span>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Bed, Coffee, MapPin, Train, Utensils, X } from 'lucide-react';
import { CUSTOM_KIND_META, CustomKind, LatLng } from '../types';

export type PinInsertRole = 'append' | 'start' | 'end';

interface CustomPinModalProps {
  open: boolean;
  latLng: LatLng | null;
  defaultName?: string;
  defaultKind?: CustomKind;
  onClose: () => void;
  onConfirm: (payload: {
    name: string;
    kind: CustomKind;
    cost: number;
    stayMinutes: number;
    note: string;
    role: PinInsertRole;
    latLng: LatLng;
  }) => void;
}

const KIND_ORDER: CustomKind[] = ['hotel', 'dining', 'transit', 'cafe', 'other'];

const KIND_ICON: Record<CustomKind, React.ReactNode> = {
  hotel: <Bed className="w-3.5 h-3.5" />,
  dining: <Utensils className="w-3.5 h-3.5" />,
  transit: <Train className="w-3.5 h-3.5" />,
  cafe: <Coffee className="w-3.5 h-3.5" />,
  other: <MapPin className="w-3.5 h-3.5" />,
};

export const CustomPinModal: React.FC<CustomPinModalProps> = ({
  open,
  latLng,
  defaultName = '',
  defaultKind = 'hotel',
  onClose,
  onConfirm,
}) => {
  const [name, setName] = useState(defaultName);
  const [kind, setKind] = useState<CustomKind>(defaultKind);
  const [cost, setCost] = useState<string>('0');
  const [stayMinutes, setStayMinutes] = useState<string>('30');
  const [note, setNote] = useState('');
  const [role, setRole] = useState<PinInsertRole>('append');

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setKind(defaultKind);
    setCost(String(CUSTOM_KIND_META[defaultKind].defaultCost));
    setStayMinutes(String(CUSTOM_KIND_META[defaultKind].defaultStay));
    setNote('');
    setRole(defaultKind === 'hotel' || defaultKind === 'transit' ? 'start' : 'append');
  }, [open, defaultName, defaultKind]);

  if (!open || !latLng) return null;

  const handleKindSelect = (next: CustomKind) => {
    setKind(next);
    setCost(String(CUSTOM_KIND_META[next].defaultCost));
    setStayMinutes(String(CUSTOM_KIND_META[next].defaultStay));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = name.trim() || `自定义${CUSTOM_KIND_META[kind].shortLabel}`;
    onConfirm({
      name: finalName,
      kind,
      cost: Math.max(0, Number(cost) || 0),
      stayMinutes: Math.max(0, Number(stayMinutes) || 0),
      note: note.trim(),
      role,
      latLng,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-enter"
      style={{ backgroundColor: 'rgba(36, 33, 30, 0.34)', backdropFilter: 'blur(5px)' }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] rounded-[24px] sign-card p-6 shadow-2xl relative card-pop-enter space-y-4"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#5B544C] cursor-pointer"
          aria-label="关闭"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#3D3D3D] text-white text-[10.5px] font-medium">
            <MapPin className="w-3 h-3" />
            自定义标记
          </div>
          <h3 className="mt-2 text-[20px] font-bold text-[#2C2C2C] font-serif-cn">
            添加我的专属位置
          </h3>
          <p className="text-[11px] text-[#8A8278] mt-0.5 tabular-nums">
            坐标：{latLng.lat.toFixed(5)}, {latLng.lng.toFixed(5)}
          </p>
        </div>

        <label className="block text-[11.5px] font-medium text-[#5C554C]">
          位置名称
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：我的酒店 / 静安希尔顿 / 想吃的本帮菜"
            className="mt-1.5 w-full rounded-2xl bg-[#FFFDF9]/95 border border-white px-3.5 py-2.5 text-[13px] text-[#2C2C2C] placeholder:text-[#9E968C] outline-none shadow-inner focus:border-[#3D3D3D]/35"
          />
        </label>

        {/* 类型标签 */}
        <div>
          <div className="text-[11.5px] font-medium text-[#5C554C] mb-1.5">类型标签</div>
          <div className="flex flex-wrap gap-1.5">
            {KIND_ORDER.map((k) => {
              const active = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKindSelect(k)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-medium transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#3D3D3D] text-white border-[#3D3D3D] shadow-sm'
                      : 'bg-[#FFFDF9]/85 text-[#554E46] border-white hover:bg-white'
                  }`}
                >
                  {KIND_ICON[k]}
                  {CUSTOM_KIND_META[k].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 预计花费与停留时间 */}
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[11.5px] font-medium text-[#5C554C]">
            预计花费（元，可选）
            <input
              type="number"
              min={0}
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-[#FFFDF9]/95 border border-white px-3 py-2 text-[13px] text-[#2C2C2C] outline-none tabular-nums"
            />
          </label>
          <label className="text-[11.5px] font-medium text-[#5C554C]">
            停留时间（分钟，可选）
            <input
              type="number"
              min={0}
              value={stayMinutes}
              onChange={(e) => setStayMinutes(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-[#FFFDF9]/95 border border-white px-3 py-2 text-[13px] text-[#2C2C2C] outline-none tabular-nums"
            />
          </label>
        </div>

        {/* 加入路线方式 */}
        <div>
          <div className="text-[11.5px] font-medium text-[#5C554C] mb-1.5">加入当前路线位置</div>
          <div className="grid grid-cols-3 gap-1.5 bg-[#EDE7DC]/80 p-1 rounded-full">
            {[
              { key: 'start' as PinInsertRole, label: '设为起点' },
              { key: 'append' as PinInsertRole, label: '顺路加入' },
              { key: 'end' as PinInsertRole, label: '设为终点' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setRole(item.key)}
                className={`py-1.5 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
                  role === item.key
                    ? 'bg-[#FFFDF9] text-[#2C2C2C] shadow-sm'
                    : 'text-[#6D665D] hover:text-[#2C2C2C]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-[11.5px] font-medium text-[#5C554C]">
          备注（可选）
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="例如：3号口出、提前订位、退房后寄存行李…"
            className="mt-1 w-full rounded-2xl bg-[#FFFDF9]/95 border border-white px-3.5 py-2 text-[12.5px] text-[#2C2C2C] placeholder:text-[#9E968C] outline-none"
          />
        </label>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#EFEAE0] text-[#554E46] text-[13px] font-medium hover:bg-[#E4DDD1] cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-full bg-[#1E4D3B] text-[#FAF7F0] text-[13px] font-semibold hover:bg-[#173D2F] transition-colors cursor-pointer shadow-sm"
          >
            确认添加并纳入路线
          </button>
        </div>
      </form>
    </div>
  );
};

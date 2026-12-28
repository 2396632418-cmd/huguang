import React from 'react';
import { Check } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div className="toast-enter fixed top-24 left-1/2 -translate-x-1/2 z-[100] pointer-events-none">
      <div className="px-4 py-2 rounded-full bg-[#2C2C2C]/92 text-[#FAF7F1] backdrop-blur-md shadow-xl text-[12.5px] font-medium flex items-center gap-2 border border-white/10">
        <span className="w-4 h-4 rounded-full bg-[#5F7A61] flex items-center justify-center">
          <Check className="w-2.5 h-2.5 text-white" />
        </span>
        <span>{message}</span>
      </div>
    </div>
  );
};

'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title?: string;
  message: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`pointer-events-auto p-4 bg-[#0d0d0f] text-white border border-[#262830] border-l-[3px] shadow-2xl flex items-start gap-3 transition-all duration-300 ${
            toast.type === 'error'
              ? 'border-l-[color:var(--pobo-accent)]'
              : toast.type === 'success'
                ? 'border-l-[#10b981]'
                : toast.type === 'warning'
                  ? 'border-l-[#fbbf24]'
                  : 'border-l-white'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {toast.type === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
            )}
            {toast.type === 'warning' && (
              <AlertCircle className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
            )}
            {toast.type === 'info' && (
              <Info className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            {toast.title && (
              <div className="pobo-display text-sm font-bold uppercase tracking-wide text-white">
                {toast.title}
              </div>
            )}
            <div className="text-xs text-[#b4b4bc] mt-0.5">{toast.message}</div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-[#8e909c] hover:text-white p-0.5 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      ))}
    </div>
  );
};

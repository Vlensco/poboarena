'use client';

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  isDestructive = false,
  onConfirm,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090b]/85 backdrop-blur-sm">
      <div className="w-full max-w-md pobo-card shadow-2xl overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-[var(--pobo-surface)] border border-[var(--pobo-border)] text-[var(--pobo-ink)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[var(--pobo-ink)]" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
                  {title}
                </h3>
                <p className="text-xs text-[var(--pobo-ink-muted)] mt-1 leading-relaxed">
                  {message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] p-1 transition cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="pobo-tear-line px-6 py-4 bg-[var(--pobo-surface)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold border border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] transition cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              isDestructive
                ? 'bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white'
                : 'bg-[#0d0d0f] hover:bg-[#23252d] text-white'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

'use client';

import React, { useEffect, useRef } from 'react';
import { Check, ChevronDown, Filter, RotateCcw, X } from 'lucide-react';
import { Button } from './ui';

export interface ActiveFilterChip {
  label: string;
  onRemove?: () => void;
}

interface AdminFilterDropdownProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeCount: number;
  title?: string;
  chips?: ActiveFilterChip[];
  onSave: () => void;
  onReset: () => void;
  align?: 'left' | 'right';
  children: React.ReactNode;
}

/** Compact dropdown trigger that opens all filter options in one panel and applies them on "Simpan Filter". */
export const AdminFilterDropdown: React.FC<AdminFilterDropdownProps> = ({
  open,
  onOpenChange,
  activeCount,
  title = 'Filter Data',
  chips = [],
  onSave,
  onReset,
  align = 'left',
  children,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div ref={wrapRef} className="relative inline-block">
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg border text-sm font-semibold transition cursor-pointer ${
            open || activeCount > 0
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300'
          }`}
        >
          <Filter className="w-4 h-4" strokeWidth={1.75} />
          <span>Filter</span>
          {activeCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--pobo-accent)] text-white text-[11px] font-bold">
              {activeCount}
            </span>
          )}
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} />
        </button>

        {open && (
          <div
            className={`absolute z-40 mt-2 w-[min(92vw,420px)] bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <div className="px-4 py-3 bg-zinc-950 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                <Filter className="w-3.5 h-3.5 text-[var(--pobo-accent)]" />
                <span>{title}</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Tutup filter"
                className="p-1 rounded-md text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 max-h-[65vh] overflow-y-auto">{children}</div>

            <div className="px-4 py-3 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-[var(--pobo-accent)] px-2 py-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => onOpenChange(false)}>
                  Batal
                </Button>
                <Button variant="primary" onClick={onSave}>
                  <Check className="w-4 h-4" /> Simpan Filter
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c, idx) => (
            <span
              key={`${c.label}-${idx}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700"
            >
              <span>{c.label}</span>
              {c.onRemove && (
                <button
                  type="button"
                  onClick={c.onRemove}
                  aria-label={`Hapus filter ${c.label}`}
                  className="text-zinc-400 hover:text-zinc-900 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

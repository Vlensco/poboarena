'use client';

import React from 'react';
import { AvatarWithLightbox } from '../AvatarLightbox';

/** Small building blocks shared by the admin console (layout C). */

export const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div className={`bg-white border border-zinc-200 rounded-xl ${className}`}>{children}</div>
);

export const SectionHeader: React.FC<{ title: string; subtitle?: string; action?: React.ReactNode }> = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
    <div>
      <h2 className="text-lg font-bold text-zinc-900 tracking-tight">{title}</h2>
      {subtitle && <p className="text-sm text-zinc-500">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: string; className?: string }> = ({ label, value, hint, className = '' }) => (
  <Card className={`p-4 ${className}`}>
    <div className="text-xs font-medium text-zinc-500">{label}</div>
    <div className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight mt-1 break-words">{value}</div>
    {hint && <div className="text-xs text-zinc-400 mt-0.5">{hint}</div>}
  </Card>
);

const PILL_TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  zinc: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  dark: 'bg-zinc-900 text-white ring-zinc-900',
};

export const Pill: React.FC<{ tone?: keyof typeof PILL_TONES; children: React.ReactNode }> = ({ tone = 'zinc', children }) => (
  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${PILL_TONES[tone]}`}>
    {children}
  </span>
);

export const Progress: React.FC<{ value: number; max: number }> = ({ value, max }) => {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className={`h-full rounded-full ${pct >= 100 ? 'bg-zinc-900' : 'bg-[var(--pobo-accent)]'}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-[var(--pobo-accent)] hover:bg-[var(--pobo-accent-cta)] text-white',
  secondary: 'bg-white hover:bg-zinc-50 text-zinc-900 ring-1 ring-inset ring-zinc-300',
  ghost: 'hover:bg-zinc-100 text-zinc-700',
  danger: 'bg-white hover:bg-red-50 text-red-700 ring-1 ring-inset ring-red-200',
};

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }> = ({
  variant = 'secondary',
  className = '',
  ...props
}) => (
  <button
    type="button"
    {...props}
    className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${BTN[variant]} ${className}`}
  />
);

export const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="flex flex-col gap-1.5 text-sm">
    <span className="font-medium text-zinc-700">{label}</span>
    {children}
    {hint && <span className="text-xs text-zinc-400">{hint}</span>}
  </label>
);

export const inputCls =
  'min-h-[40px] w-full px-3 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-[color:var(--pobo-accent)]/40 focus:border-[color:var(--pobo-accent)]';

export const Avatar: React.FC<{ name: string; src?: string | null; size?: number }> = ({ name, src, size = 32 }) => (
  <AvatarWithLightbox name={name} src={src} size={size} rounded="full" />
);

export const EmptyState: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-center text-sm text-zinc-500 py-10 border border-dashed border-zinc-300 rounded-xl">{children}</div>
);

export const thCls = 'px-4 py-2.5 text-left text-xs font-semibold text-zinc-500 whitespace-nowrap';
export const tdCls = 'px-4 py-3 text-sm text-zinc-800 whitespace-nowrap';

export const money = (n: number, cur = 'IDR') =>
  `${cur === 'IDR' ? 'Rp' : cur + ' '}${Number(n || 0).toLocaleString('id-ID')}`;

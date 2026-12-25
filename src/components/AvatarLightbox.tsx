'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';

interface AvatarWithLightboxProps {
  name: string;
  src?: string | null;
  size?: number;
  rounded?: 'full' | 'xl' | 'none';
  className?: string;
}

export const AvatarWithLightbox: React.FC<AvatarWithLightboxProps> = ({
  name,
  src,
  size = 36,
  rounded = 'full',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]!.toUpperCase())
    .join('');

  const roundCls = rounded === 'full' ? 'rounded-full' : rounded === 'xl' ? 'rounded-2xl' : '';

  return (
    <>
      <button
        type="button"
        onClick={e => {
          e.stopPropagation();
          if (src) setOpen(true);
        }}
        title={src ? `Lihat foto profil ${name}` : name}
        aria-label={src ? `Perbesar foto profil ${name}` : name}
        className={`inline-flex items-center justify-center bg-zinc-900 text-white font-bold shrink-0 overflow-hidden border border-[var(--pobo-border)] ${roundCls} ${
          src ? 'cursor-zoom-in hover:ring-2 hover:ring-[color:var(--pobo-accent)]/70 transition' : 'cursor-default'
        } ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Foto ${name}`} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          initials || '?'
        )}
      </button>

      {open && src && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={e => {
            e.stopPropagation();
            setOpen(false);
          }}
          className="fixed inset-0 z-[95] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-4"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup foto profil"
            className="absolute top-4 right-4 w-10 h-10 bg-[#16171b] border border-[#30333d] hover:border-white text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`Foto profil ${name}`}
            onClick={e => e.stopPropagation()}
            className="max-h-[78vh] max-w-[90vw] object-contain border border-[#30333d] bg-[#0d0d0f]"
          />
          <p className="pobo-mono text-sm font-bold text-white uppercase tracking-wider">{name}</p>
        </div>
      )}
    </>
  );
};

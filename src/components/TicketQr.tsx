'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Real, scannable QR for a ticket code. Dynamically marks EXPIRED/INVALID once checked-in or event closed. */
export const TicketQr: React.FC<{
  code: string;
  checkedInAt?: string | null;
  expired?: boolean;
  size?: number;
}> = ({ code, checkedInAt, expired = false, size = 112 }) => {
  const [src, setSrc] = useState('');
  const [isLarge, setIsLarge] = useState(false);

  const isExpired = Boolean(checkedInAt) || Boolean(expired);

  useEffect(() => {
    QRCode.toDataURL(code, { margin: 1, width: 480, errorCorrectionLevel: 'M' }).then(setSrc, () => setSrc(''));
  }, [code]);

  if (!src) return <div style={{ width: size, height: size }} className="bg-[var(--pobo-surface)] animate-pulse" />;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsLarge(true)}
        className="relative bg-white p-1 border border-[var(--pobo-border)] cursor-zoom-in overflow-hidden"
        aria-label={isExpired ? `Status QR ${code} expired` : `Perbesar QR tiket ${code}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`QR tiket ${code}`}
          width={size}
          height={size}
          className={isExpired ? 'opacity-20 blur-[1px]' : ''}
        />
        {isExpired && (
          <span className="absolute inset-0 flex flex-col items-center justify-center text-center px-1 rotate-[-12deg]">
            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-[#d12328] text-white tracking-wider">
              {checkedInAt ? 'QR EXPIRED' : 'INVALID'}
            </span>
            <span className="text-[8px] font-bold uppercase text-zinc-800 mt-0.5 bg-white/90 px-1">
              {checkedInAt ? 'Sudah Check-in' : 'Event Ditutup'}
            </span>
          </span>
        )}
      </button>
      {isLarge && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsLarge(false)}
          className="fixed inset-0 z-[80] bg-black/85 flex flex-col items-center justify-center gap-4 p-6"
        >
          {isExpired ? (
            <div className="bg-white p-6 max-w-xs w-full text-center space-y-2 border-t-4 border-[#d12328]">
              <p className="pobo-display text-2xl font-bold uppercase text-[#d12328]">QR EXPIRED · INVALID</p>
              <p className="text-xs text-zinc-600">
                {checkedInAt
                  ? `Tiket ini sudah dipakai check-in pada ${checkedInAt.slice(0, 16)} dan otomatis dinonaktifkan agar tidak dapat dipakai ulang.`
                  : 'Event ini telah ditutup atau selesai sehingga QR Code sudah tidak berlaku.'}
              </p>
            </div>
          ) : (
            <div className="bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`QR tiket ${code}`} className="w-[min(80vw,420px)] h-auto" />
            </div>
          )}
          <p className="pobo-mono text-white text-lg font-bold tracking-widest">{code}</p>
          <p className="text-white/70 text-xs">
            {isExpired
              ? 'QR Code nonaktif · ketuk untuk menutup'
              : 'Tunjukkan ke panitia di pintu masuk · ketuk untuk menutup'}
          </p>
        </div>
      )}
    </>
  );
};

'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BadgeCheck } from 'lucide-react';
import type { UserAccount } from '@/types';

/** The member's permanent POBO-XX123 ID as a QR to show at the venue: one scan checks them in and verifies them. */
export const MemberIdCard: React.FC<{ me: UserAccount }> = ({ me }) => {
  const code = me.memberCode || '';
  const [qr, setQr] = useState('');

  useEffect(() => {
    if (!code) return;
    let alive = true;
    QRCode.toDataURL(code, { margin: 1, width: 360, errorCorrectionLevel: 'M' }).then(url => alive && setQr(url), () => undefined);
    return () => {
      alive = false;
    };
  }, [code]);

  if (!code) return null;

  return (
    <section className="bg-white border border-zinc-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 sm:items-center">
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qr} alt={`QR ID member ${code}`} width={144} height={144} className="w-36 h-36 rounded-lg border border-zinc-200 self-center shrink-0" />
      ) : (
        <div className="w-36 h-36 rounded-lg bg-zinc-100 self-center shrink-0" aria-hidden />
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="font-bold text-zinc-900">ID Member</h2>
          {me.verifiedAt ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <BadgeCheck className="w-3.5 h-3.5" /> Terverifikasi
            </span>
          ) : (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">Belum diverifikasi</span>
          )}
        </div>
        <p className="pobo-mono text-2xl font-extrabold tracking-wide text-zinc-900 break-all">{code}</p>
        <p className="text-xs text-zinc-500">
          Tunjukkan QR ini ke panitia di venue. Sekali scan, kamu langsung check-in ke event yang kamu ikuti dan akunmu terverifikasi.
        </p>
      </div>
    </section>
  );
};

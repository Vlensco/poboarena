'use client';

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

/** The site accent (admin-editable in the CMS) for drawing on canvas, which can't read CSS vars. */
const accentColor = () =>
  (typeof window !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--pobo-accent').trim()) || '#ed3237';

export interface TicketQrProps {
  code: string;
  memberName?: string;
  memberPhone?: string;
  eventTitle?: string;
  eventDate?: string;
  eventTime?: string;
  venue?: string;
  positionLabel?: string;
  checkedInAt?: string | null;
  expired?: boolean;
  size?: number;
  showDownloadButton?: boolean;
  onDownloaded?: () => void;
}

/** Builds the scannable QR text containing ticket code + participant Name + Phone. */
export function buildTicketQrPayload(code: string, memberName?: string, memberPhone?: string): string {
  const lines = [code.trim()];
  if (memberName?.trim()) lines.push(`Nama: ${memberName.trim()}`);
  if (memberPhone?.trim()) lines.push(`No. HP: ${memberPhone.trim()}`);
  return lines.join('\n');
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lines = 0;
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines += 1;
      if (lines >= maxLines) {
        ctx.fillText(`${line}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/** Generates a crisp offline-ready PNG E-Ticket image containing QR + Event + Name + Phone. */
export async function downloadTicketQrPng(opts: {
  code: string;
  qrPayload: string;
  memberName?: string;
  memberPhone?: string;
  eventTitle?: string;
  eventDate?: string;
  eventTime?: string;
  venue?: string;
  positionLabel?: string;
}): Promise<void> {
  const qrDataUrl = await QRCode.toDataURL(opts.qrPayload, {
    margin: 2,
    width: 600,
    errorCorrectionLevel: 'M',
    color: { dark: '#0d0d0f', light: '#ffffff' },
  });

  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 1140;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Border frame
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Obsidian header
  ctx.fillStyle = '#0d0d0f';
  ctx.fillRect(20, 20, canvas.width - 40, 110);
  ctx.fillStyle = accentColor();
  ctx.fillRect(20, 126, canvas.width - 40, 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('POBO ARENA', 54, 86);

  ctx.fillStyle = '#b4b4bc';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('E-TICKET OFFLINE', canvas.width - 54, 84);

  // Event Info
  ctx.textAlign = 'center';
  let y = 188;
  if (opts.eventTitle) {
    ctx.fillStyle = '#0d0d0f';
    ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
    y = drawWrappedText(ctx, opts.eventTitle, canvas.width / 2, y, 720, 40, 2);
  }
  ctx.fillStyle = '#52525b';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  if (opts.eventDate || opts.eventTime) {
    ctx.fillText([opts.eventDate, opts.eventTime].filter(Boolean).join(' · '), canvas.width / 2, y + 8);
    y += 38;
  }
  if (opts.venue) {
    y = drawWrappedText(ctx, opts.venue, canvas.width / 2, y + 6, 720, 30, 2);
  }

  // QR image
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = qrDataUrl;
  });
  const qrSize = 480;
  const qrX = (canvas.width - qrSize) / 2;
  const qrY = Math.max(y + 18, 300);
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

  // Ticket code
  const afterQrY = qrY + qrSize + 58;
  ctx.fillStyle = '#0d0d0f';
  ctx.font = 'bold 36px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(opts.code, canvas.width / 2, afterQrY);

  // Participant details box (Nama + No. HP + Posisi)
  const boxY = afterQrY + 26;
  ctx.fillStyle = '#f4f4f5';
  ctx.fillRect(60, boxY, canvas.width - 120, 146);
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, boxY, canvas.width - 120, 146);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0d0d0f';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.memberName || 'Peserta POBO Arena', canvas.width / 2, boxY + 48);

  ctx.fillStyle = '#3f3f46';
  ctx.font = '600 22px monospace';
  ctx.fillText(`No. HP: ${opts.memberPhone || '-'}`, canvas.width / 2, boxY + 88);

  if (opts.positionLabel) {
    ctx.fillStyle = accentColor();
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Posisi: ${opts.positionLabel}`, canvas.width / 2, boxY + 124);
  }

  // Footer
  ctx.fillStyle = '#71717a';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Simpan gambar ini untuk check-in offline · Berlaku 1x scan di pintu masuk',
    canvas.width / 2,
    canvas.height - 48
  );

  const pngUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `POBO-QR-${opts.code}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** Real, scannable QR for a ticket code with embedded Nama + No. HP and offline PNG download. */
export const TicketQr: React.FC<TicketQrProps> = ({
  code,
  memberName,
  memberPhone,
  eventTitle,
  eventDate,
  eventTime,
  venue,
  positionLabel,
  checkedInAt,
  expired = false,
  size = 112,
  showDownloadButton = false,
  onDownloaded,
}) => {
  const [src, setSrc] = useState('');
  const [isLarge, setIsLarge] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const isExpired = Boolean(checkedInAt) || Boolean(expired);
  const qrPayload = useMemo(
    () => buildTicketQrPayload(code, memberName, memberPhone),
    [code, memberName, memberPhone]
  );

  useEffect(() => {
    QRCode.toDataURL(qrPayload, { margin: 1, width: 480, errorCorrectionLevel: 'M' }).then(
      setSrc,
      () => setSrc('')
    );
  }, [qrPayload]);

  const handleDownload = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (downloading || isExpired) return;
    setDownloading(true);
    try {
      await downloadTicketQrPng({
        code,
        qrPayload,
        memberName,
        memberPhone,
        eventTitle,
        eventDate,
        eventTime,
        venue,
        positionLabel,
      });
      onDownloaded?.();
    } finally {
      setDownloading(false);
    }
  };

  if (!src) return <div style={{ width: size, height: size }} className="bg-[var(--pobo-surface)] animate-pulse" />;

  return (
    <>
      <div className="flex flex-col items-center gap-1.5 shrink-0">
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
              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-[var(--pobo-accent-cta)] text-white tracking-wider">
                {checkedInAt ? 'QR EXPIRED' : 'INVALID'}
              </span>
              <span className="text-[8px] font-bold uppercase text-zinc-800 mt-0.5 bg-white/90 px-1">
                {checkedInAt ? 'Sudah Check-in' : 'Event Ditutup'}
              </span>
            </span>
          )}
        </button>

        {showDownloadButton && !isExpired && (
          <button
            type="button"
            disabled={downloading}
            onClick={e => void handleDownload(e)}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-[var(--pobo-accent)] disabled:opacity-50 text-white text-[11px] font-semibold transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={2} />
            <span>{downloading ? 'Mengunduh…' : 'Download QR'}</span>
          </button>
        )}
      </div>

      {isLarge && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsLarge(false)}
          className="fixed inset-0 z-[80] bg-black/85 flex flex-col items-center justify-center gap-3.5 p-6"
        >
          {isExpired ? (
            <div className="bg-white p-6 max-w-xs w-full text-center space-y-2 border-t-4 border-[color:var(--pobo-accent-cta)]">
              <p className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-accent-cta)]">QR EXPIRED · INVALID</p>
              <p className="text-xs text-zinc-600">
                {checkedInAt
                  ? `Tiket ini sudah dipakai check-in pada ${checkedInAt.slice(0, 16)} dan otomatis dinonaktifkan agar tidak dapat dipakai ulang.`
                  : 'Event ini telah ditutup atau selesai sehingga QR Code sudah tidak berlaku.'}
              </p>
            </div>
          ) : (
            <div className="bg-white p-4" onClick={e => e.stopPropagation()}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`QR tiket ${code}`} className="w-[min(80vw,380px)] h-auto" />
            </div>
          )}

          <div className="text-center space-y-1" onClick={e => e.stopPropagation()}>
            <p className="pobo-mono text-white text-lg font-bold tracking-widest">{code}</p>
            {(memberName || memberPhone) && (
              <p className="text-white/90 text-xs font-semibold">
                {memberName}
                {memberName && memberPhone ? ' · ' : ''}
                {memberPhone}
              </p>
            )}
            {eventTitle && <p className="text-white/65 text-xs">{eventTitle}</p>}
          </div>

          {!isExpired && (
            <button
              type="button"
              disabled={downloading}
              onClick={e => void handleDownload(e)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Menyiapkan Gambar…' : 'Download QR (Offline)'}</span>
            </button>
          )}

          <p className="text-white/70 text-xs">
            {isExpired
              ? 'QR Code nonaktif · ketuk di luar untuk menutup'
              : 'Tunjukkan ke panitia di pintu masuk · ketuk di luar untuk menutup'}
          </p>
        </div>
      )}
    </>
  );
};

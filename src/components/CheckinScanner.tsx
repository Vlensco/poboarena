'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, CheckCircle2, XCircle, AlertTriangle, Phone, User, X } from 'lucide-react';
import { usePoboApp } from '../context/PoboContext';
import { extractTicketCode, POSITION_LABEL } from '../lib/capacity';
import type { Position } from '../types';

interface ScanResult {
  ok: boolean;
  result: 'success' | 'already' | 'expired' | 'invalid' | 'wrong_event' | 'not_eligible';
  message: string;
  code: string;
  scannedAt: string;
  member?: {
    name: string;
    email: string;
    wa: string;
    avatarUrl?: string;
    memberCode?: string;
    position: string;
    eventTitle: string;
    checkedInAt: string | null;
  };
}

const COOLDOWN_MS = 2200;

function playBeep(ok: boolean) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'square';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };
    const now = ctx.currentTime;
    if (ok) {
      playTone(880, now, 0.12);
      playTone(1174, now + 0.11, 0.16);
    } else {
      playTone(260, now, 0.14);
      playTone(200, now + 0.16, 0.22);
    }
    setTimeout(() => void ctx.close().catch(() => undefined), 600);
  } catch {
    // ignore audio block
  }
}

function getHeadline(result: ScanResult['result']): string {
  switch (result) {
    case 'success':
      return 'BERHASIL CHECK-IN · BOLEH MASUK';
    case 'wrong_event':
      return 'ERROR: SALAH EVENT';
    case 'already':
      return 'ERROR: QR SUDAH DI-SCAN';
    case 'expired':
      return 'ERROR: EVENT SUDAH DITUTUP';
    case 'not_eligible':
      return 'ERROR: TIKET TIDAK AKTIF';
    default:
      return 'ERROR: QR TIDAK VALID';
  }
}

export const CheckinScanner: React.FC<{ eventId?: string }> = ({ eventId: fixedEventId }) => {
  const { state, adminRecap, loadAdminRecap } = usePoboApp();
  const [pickedEventId, setEventId] = useState(state.currentEvent.id);
  const eventId = fixedEventId || pickedEventId;
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [last, setLast] = useState<ScanResult | null>(null);
  const [showFloatingBanner, setShowFloatingBanner] = useState(false);
  const [history, setHistory] = useState<ScanResult[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const busyUntilRef = useRef(0);
  const lastCodeRef = useRef({ code: '', at: 0 });
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eventIdRef = useRef(eventId);
  eventIdRef.current = eventId;

  const dismissBanner = () => {
    setShowFloatingBanner(false);
    busyUntilRef.current = 0;
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
  };

  const submitCode = useCallback(
    async (raw: string, fromCamera = false) => {
      const code = extractTicketCode(raw);
      if (!code || Date.now() < busyUntilRef.current) return;
      // Same QR held continuously in front of camera should not immediately flip success -> already scanned.
      if (fromCamera && lastCodeRef.current.code === code && Date.now() - lastCodeRef.current.at < 5500) return;
      lastCodeRef.current = { code, at: Date.now() };
      busyUntilRef.current = Date.now() + COOLDOWN_MS;
      const res = await fetch('/api/admin/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, eventId: eventIdRef.current }),
      }).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const result: ScanResult = data
        ? { ...data, code: data.code || code, scannedAt: nowStr }
        : { ok: false, result: 'invalid', message: 'Server tidak merespons. Periksa koneksi internet.', code, scannedAt: nowStr };

      setLast(result);
      setShowFloatingBanner(true);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => setShowFloatingBanner(false), 6500);
      setHistory(prev => [result, ...prev].slice(0, 30));
      playBeep(result.ok);
      if (navigator.vibrate) navigator.vibrate(result.ok ? 90 : [70, 60, 120]);
      if (result.ok) void loadAdminRecap();
    },
    [loadAdminRecap]
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  // Camera loop: decode a frame ~6x per second with jsQR.
  useEffect(() => {
    if (!isCameraOn) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (cancelled) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        timer = setInterval(() => {
          const canvas = canvasRef.current;
          if (!canvas || video.readyState < 2) return;
          const w = video.videoWidth;
          const h = video.videoHeight;
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, w, h);
          const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
          if (found?.data) void submitCode(found.data, true);
        }, 160);
      } catch (err) {
        setCameraError(
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Izinkan kamera di browser.'
            : 'Kamera tidak tersedia. Kamera hanya jalan di HTTPS atau localhost; pakai input manual di bawah.'
        );
        setIsCameraOn(false);
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [isCameraOn, submitCode]);

  const summary = adminRecap?.summary.find(s => s.id === eventId);
  const tone =
    last?.result === 'success'
      ? 'bg-[#0f7a3d] text-white border-[#0b5c2d]'
      : last?.result === 'already'
        ? 'bg-[#b45309] text-white border-[#92400e]'
        : 'bg-[#b91c1c] text-white border-[#991b1b]';

  const ResultBody = ({ item, compact = false }: { item: ScanResult; compact?: boolean }) => (
    <div className={`space-y-2 ${compact ? '' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-base sm:text-lg font-extrabold uppercase leading-tight">
          {item.result === 'success' ? (
            <CheckCircle2 className="w-6 h-6 shrink-0" />
          ) : item.result === 'already' ? (
            <AlertTriangle className="w-6 h-6 shrink-0" />
          ) : (
            <XCircle className="w-6 h-6 shrink-0" />
          )}
          <span>{getHeadline(item.result)}</span>
        </div>
        {compact && (
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Tutup notifikasi scan"
            className="p-1 rounded-lg bg-black/20 hover:bg-black/35 text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs sm:text-sm font-semibold opacity-95 leading-snug">{item.message}</p>

      {item.member && (
        <div className="bg-black/20 rounded-xl p-2.5 flex items-center gap-3 text-xs sm:text-sm">
          {item.member.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.member.avatarUrl}
              alt={item.member.name}
              className="w-11 h-11 rounded-full object-cover border-2 border-white/70 shrink-0"
            />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-bold text-sm sm:text-base flex items-center gap-1.5 truncate">
              <User className="w-3.5 h-3.5 shrink-0 opacity-85" />
              <span className="truncate">{item.member.name}</span>
            </div>
            <div className="pobo-mono text-xs flex items-center gap-1.5 opacity-95">
              <Phone className="w-3.5 h-3.5 shrink-0 opacity-85" />
              <span>{item.member.wa || '-'}</span>
            </div>
            {item.member.memberCode && <div className="pobo-mono text-xs font-bold opacity-95">{item.member.memberCode}</div>}
            {item.member.eventTitle && (
              <div className="text-[11px] opacity-85 truncate">
                {POSITION_LABEL[item.member.position as Position] || item.member.position} · {item.member.eventTitle}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] pobo-mono opacity-85">
        <span>{item.code}</span>
        <span>{item.scannedAt}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Phone only: popup visible without scrolling. While it shows, the inline card below is hidden
          so the same result never appears twice; desktop uses the card beside the camera instead. */}
      {showFloatingBanner && last && (
        <div
          role="alert"
          aria-live="assertive"
          className={`lg:hidden fixed top-16 inset-x-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-[75] rounded-2xl border-2 shadow-2xl p-4 ${tone}`}
        >
          <ResultBody item={last} compact />
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
        {!fixedEventId && (
          <label className="flex flex-col gap-1 min-w-0 w-full sm:max-w-md text-xs font-semibold text-[var(--pobo-ink-muted)] uppercase tracking-wider">
            Event yang di-scan
            <select
              value={eventId}
              onChange={e => setEventId(e.target.value)}
              className="w-full min-w-0 min-h-[44px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] text-sm normal-case font-normal rounded-lg"
            >
              {state.eventsList.map(e => (
                <option key={e.id} value={e.id}>
                  {e.title} — {e.date}
                </option>
              ))}
            </select>
          </label>
        )}
        {summary && (
          <div className="pobo-mono text-sm text-[var(--pobo-ink)]" aria-live="polite">
            Hadir <strong>{summary.checkedIn}</strong> / {summary.confirmed} peserta terkonfirmasi
          </div>
        )}
      </div>

      {/* MOBILE-FIRST: Immediate inline status banner ABOVE camera so mobile users never have to scroll */}
      {last && !showFloatingBanner && (
        <div className={`lg:hidden rounded-xl border p-4 shadow-sm ${tone}`}>
          <ResultBody item={last} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-3 min-w-0">
          <div className="relative aspect-square max-w-md w-full bg-black overflow-hidden border border-[var(--pobo-border)] rounded-xl">
            <video ref={videoRef} muted playsInline className={`w-full h-full object-cover ${isCameraOn ? '' : 'hidden'}`} />
            {!isCameraOn && (
              <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm p-6 text-center">
                Kamera mati. Tekan &quot;Nyalakan Kamera&quot; lalu arahkan ke QR tiket atau QR ID member.
              </div>
            )}
            {isCameraOn && <div className="absolute inset-[18%] border-2 border-white/80 pointer-events-none" />}
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <button
            type="button"
            onClick={() => {
              setCameraError('');
              setIsCameraOn(v => !v);
            }}
            className="min-h-[44px] px-5 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 rounded-lg cursor-pointer"
          >
            {isCameraOn ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
            {isCameraOn ? 'Matikan Kamera' : 'Nyalakan Kamera'}
          </button>
          {cameraError && (
            <div role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {cameraError}
            </div>
          )}

          <form
            onSubmit={e => {
              e.preventDefault();
              busyUntilRef.current = 0; // manual entry skips the camera cooldown
              void submitCode(manualCode);
              setManualCode('');
            }}
            className="flex gap-2 max-w-md"
          >
            <label htmlFor="manual-ticket" className="sr-only">Kode tiket atau ID member</label>
            <input
              id="manual-ticket"
              value={manualCode}
              onChange={e => setManualCode(e.target.value)}
              placeholder="Kode tiket (PB-…) atau ID member (POBO-…)"
              className="flex-1 min-w-0 min-h-[44px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] pobo-mono text-sm uppercase rounded-lg"
            />
            <button type="submit" className="shrink-0 min-h-[44px] px-4 border border-[var(--pobo-border-strong)] font-bold text-xs uppercase rounded-lg cursor-pointer">
              Check-in
            </button>
          </form>
        </div>

        <div className="space-y-3 min-w-0" aria-live="assertive">
          {last ? (
            <div className={`hidden lg:block p-5 rounded-xl border ${tone}`}>
              <ResultBody item={last} />
            </div>
          ) : (
            <div className="p-5 rounded-xl border border-dashed border-[var(--pobo-border)] text-sm text-[var(--pobo-ink-muted)]">
              Hasil scan (Nama, No. HP, status berhasil/error) akan langsung muncul otomatis di layar atas. Setiap QR hanya bisa check-in satu kali.
            </div>
          )}

          {history.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Riwayat Scan Sesi Ini ({history.length})</div>
              <ul className="divide-y divide-[var(--pobo-border)] border border-[var(--pobo-border)] rounded-xl bg-white text-xs max-h-72 overflow-y-auto">
                {history.map((h, i) => (
                  <li key={i} className="px-3 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-zinc-900 truncate">
                        {h.member?.name || h.code}
                        {h.member?.wa ? <span className="font-mono text-zinc-500 font-normal"> · {h.member.wa}</span> : null}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">{h.message}</div>
                    </div>
                    <span className={`shrink-0 font-bold ${h.ok ? 'text-[#0f7a3d]' : h.result === 'already' ? 'text-[#b45309]' : 'text-[#b91c1c]'}`}>
                      {h.ok
                        ? 'MASUK'
                        : h.result === 'wrong_event'
                          ? 'SALAH EVENT'
                          : h.result === 'already'
                            ? 'SUDAH SCAN'
                            : 'ERROR'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

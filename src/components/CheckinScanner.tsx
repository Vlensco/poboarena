'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { usePoboApp } from '../context/PoboContext';

interface ScanResult {
  ok: boolean;
  result: 'success' | 'already' | 'expired' | 'invalid' | 'wrong_event' | 'not_eligible';
  message: string;
  code: string;
  member?: {
    name: string;
    email: string;
    wa: string;
    avatarUrl?: string;
    position: string;
    eventTitle: string;
    checkedInAt: string | null;
  };
}

const COOLDOWN_MS = 2500;

export const CheckinScanner: React.FC<{ eventId?: string }> = ({ eventId: fixedEventId }) => {
  const { state, adminRecap, loadAdminRecap } = usePoboApp();
  const [pickedEventId, setEventId] = useState(state.currentEvent.id);
  const eventId = fixedEventId || pickedEventId;
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [last, setLast] = useState<ScanResult | null>(null);
  const [history, setHistory] = useState<ScanResult[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const busyUntilRef = useRef(0);
  const lastCodeRef = useRef({ code: '', at: 0 });
  const eventIdRef = useRef(eventId);
  eventIdRef.current = eventId;

  const submitCode = useCallback(
    async (raw: string, fromCamera = false) => {
      const code = raw.trim().toUpperCase();
      if (!code || Date.now() < busyUntilRef.current) return;
      // The same QR held in front of the camera must not flip "Boleh Masuk" into "Sudah dipakai".
      if (fromCamera && lastCodeRef.current.code === code && Date.now() - lastCodeRef.current.at < 8000) return;
      lastCodeRef.current = { code, at: Date.now() };
      busyUntilRef.current = Date.now() + COOLDOWN_MS;
      const res = await fetch('/api/admin/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, eventId: eventIdRef.current }),
      }).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      const result: ScanResult = data
        ? { ...data, code }
        : { ok: false, result: 'invalid', message: 'Server tidak merespons', code };
      setLast(result);
      setHistory(prev => [result, ...prev].slice(0, 30));
      if (navigator.vibrate) navigator.vibrate(result.ok ? 80 : [60, 60, 60]);
      if (result.ok) void loadAdminRecap();
    },
    [loadAdminRecap]
  );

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
      ? 'bg-[#0f7a3d] text-white'
      : last?.result === 'already'
        ? 'bg-[#b45309] text-white'
        : 'bg-[#b91c1c] text-white';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
        {!fixedEventId && <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--pobo-ink-muted)] uppercase tracking-wider">
          Event yang di-scan
          <select
            value={eventId}
            onChange={e => setEventId(e.target.value)}
            className="min-h-[44px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] text-sm normal-case font-normal"
          >
            {state.eventsList.map(e => (
              <option key={e.id} value={e.id}>
                {e.title} — {e.date}
              </option>
            ))}
          </select>
        </label>}
        {summary && (
          <div className="pobo-mono text-sm text-[var(--pobo-ink)]" aria-live="polite">
            Hadir <strong>{summary.checkedIn}</strong> / {summary.confirmed} peserta terkonfirmasi
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="relative aspect-square max-w-md w-full bg-black overflow-hidden border border-[var(--pobo-border)]">
            <video ref={videoRef} muted playsInline className={`w-full h-full object-cover ${isCameraOn ? '' : 'hidden'}`} />
            {!isCameraOn && (
              <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm p-6 text-center">
                Kamera mati. Tekan &quot;Nyalakan Kamera&quot; lalu arahkan ke QR tiket peserta.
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
            className="min-h-[44px] px-5 bg-[#d12328] hover:bg-[#b51c20] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            {isCameraOn ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
            {isCameraOn ? 'Matikan Kamera' : 'Nyalakan Kamera'}
          </button>
          {cameraError && <p className="text-xs text-[#b91c1c]">{cameraError}</p>}

          <form
            onSubmit={e => {
              e.preventDefault();
              busyUntilRef.current = 0; // manual entry skips the camera cooldown
              void submitCode(manualCode);
              setManualCode('');
            }}
            className="flex gap-2 max-w-md"
          >
            <label htmlFor="manual-ticket" className="sr-only">Kode tiket</label>
            <input
              id="manual-ticket"
              value={manualCode}
              onChange={e => setManualCode(e.target.value)}
              placeholder="Ketik kode tiket, mis. PB-ABCD123456"
              className="flex-1 min-h-[44px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] pobo-mono text-sm uppercase"
            />
            <button type="submit" className="min-h-[44px] px-4 border border-[var(--pobo-border-strong)] font-bold text-xs uppercase cursor-pointer">
              Check-in
            </button>
          </form>
        </div>

        <div className="space-y-3" aria-live="assertive">
          {last ? (
            <div className={`p-5 ${tone} space-y-2`}>
              <div className="flex items-center gap-2 text-xl font-extrabold uppercase">
                {last.result === 'success' ? (
                  <CheckCircle2 className="w-7 h-7" />
                ) : last.result === 'already' ? (
                  <AlertTriangle className="w-7 h-7" />
                ) : (
                  <XCircle className="w-7 h-7" />
                )}
                {last.result === 'success'
                  ? 'Boleh Masuk · QR Expired'
                  : last.result === 'already' || last.result === 'expired'
                    ? 'QR Expired / Invalid'
                    : 'Ditolak'}
              </div>
              <p className="text-sm font-semibold">{last.message}</p>
              {last.member && (
                <div className="text-sm opacity-95 flex items-center gap-3 pt-1">
                  {last.member.avatarUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={last.member.avatarUrl}
                      alt={last.member.name}
                      className="w-12 h-12 rounded-full object-cover border-2 border-white/60 shrink-0"
                    />
                  )}
                  <div>
                    <div className="text-lg font-bold">{last.member.name}</div>
                    <div>{last.member.position} · {last.member.eventTitle}</div>
                    <div className="pobo-mono text-xs">{last.member.email} · {last.member.wa}</div>
                  </div>
                </div>
              )}
              <div className="pobo-mono text-xs opacity-80">{last.code}</div>
            </div>
          ) : (
            <div className="p-5 border border-dashed border-[var(--pobo-border)] text-sm text-[var(--pobo-ink-muted)]">
              Hasil scan muncul di sini. Setiap QR hanya bisa check-in satu kali.
            </div>
          )}

          {history.length > 0 && (
            <ul className="divide-y divide-[var(--pobo-border)] border border-[var(--pobo-border)] text-xs max-h-72 overflow-y-auto">
              {history.map((h, i) => (
                <li key={i} className="px-3 py-2 flex justify-between gap-2">
                  <span className="truncate">{h.member?.name || h.code}</span>
                  <span className={h.ok ? 'text-[#0f7a3d] font-bold' : 'text-[#b91c1c] font-bold'}>
                    {h.ok ? 'MASUK (EXPIRED)' : h.result === 'already' || h.result === 'expired' ? 'QR EXPIRED' : 'DITOLAK'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

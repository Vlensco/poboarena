'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, Building2, Smartphone, CreditCard, CheckCircle2, Loader2, X, Lock, RefreshCw, ExternalLink } from 'lucide-react';
import { CountryCode, LocaleLang, MatchdayEvent, MemberState, Player, Position } from '../types';
import { usePoboApp } from '../context/PoboContext';
import { formatEventPrice } from '../lib/i18n';
import {
  getAvailablePositions,
  getPositionCounts,
  getRemainingForPosition,
  isEventCompletelyFull,
  POSITION_LABEL,
  POSITIONS,
  serverCapacity,
} from '../lib/capacity';

interface MidtransSnapCallbacks {
  onSuccess?: (result?: { order_id?: string; payment_type?: string }) => void;
  onPending?: (result?: { order_id?: string; payment_type?: string }) => void;
  onError?: (result?: { status_message?: string }) => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, callbacks?: MidtransSnapCallbacks) => void;
    };
  }
}

interface MidtransModalProps {
  player: Omit<Player, 'id' | 'registeredAt' | 'orderId'>;
  amount: number;
  eventId: string;
  eventTitle: string;
  event?: MatchdayEvent;
  isWaitlist?: boolean;
  country?: CountryCode;
  lang?: LocaleLang;
  initialPosition?: Position;
  allowPositionSelect?: boolean;
  isNonFootball?: boolean;
  isTeamTournament?: boolean;
  teamName?: string;
  onSuccess: (paymentDetails: {
    orderId: string;
    paidAmount: number;
    method: string;
    position?: Position;
    isWaitlist?: boolean;
  }) => void;
  onClose: () => void;
}

export const MidtransModal: React.FC<MidtransModalProps> = ({
  player,
  amount,
  eventId,
  eventTitle,
  event: propEvent,
  country = 'id',
  lang = 'id',
  initialPosition,
  allowPositionSelect = false,
  isNonFootball = false,
  isTeamTournament = false,
  teamName,
  onSuccess,
  onClose,
}) => {
  const { applyMemberState, state } = usePoboApp();
  const targetEvent = propEvent || state.eventsList.find(e => e.id === eventId);
  const posCounts = getPositionCounts(targetEvent?.confirmed || []);
  const availablePositions = targetEvent ? getAvailablePositions(targetEvent, posCounts) : POSITIONS;
  const preferredPos = initialPosition || player.position || 'FORWARD';
  const safeInitialPos =
    !isNonFootball && targetEvent && serverCapacity(targetEvent, posCounts, preferredPos)
      ? availablePositions[0] || preferredPos
      : preferredPos;

  const [method, setMethod] = useState<'qris' | 'va' | 'ewallet' | 'cc'>('qris');
  const [selectedPosition, setSelectedPosition] = useState<Position>(safeInitialPos);
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'select' | 'pay' | 'pending' | 'success'>('select');
  const [snapError, setSnapError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState('—');
  const [snapToken, setSnapToken] = useState<string | null>(null);
  const eventFull = targetEvent ? isEventCompletelyFull(targetEvent, posCounts) : false;
  const selectedPosFull =
    !isNonFootball && targetEvent ? serverCapacity(targetEvent, posCounts, selectedPosition) : false;

  const clientKey = (process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || '').trim();
  const isProdFlag = (process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION || '').trim().toLowerCase();
  const isSnapProduction =
    isProdFlag === 'true'
      ? true
      : isProdFlag === 'false'
        ? false
        : Boolean(clientKey && !clientKey.startsWith('SB-'));
  const isLiveSnapEnabled = country === 'id' && Boolean(clientKey);

  useEffect(() => {
    if (!isLiveSnapEnabled || typeof window === 'undefined' || window.snap) return;
    const scriptSrc = isSnapProduction
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js';
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${scriptSrc}"]`);
    if (existing) return;

    const script = document.createElement('script');
    script.src = scriptSrc;
    script.async = true;
    script.setAttribute('data-client-key', clientKey);
    document.body.appendChild(script);
  }, [clientKey, isLiveSnapEnabled, isSnapProduction]);

  const formattedTotal = formatEventPrice(amount, country);

  const methodOptions =
    country === 'sg'
      ? {
        qrisTitle: 'PayNow QR',
        qrisSub: 'DBS PayLah, OCBC Digital, UOB TMRW',
        vaTitle: 'Bank Transfer / FAST',
        vaSub: 'DBS, OCBC, UOB Instant',
        ewalletTitle: 'E-Wallet',
        ewalletSub: 'GrabPay, ShopeePay SG',
        ccTitle: 'Credit / Debit Card',
        ccSub: 'Visa, Mastercard, AMEX',
        gatewayBadge: 'SG Gateway',
      }
      : country === 'my'
        ? {
          qrisTitle: 'DuitNow QR',
          qrisSub: "Maybank MAE, CIMB, Touch 'n Go",
          vaTitle: 'FPX Online Banking',
          vaSub: 'Maybank2u, CIMB Clicks, RHB',
          ewalletTitle: 'E-Wallet',
          ewalletSub: "Touch 'n Go, GrabPay, Boost",
          ccTitle: 'Credit / Debit Card',
          ccSub: 'Visa, Mastercard',
          gatewayBadge: 'MY Gateway',
        }
        : {
          qrisTitle: 'QRIS',
          qrisSub: 'GoPay, OVO, Dana, ShopeePay',
          vaTitle: 'Virtual Account',
          vaSub: 'BCA, Mandiri, BNI, BRI',
          ewalletTitle: 'E-Wallet',
          ewalletSub: 'Dana, LinkAja, OVO',
          ccTitle: lang === 'en' ? 'Credit / Debit Card' : 'Kartu Kredit / Debit',
          ccSub: 'Visa, Mastercard, JCB',
          gatewayBadge: 'Midtrans',
        };

  const getMethodLabel = useCallback(() => {
    if (method === 'qris') return `${methodOptions.qrisTitle}`;
    if (method === 'va') return `${methodOptions.vaTitle}`;
    if (method === 'ewallet') return `${methodOptions.ewalletSub}`;
    return methodOptions.ccTitle;
  }, [method, methodOptions]);

  const finishSuccess = useCallback(
    (member: MemberState, paidOrderId: string, paidMethod: string) => {
      applyMemberState(member);
      const ticket = member.tickets.find(t => t.eventId === eventId);
      setStep('success');
      setTimeout(() => {
        onSuccess({
          orderId: paidOrderId,
          paidAmount: amount,
          method: paidMethod,
          position: selectedPosition,
          isWaitlist: ticket?.status === 'waiting',
        });
      }, 800);
    },
    [applyMemberState, eventId, onSuccess, amount, selectedPosition]
  );

  // The server re-checks the order with Midtrans; the popup result alone is never trusted.
  const confirmOrder = useCallback(
    async (paidOrderId: string, usedMethod: string, silentPending = false) => {
      if (!silentPending) {
        setIsProcessing(true);
        setStep('pay');
      }
      const res = await fetch('/api/payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: paidOrderId }),
      }).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      if (!silentPending) setIsProcessing(false);

      if (data?.ok && data.status === 'PAID') {
        finishSuccess(data.member, paidOrderId, usedMethod);
        return;
      }
      if (data?.member) applyMemberState(data.member);

      if (data?.status === 'FAILED') {
        setSnapToken(null);
        setStep('select');
        setSnapError(lang === 'en' ? 'Payment failed or expired. Please try again.' : 'Pembayaran gagal atau kedaluwarsa. Silakan ulangi pembayaran.');
      } else {
        setStep('pending');
      }
    },
    [applyMemberState, finishSuccess, lang]
  );

  // Auto-poll Midtrans order status while user completes QRIS/VA payment
  useEffect(() => {
    if (step !== 'pending' || !orderId || orderId === '—') return;
    const id = setInterval(() => {
      void confirmOrder(orderId, getMethodLabel(), true);
    }, 4500);
    return () => clearInterval(id);
  }, [step, orderId, confirmOrder, getMethodLabel]);

  const openSnapPopup = (token: string, activeOrderId: string) => {
    const snapReady = window.snap;
    if (!snapReady) {
      setSnapError('Midtrans Snap gagal dimuat. Pastikan koneksi internet aktif.');
      setStep('select');
      return;
    }
    snapReady.pay(token, {
      onSuccess: result => {
        void confirmOrder(
          activeOrderId,
          result?.payment_type ? `Midtrans (${result.payment_type.toUpperCase()})` : getMethodLabel()
        );
      },
      onPending: () => {
        void confirmOrder(activeOrderId, getMethodLabel());
      },
      onError: result => {
        setStep('select');
        setSnapError(
          result?.status_message ||
            (lang === 'en' ? 'Midtrans payment failed.' : 'Pembayaran Midtrans gagal.')
        );
      },
      onClose: () => {
        void confirmOrder(activeOrderId, getMethodLabel(), true);
      },
    });
  };

  const handlePay = async () => {
    if (eventFull) {
      setSnapError('Kuota event ini sudah penuh. Tidak dapat mendaftar.');
      return;
    }
    if (selectedPosFull) {
      setSnapError(`Kuota posisi ${POSITION_LABEL[selectedPosition]} sudah habis. Pilih posisi lain yang masih tersedia.`);
      return;
    }
    setSnapError(null);
    setIsProcessing(true);
    setStep('pay');

    try {
      const res = await fetch('/api/midtrans/snap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          position: selectedPosition,
          paymentMethod: method,
          ...(teamName ? { teamName } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
        orderId?: string;
        simulated?: boolean;
        member?: MemberState;
      };
      if (!res.ok || !data.ok || !data.orderId) {
        throw new Error(data.error || 'Gagal membuat transaksi pembayaran.');
      }
      const newOrderId = data.orderId;
      setOrderId(newOrderId);

      if (data.simulated && data.member) {
        setIsProcessing(false);
        finishSuccess(data.member, newOrderId, lang === 'en' ? 'Test payment (simulated)' : 'Pembayaran Tes (Simulasi)');
        return;
      }

      // Wait briefly if snap.js is still finishing initial download
      let snapReady = window.snap;
      for (let i = 0; i < 20 && !snapReady; i++) {
        await new Promise(r => setTimeout(r, 150));
        snapReady = window.snap;
      }
      if (!snapReady || !data.token) {
        throw new Error('Midtrans Snap gagal dimuat. Pastikan koneksi internet aktif.');
      }

      setSnapToken(data.token);
      setIsProcessing(false);
      openSnapPopup(data.token, newOrderId);
    } catch (err) {
      setIsProcessing(false);
      setStep('select');
      setSnapError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Failed to connect to the payment server.'
            : 'Gagal terhubung ke server pembayaran.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090b]/85 backdrop-blur-sm">
      <div className="w-full max-w-md pobo-card shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-[#0d0d0f] text-white border-b border-[#262830] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 bg-[#16171b] border border-[#30333d] flex items-center justify-center pobo-display font-bold text-sm text-[var(--pobo-accent)] shrink-0">
              M
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="pobo-display uppercase font-bold text-sm text-white tracking-wide">
                  {lang === 'en' ? 'Ticket Payment' : 'Pembayaran Tiket'}
                </span>
                <span className="pobo-mono text-[10px] bg-[#16171b] border border-[#30333d] text-[#b4b4bc] px-2 py-0.5 uppercase font-semibold">
                  {methodOptions.gatewayBadge}
                </span>
              </div>
              <p className="text-[11px] text-[#8e909c] truncate max-w-[240px]">{eventTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="text-[#b4b4bc] hover:text-white p-1.5 border border-[#2c2e38] bg-[#16171b] transition cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Summary */}
        <div className="bg-[var(--pobo-surface)] px-5 py-3.5 border-b border-[var(--pobo-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] block">
              Order #{orderId}
            </span>
            <span className="text-sm font-extrabold text-[var(--pobo-ink)] block truncate">
              {player.name}
            </span>
            {isTeamTournament && teamName && (
              <span className="pobo-mono text-[11px] font-bold text-[var(--pobo-accent-ink)] block">
                Tim: {teamName} (Harga per tim)
              </span>
            )}
            {!isNonFootball && (
              <span className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)] block">
                {selectedPosition === 'GK' ? 'Kiper (GK)' : `Outfield (${selectedPosition})`}
              </span>
            )}
          </div>
          <div className="text-right shrink-0">
            <span className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] block">
              {lang === 'en' ? 'Total Due' : 'Total Bayar'}
            </span>
            <span className="text-base font-bold text-[var(--pobo-accent-ink)] pobo-mono">
              {formattedTotal}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {step === 'select' && (
            <>
              {allowPositionSelect && !isNonFootball && (
                <div>
                  <label className="pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] block mb-1.5">
                    Pilih Posisi Bermain
                  </label>
                  <select
                    value={selectedPosition}
                    onChange={e => {
                      setSelectedPosition(e.target.value as Position);
                      setSnapError(null);
                    }}
                    className="w-full pobo-input p-2.5 text-xs"
                  >
                    {POSITIONS.map(pos => {
                      const fullPos = targetEvent ? serverCapacity(targetEvent, posCounts, pos) : false;
                      const rem = targetEvent ? getRemainingForPosition(targetEvent, posCounts, pos) : null;
                      const label =
                        pos === 'FORWARD'
                          ? 'Forward (Depan / Penyerang)'
                          : pos === 'MIDFIELD'
                            ? 'Midfielder (Tengah)'
                            : pos === 'BACK'
                              ? 'Defender (Belakang)'
                              : 'Kiper (GK)';
                      return (
                        <option key={pos} value={pos} disabled={fullPos}>
                          {label}
                          {rem !== null ? (fullPos ? ' — Penuh' : ` — ${rem} slot tersisa`) : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label className="pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] block">
                  {lang === 'en' ? 'Select Payment Method' : 'Pilih Metode Pembayaran'}
                </label>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setMethod('qris')}
                    className={`p-3 border text-left flex items-center justify-between transition cursor-pointer ${
                      method === 'qris'
                        ? 'border-[var(--pobo-border-strong)] border-l-[3px] border-l-[color:var(--pobo-accent)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)]'
                        : 'border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <QrCode className="w-4 h-4 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
                      <div>
                        <span className="font-bold text-xs block text-[var(--pobo-ink)]">
                          {methodOptions.qrisTitle}
                        </span>
                        <span className="text-[11px] text-[var(--pobo-ink-muted)]">
                          {methodOptions.qrisSub}
                        </span>
                      </div>
                    </div>
                    <span className="pobo-mono text-[10px] uppercase text-[var(--pobo-ink-muted)]">
                      {lang === 'en' ? 'Instant' : 'Instan'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod('va')}
                    className={`p-3 border text-left flex items-center justify-between transition cursor-pointer ${
                      method === 'va'
                        ? 'border-[var(--pobo-border-strong)] border-l-[3px] border-l-[color:var(--pobo-accent)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)]'
                        : 'border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Building2 className="w-4 h-4 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
                      <div>
                        <span className="font-bold text-xs block text-[var(--pobo-ink)]">
                          {methodOptions.vaTitle}
                        </span>
                        <span className="text-[11px] text-[var(--pobo-ink-muted)]">
                          {methodOptions.vaSub}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod('ewallet')}
                    className={`p-3 border text-left flex items-center justify-between transition cursor-pointer ${
                      method === 'ewallet'
                        ? 'border-[var(--pobo-border-strong)] border-l-[3px] border-l-[color:var(--pobo-accent)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)]'
                        : 'border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Smartphone className="w-4 h-4 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
                      <div>
                        <span className="font-bold text-xs block text-[var(--pobo-ink)]">
                          {methodOptions.ewalletTitle}
                        </span>
                        <span className="text-[11px] text-[var(--pobo-ink-muted)]">
                          {methodOptions.ewalletSub}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod('cc')}
                    className={`p-3 border text-left flex items-center justify-between transition cursor-pointer ${
                      method === 'cc'
                        ? 'border-[var(--pobo-border-strong)] border-l-[3px] border-l-[color:var(--pobo-accent)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)]'
                        : 'border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-4 h-4 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
                      <div>
                        <span className="font-bold text-xs block text-[var(--pobo-ink)]">
                          {methodOptions.ccTitle}
                        </span>
                        <span className="text-[11px] text-[var(--pobo-ink-muted)]">
                          {methodOptions.ccSub}
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {snapError && (
                <div className="bg-[var(--pobo-danger-soft)] border border-[var(--pobo-danger-border)] p-3 text-xs text-[var(--pobo-danger)]">
                  {snapError}
                </div>
              )}

              <button
                type="button"
                disabled={eventFull || selectedPosFull}
                onClick={handlePay}
                className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer"
              >
                {eventFull
                  ? 'Kuota Event Penuh'
                  : selectedPosFull
                    ? `Kuota ${POSITION_LABEL[selectedPosition]} Habis`
                    : lang === 'en'
                      ? `Pay ${formattedTotal}`
                      : `Bayar ${formattedTotal}`}
              </button>
            </>
          )}

          {step === 'pay' && (
            <div className="py-10 text-center space-y-3">
              <Loader2 className="w-10 h-10 text-[var(--pobo-ink-muted)] animate-spin mx-auto" strokeWidth={1.75} />
              <div>
                <h4 className="pobo-display uppercase font-bold text-[var(--pobo-ink)] text-base">
                  {lang === 'en' ? 'Processing Payment...' : 'Memproses Pembayaran...'}
                </h4>
                <p className="text-xs text-[var(--pobo-ink-muted)] mt-1">
                  {lang === 'en' ? `Connecting to ${getMethodLabel()}` : `Menghubungkan ke ${getMethodLabel()}`}
                </p>
              </div>
            </div>
          )}

          {step === 'pending' && (
            <div className="space-y-4">
              <div className="pobo-subsurface p-4 border-l-[3px] border-l-[color:var(--pobo-accent)] space-y-1.5">
                <p className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-accent-ink)] font-bold">
                  MENUNGGU PEMBAYARAN · #{orderId}
                </p>
                <p className="text-xs text-[var(--pobo-ink)]">
                  Sistem otomatis memeriksa status transaksi tiap beberapa detik. Setelah kamu menyelesaikan pembayaran di aplikasi bank/e-wallet, tiket QR langsung aktif.
                </p>
                {!isSnapProduction && isLiveSnapEnabled && (
                  <p className="text-[11px] text-[var(--pobo-ink-muted)] pt-1">
                    Mode Sandbox aktif — untuk simulasi lunas klik:{' '}
                    <a
                      href="https://simulator.sandbox.midtrans.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--pobo-accent-ink)] font-semibold underline inline-flex items-center gap-0.5"
                    >
                      Midtrans Sandbox Simulator <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                    </a>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {snapToken && (
                  <button
                    type="button"
                    onClick={() => openSnapPopup(snapToken, orderId)}
                    className="min-h-[42px] px-4 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Buka Halaman Bayar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void confirmOrder(orderId, getMethodLabel())}
                  className="min-h-[42px] px-4 border border-[var(--pobo-border-strong)] bg-[var(--pobo-bg)] text-[var(--pobo-ink)] font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Cek Status Sekarang
                </button>
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 bg-[var(--pobo-success-soft)] border border-[var(--pobo-success-border)] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-[var(--pobo-ink)]" strokeWidth={1.75} />
              </div>
              <div>
                <h4 className="pobo-display uppercase font-bold text-[var(--pobo-ink)] text-lg">
                  {lang === 'en' ? 'Payment Confirmed' : 'Pembayaran Berhasil'}
                </h4>
                <p className="text-xs text-[var(--pobo-ink-muted)] mt-1">
                  {lang === 'en'
                    ? 'Preparing your ticket and event details...'
                    : 'Menyiapkan tiket dan detail event kamu...'}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="pobo-tear-line bg-[var(--pobo-surface)] px-5 py-2.5 pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] flex items-center justify-center gap-1.5">
          <Lock className="w-3 h-3 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
          <span>
            {isLiveSnapEnabled
              ? `Midtrans Snap (${isSnapProduction ? 'Production' : 'Sandbox'})`
              : lang === 'en'
                ? 'Regional Payment Gateway'
                : 'Simulasi Pembayaran Lokal'}
          </span>
        </div>
      </div>
    </div>
  );
};

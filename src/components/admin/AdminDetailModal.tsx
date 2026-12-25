'use client';

import React, { useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Shirt,
  Ticket,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { usePoboApp, type AdminRecap } from '@/context/PoboContext';
import { POSITION_LABEL } from '@/lib/capacity';
import type { Position, UserAccount } from '@/types';
import { Avatar, Button, Pill, money } from './ui';

export type AdminPaymentRow = AdminRecap['payments'][number];
export type AdminRegRow = AdminRecap['registrations'][number];

export type AdminModalTarget =
  | { kind: 'member'; email: string; name?: string }
  | { kind: 'payment'; orderId: string }
  | {
      kind: 'kpi';
      title: string;
      subtitle: string;
      mode: 'members' | 'registrations' | 'payments';
      members?: UserAccount[];
      registrations?: AdminRegRow[];
      payments?: AdminPaymentRow[];
    };

function waHref(wa: string): string {
  const digits = String(wa || '').replace(/\D/g, '');
  if (!digits) return '';
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}

function payTone(status: string): 'green' | 'amber' | 'red' | 'zinc' {
  if (status === 'PAID') return 'green';
  if (status === 'PENDING') return 'amber';
  if (status === 'FAILED') return 'red';
  return 'zinc';
}

function payLabel(status: string): string {
  if (status === 'PAID') return 'Sukses (PAID)';
  if (status === 'PENDING') return 'Idle / Menunggu';
  if (status === 'FAILED') return 'Gagal / Batal';
  return status;
}

export const AdminDetailModal: React.FC<{
  target: AdminModalTarget | null;
  onChangeTarget: (next: AdminModalTarget | null) => void;
}> = ({ target, onChangeTarget }) => {
  const { adminRecap, loadAdminRecap, refreshEvents, showToast, requestConfirm } = usePoboApp();
  const [busyAction, setBusyAction] = useState<string | null>(null);

  if (!target) return null;

  const members = adminRecap?.members || [];
  const registrations = adminRecap?.registrations || [];
  const payments = adminRecap?.payments || [];

  const runPaymentAction = async (orderId: string, action: 'sync' | 'mark_paid' | 'mark_failed') => {
    setBusyAction(action);
    try {
      const res = await fetch('/api/admin/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast('error', data?.error || 'Gagal memperbarui status pembayaran.', 'Pembayaran');
        return;
      }
      await Promise.all([loadAdminRecap(), refreshEvents(true)]);
      const statusText = payLabel(data.status || '');
      showToast(
        data.status === 'PAID' ? 'success' : 'info',
        `Status order ${orderId}: ${statusText}.`,
        'Status Pembayaran'
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => onChangeTarget(null)}
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="bg-zinc-950 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {target.kind === 'member' ? (
              <User className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
            ) : target.kind === 'payment' ? (
              <CreditCard className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
            ) : (
              <Ticket className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
            )}
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base truncate">
                {target.kind === 'member'
                  ? `Detail Profil Member${target.name ? ` · ${target.name}` : ''}`
                  : target.kind === 'payment'
                    ? `Detail Transaksi · ${target.orderId}`
                    : target.title}
              </h3>
              {target.kind === 'kpi' && <p className="text-xs text-zinc-400 truncate">{target.subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeTarget(null)}
            aria-label="Tutup modal detail"
            className="w-9 h-9 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {target.kind === 'member' && (() => {
            const needle = target.email.trim().toLowerCase();
            const member = members.find(m => (m.email || '').toLowerCase() === needle);
            const myRegs = registrations.filter(r => r.email.toLowerCase() === needle);
            const myPays = payments.filter(p => p.email.toLowerCase() === needle);
            const displayName = member?.name || myRegs[0]?.name || myPays[0]?.name || target.name || 'Member';
            const displayWa = member?.wa || myRegs[0]?.wa || myPays[0]?.wa || '';
            const displayAvatar = member?.avatarUrl || myRegs[0]?.avatarUrl;
            const displayPos = (member?.position || myRegs[0]?.position || 'FORWARD') as Position;
            const displayShirt = member?.shirtSize || myRegs[0]?.shirtSize || '—';
            const displayBirth = member?.birthDate || (member?.year ? String(member.year) : myRegs[0]?.birthDate || '—');
            const displayAddress = member?.address || myRegs[0]?.address || '—';
            const waLink = waHref(displayWa);

            return (
              <>
                <div className="flex flex-wrap items-center gap-4 bg-zinc-50 border border-zinc-200 rounded-xl p-4">
                  <Avatar name={displayName} src={displayAvatar} size={56} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-bold text-lg text-zinc-900 leading-tight">{displayName}</div>
                    <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1 break-all"><Mail className="w-3.5 h-3.5" /> {target.email}</span>
                      {displayWa && <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {displayWa}</span>}
                    </div>
                  </div>
                  {waLink && (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shrink-0"
                    >
                      Chat WA <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500">Posisi</dt>
                    <dd className="font-bold text-zinc-900 mt-0.5">{POSITION_LABEL[displayPos] || displayPos}</dd>
                  </div>
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500 flex items-center gap-1"><Shirt className="w-3 h-3" /> Ukuran Baju</dt>
                    <dd className="font-bold text-zinc-900 mt-0.5">{displayShirt}</dd>
                  </div>
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500 flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Tgl Lahir</dt>
                    <dd className="font-bold text-zinc-900 mt-0.5">{displayBirth}</dd>
                  </div>
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500 flex items-center gap-1"><MapPin className="w-3 h-3" /> Domisili</dt>
                    <dd className="font-bold text-zinc-900 mt-0.5 break-words">{displayAddress}</dd>
                  </div>
                </dl>

                {/* Joined Events */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Riwayat Event & Tiket ({myRegs.length})
                  </h4>
                  {myRegs.length === 0 ? (
                    <p className="text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl p-4 text-center">Belum mendaftar event.</p>
                  ) : (
                    <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {myRegs.map(r => (
                        <li key={r.id} className="p-3 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-semibold text-zinc-900">{r.eventTitle}</div>
                            <div className="text-zinc-500 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono">{r.ticketCode}</span>
                              <span>·</span>
                              <span>{POSITION_LABEL[r.position as Position] || r.position}</span>
                              {r.checkedInAt && <span>· Hadir {r.checkedInAt.slice(0, 16)}</span>}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Pill tone={r.status === 'confirmed' ? 'green' : r.status === 'waiting' ? 'amber' : 'zinc'}>{r.status}</Pill>
                            {r.orderId && (
                              <button
                                type="button"
                                onClick={() => onChangeTarget({ kind: 'payment', orderId: r.orderId! })}
                                className="px-2.5 py-1 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-mono text-[11px] font-semibold cursor-pointer"
                              >
                                {r.orderId} →
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Member Payments */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Riwayat Transaksi Pembayaran ({myPays.length})
                  </h4>
                  {myPays.length === 0 ? (
                    <p className="text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl p-4 text-center">Belum ada transaksi.</p>
                  ) : (
                    <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {myPays.map(p => (
                        <li key={p.orderId}>
                          <button
                            type="button"
                            onClick={() => onChangeTarget({ kind: 'payment', orderId: p.orderId })}
                            className="w-full text-left p-3 bg-white hover:bg-zinc-50 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-zinc-900">{p.orderId}</div>
                              <div className="text-zinc-500">{p.eventTitle || p.eventId} · {p.createdAt.slice(0, 16)}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-zinc-900">{money(p.amount, p.currency)}</span>
                              <Pill tone={payTone(p.status)}>{payLabel(p.status)}</Pill>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            );
          })()}

          {target.kind === 'payment' && (() => {
            const p = payments.find(x => x.orderId === target.orderId);
            if (!p) {
              return <p className="text-sm text-zinc-500 text-center py-6">Data transaksi tidak ditemukan.</p>;
            }
            const linkedReg = registrations.find(r => r.orderId === p.orderId);
            return (
              <>
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-zinc-500">Order ID</div>
                    <div className="font-mono font-bold text-base text-zinc-900 break-all">{p.orderId}</div>
                  </div>
                  <div className="text-right">
                    <Pill tone={payTone(p.status)}>{payLabel(p.status)}</Pill>
                    <div className="text-xl font-extrabold text-zinc-900 mt-1">{money(p.amount, p.currency)}</div>
                  </div>
                </div>

                {/* Clickable Member Card */}
                <button
                  type="button"
                  onClick={() => onChangeTarget({ kind: 'member', email: p.email, name: p.name })}
                  className="w-full text-left border border-zinc-200 hover:border-zinc-400 rounded-xl p-3.5 flex items-center justify-between gap-3 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Pembayar / Member (Klik untuk profil)</div>
                    <div className="font-bold text-sm text-zinc-900 mt-0.5">{p.name}</div>
                    <div className="text-xs text-zinc-500 break-all">{p.email} · {p.wa}</div>
                  </div>
                  <span className="text-xs font-semibold text-[var(--pobo-accent)] shrink-0">Lihat Profil →</span>
                </button>

                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500">Event</dt>
                    <dd className="font-semibold text-zinc-900 mt-0.5">{p.eventTitle || p.eventId}</dd>
                  </div>
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500">Metode & Status Midtrans</dt>
                    <dd className="font-semibold text-zinc-900 mt-0.5">{p.method || '—'} · {p.midtransStatus || 'belum ada respon'}</dd>
                  </div>
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500">Dibuat Pada</dt>
                    <dd className="font-mono text-zinc-900 mt-0.5">{p.createdAt}</dd>
                  </div>
                  <div className="border border-zinc-200 rounded-xl p-3">
                    <dt className="text-zinc-500">Lunas Pada</dt>
                    <dd className="font-mono text-zinc-900 mt-0.5">{p.paidAt || 'Belum lunas'}</dd>
                  </div>
                </dl>

                {linkedReg && (
                  <div className="border border-zinc-200 rounded-xl p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-zinc-500 block">Tiket Terhubung</span>
                      <span className="font-mono font-bold text-zinc-900">{linkedReg.ticketCode}</span>
                      <span className="text-zinc-500"> · {linkedReg.status} {linkedReg.checkedInAt ? `· Hadir ${linkedReg.checkedInAt.slice(0, 16)}` : ''}</span>
                    </div>
                    <Pill tone={linkedReg.checkedInAt ? 'green' : 'zinc'}>
                      {linkedReg.checkedInAt ? 'Sudah Check-in' : 'Belum Check-in'}
                    </Pill>
                  </div>
                )}

                {p.status !== 'PAID' && (
                  <div className="border-t border-zinc-200 pt-4 flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      disabled={Boolean(busyAction)}
                      onClick={() => void runPaymentAction(p.orderId, 'sync')}
                    >
                      <RefreshCw className={`w-4 h-4 ${busyAction === 'sync' ? 'animate-spin' : ''}`} />
                      Cek Status Midtrans
                    </Button>
                    <Button
                      variant="primary"
                      disabled={Boolean(busyAction)}
                      onClick={() =>
                        requestConfirm({
                          title: 'Konfirmasi Pembayaran Lunas Manual?',
                          message: `Order ${p.orderId} (${p.name} — ${money(p.amount, p.currency)}) akan ditandai PAID dan tiket QR otomatis diterbitkan.`,
                          confirmLabel: 'Konfirmasi Lunas',
                          onConfirm: () => void runPaymentAction(p.orderId, 'mark_paid'),
                        })
                      }
                    >
                      <CheckCircle2 className="w-4 h-4" /> Tandai Lunas Manual
                    </Button>
                    {p.status === 'PENDING' && (
                      <Button
                        variant="danger"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          requestConfirm({
                            title: 'Tandai Order Gagal / Batal?',
                            message: `Order ${p.orderId} akan dipindahkan dari Idle/Menunggu ke status Gagal/Batal.`,
                            confirmLabel: 'Tandai Gagal',
                            isDestructive: true,
                            onConfirm: () => void runPaymentAction(p.orderId, 'mark_failed'),
                          })
                        }
                      >
                        <XCircle className="w-4 h-4" /> Tandai Gagal
                      </Button>
                    )}
                  </div>
                )}
              </>
            );
          })()}

          {target.kind === 'kpi' && (
            <div className="space-y-2">
              {target.mode === 'members' && (
                (target.members || []).length === 0 ? (
                  <p className="text-sm text-zinc-500 text-center py-6">Tidak ada data member.</p>
                ) : (
                  <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                    {(target.members || []).map(m => (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => onChangeTarget({ kind: 'member', email: m.email || '', name: m.name })}
                          className="w-full text-left p-3 hover:bg-zinc-50 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={m.name} src={m.avatarUrl} size={32} />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-zinc-900 truncate">{m.name}</div>
                              <div className="text-xs text-zinc-500 truncate">{m.email} · {m.wa}</div>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[var(--pobo-accent)] shrink-0">Detail →</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              )}

              {target.mode === 'registrations' && (
                (target.registrations || []).length === 0 ? (
                  <p className="text-sm text-zinc-500 text-center py-6">Tidak ada peserta sesuai filter.</p>
                ) : (
                  <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                    {(target.registrations || []).map(r => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => onChangeTarget({ kind: 'member', email: r.email, name: r.name })}
                          className="w-full text-left p-3 hover:bg-zinc-50 flex flex-wrap items-center justify-between gap-2 cursor-pointer text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-zinc-900">{r.name} {r.shirtSize ? `(${r.shirtSize})` : ''}</div>
                            <div className="text-zinc-500">{r.eventTitle} · {r.ticketCode}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Pill tone={r.checkedInAt ? 'green' : r.status === 'waiting' ? 'amber' : 'zinc'}>
                              {r.checkedInAt ? 'Hadir' : r.status}
                            </Pill>
                            <span className="font-semibold text-[var(--pobo-accent)]">Profil →</span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              )}

              {target.mode === 'payments' && (
                (target.payments || []).length === 0 ? (
                  <p className="text-sm text-zinc-500 text-center py-6">Tidak ada transaksi sesuai filter.</p>
                ) : (
                  <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                    {(target.payments || []).map(p => (
                      <li key={p.orderId}>
                        <button
                          type="button"
                          onClick={() => onChangeTarget({ kind: 'payment', orderId: p.orderId })}
                          className="w-full text-left p-3 hover:bg-zinc-50 flex flex-wrap items-center justify-between gap-2 cursor-pointer text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-zinc-900">{p.name}</div>
                            <div className="text-zinc-500 font-mono text-[11px]">{p.orderId} · {p.eventTitle || p.eventId}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-900">{money(p.amount, p.currency)}</span>
                            <Pill tone={payTone(p.status)}>{payLabel(p.status)}</Pill>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

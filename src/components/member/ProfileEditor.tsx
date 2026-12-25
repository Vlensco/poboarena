'use client';

import React, { useRef, useState } from 'react';
import { Camera, ExternalLink, Pencil, X } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import { resizeImage } from '../admin/EventPhotos';
import { WaVerifyField, useWaVerifyEnabled } from '../WaVerifyField';
import { normalizeWa } from '@/lib/wa';
import { SHIRT_SIZES, type MemberState, type Position, type UserAccount } from '@/types';

const inputCls = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[color:var(--pobo-accent)]/40';
const labelCls = 'block text-xs font-semibold text-zinc-700 mb-1';

export const isProfileIncomplete = (me: UserAccount) =>
  !me.name.trim() || !normalizeWa(me.wa) || !me.address.trim() || !me.shirtSize;

/** Profile photo with lightbox enlarge on click and a camera button to upload a 512px JPEG. */
export const AvatarPicker: React.FC<{ me: UserAccount; initials: string }> = ({ me, initials }) => {
  const { applyMemberState, showToast } = usePoboApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      const blob = await resizeImage(file, 512);
      form.append('file', new File([blob], blob.type === 'image/webp' ? 'avatar.webp' : 'avatar.jpg', { type: blob.type || 'image/webp' }));
      const res = await fetch('/api/members/avatar', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!data?.ok) throw new Error(data?.error || 'Gagal upload foto.');
      applyMemberState(data.member as MemberState);
      showToast('success', 'Foto profil diperbarui.', 'Profil');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Gagal upload foto.', 'Profil');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (me.avatarUrl) setLightboxOpen(true);
          else input.current?.click();
        }}
        aria-label={me.avatarUrl ? `Perbesar foto profil ${me.name}` : 'Upload foto profil'}
        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-zinc-800 ring-2 ring-[color:var(--pobo-accent)]/60 flex items-center justify-center text-2xl sm:text-3xl font-extrabold overflow-hidden cursor-pointer"
      >
        {me.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={me.avatarUrl} alt={`Foto profil ${me.name}`} className="w-full h-full object-cover" />
        ) : (
          initials
        )}
      </button>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label="Ganti foto profil"
        className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[var(--pobo-accent)] text-white flex items-center justify-center ring-2 ring-zinc-950 cursor-pointer disabled:opacity-60"
      >
        {busy ? <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Camera className="w-4 h-4" />}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => void upload(e.target.files?.[0])} />

      {lightboxOpen && me.avatarUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[95] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Tutup foto profil"
            className="absolute top-4 right-4 w-10 h-10 bg-[#16171b] border border-[#30333d] hover:border-white text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={me.avatarUrl}
            alt={`Foto profil ${me.name}`}
            onClick={e => e.stopPropagation()}
            className="max-h-[78vh] max-w-[90vw] object-contain border border-[#30333d] bg-[#0d0d0f]"
          />
          <p className="pobo-mono text-sm font-bold text-white uppercase tracking-wider">{me.name}</p>
        </div>
      )}
    </div>
  );
};

/** "Data diri" card: read view with an Edit button; opens by itself when required data is missing. */
export const ProfileEditor: React.FC<{ me: UserAccount }> = ({ me }) => {
  const { applyMemberState, showToast } = usePoboApp();
  const incomplete = isProfileIncomplete(me);
  const [editing, setEditing] = useState(incomplete);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    name: me.name,
    wa: me.wa,
    birthDate: me.birthDate || `${me.year || 1996}-01-01`,
    position: me.position,
    shirtSize: me.shirtSize || '',
    address: me.address,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const waVerify = useWaVerifyEnabled();
  const [waVerifiedFor, setWaVerifiedFor] = useState('');
  const waUnchanged = Boolean(normalizeWa(f.wa)) && normalizeWa(f.wa) === normalizeWa(me.wa);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizeWa(f.wa)) return showToast('warning', 'Nomor WhatsApp tidak valid. Contoh: 081234567890', 'Profil');
    if (waVerify && !waUnchanged && normalizeWa(f.wa) !== waVerifiedFor) {
      return showToast('warning', 'Verifikasi nomor WhatsApp baru dengan kode yang kami kirim.', 'Verifikasi WhatsApp');
    }
    setSaving(true);
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update',
        ...f,
        year: Number(f.birthDate.slice(0, 4)) || me.year,
      }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setSaving(false);
    if (!data?.ok) return showToast('error', data?.error || 'Gagal menyimpan profil.', 'Profil');
    applyMemberState(data.member as MemberState);
    setEditing(false);
    showToast('success', 'Profil disimpan.', 'Profil');
  };

  if (!editing) {
    return (
      <section className="bg-white border border-zinc-200 rounded-2xl p-4">
        <div className="flex justify-between items-center mb-3">
          <h2 className="font-bold text-zinc-900">Data diri</h2>
          <button type="button" onClick={() => setEditing(true)} className="text-sm text-[var(--pobo-accent)] font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          {[
            ['Nama', me.name],
            ['Email', me.email || '—'],
            ['WhatsApp', me.wa || '—'],
            ['Tanggal lahir', me.birthDate || me.year],
            ['Posisi', POSITION_LABEL[me.position]],
            ['Ukuran baju', me.shirtSize || '—'],
            ['Domisili', me.address || '—'],
          ].map(([k, v]) => (
            <div key={String(k)} className="min-w-0">
              <dt className="text-xs text-zinc-500">{k}</dt>
              <dd className="font-medium text-zinc-900 break-words">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <form onSubmit={save} className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
      <h2 className="font-bold text-zinc-900">Edit data diri</h2>
      {incomplete && (
        <p role="alert" className="text-sm bg-amber-50 text-amber-900 rounded-lg p-3">
          Lengkapi nama, WhatsApp, domisili, dan ukuran baju terlebih dahulu.
        </p>
      )}
      <div>
        <label htmlFor="pf-name" className={labelCls}>Nama lengkap *</label>
        <input id="pf-name" value={f.name} onChange={set('name')} autoComplete="name" className={inputCls} required maxLength={120} />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <WaVerifyField
          id="pf-wa"
          value={f.wa}
          onChange={v => setF({ ...f, wa: v })}
          verifiedFor={waVerifiedFor}
          onVerified={setWaVerifiedFor}
          skip={!waVerify || waUnchanged}
          label="Nomor WhatsApp *"
          inputCls={`${inputCls} flex-1 min-w-0`}
          labelCls={labelCls}
        />
        <div>
          <label htmlFor="pf-birth" className={labelCls}>Tanggal lahir *</label>
          <input
            id="pf-birth"
            type="date"
            value={f.birthDate}
            min="1940-01-01"
            max={`${new Date().getFullYear() - 5}-12-31`}
            onChange={set('birthDate')}
            className={inputCls}
            required
          />
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="pf-pos" className={labelCls}>Posisi favorit *</label>
          <select id="pf-pos" value={f.position} onChange={e => setF({ ...f, position: e.target.value as Position })} className={inputCls}>
            {POSITIONS.map(p => <option key={p} value={p}>{POSITION_LABEL[p]}</option>)}
          </select>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="pf-shirt" className="text-xs font-semibold text-zinc-700">Ukuran baju *</label>
            <a
              href="http://pobosportswear.com/sizing"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-semibold text-[var(--pobo-accent)] inline-flex items-center gap-1 hover:underline"
            >
              Size Chart <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
            </a>
          </div>
          <select id="pf-shirt" value={f.shirtSize} onChange={set('shirtSize')} className={inputCls} required>
            <option value="">— Pilih Ukuran Baju —</option>
            {SHIRT_SIZES.map(sz => <option key={sz} value={sz}>{sz}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="pf-city" className={labelCls}>Domisili *</label>
        <input id="pf-city" value={f.address} onChange={set('address')} className={inputCls} required maxLength={255} />
      </div>
      <p className="text-xs text-zinc-500">Email login: <b className="text-zinc-700">{me.email}</b> (tidak bisa diubah)</p>
      <div className="flex gap-2 justify-end">
        {!incomplete && (
          <button type="button" onClick={() => setEditing(false)} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-zinc-600 hover:bg-zinc-100 cursor-pointer">
            Batal
          </button>
        )}
        <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--pobo-accent)] text-white disabled:opacity-60 cursor-pointer">
          {saving ? 'Menyimpan…' : 'Simpan profil'}
        </button>
      </div>
    </form>
  );
};

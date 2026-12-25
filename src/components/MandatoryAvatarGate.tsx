'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, Camera, ExternalLink, Upload } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { SHIRT_SIZES, type MemberState } from '@/types';
import { resizeImage } from './admin/EventPhotos';

/**
 * Blocks navigation/usage for signed-in members who have not uploaded a face profile photo yet,
 * and ensures required jersey sizing / birth date details are completed.
 */
export const MandatoryAvatarGate: React.FC = () => {
  const { currentUserAccount: me, applyMemberState, showToast, handleUserLogout } = usePoboApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [shirtSize, setShirtSize] = useState(me?.shirtSize || '');
  const [birthDate, setBirthDate] = useState(me?.birthDate || (me?.year ? `${me.year}-01-01` : '1996-01-01'));
  const [busy, setBusy] = useState(false);

  if (!me || me.avatarUrl) return null;

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      showToast('warning', 'Wajib upload foto wajah asli untuk melanjutkan.', 'Foto Wajah Wajib');
      return;
    }
    if (!me.shirtSize && !shirtSize) {
      showToast('warning', 'Pilih ukuran baju / jersey kamu terlebih dahulu.', 'Ukuran Baju Wajib');
      return;
    }

    setBusy(true);
    try {
      // Save missing shirtSize / birthDate if needed
      if (!me.shirtSize || !me.birthDate) {
        const upRes = await fetch('/api/members', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update',
            name: me.name,
            wa: me.wa,
            address: me.address,
            position: me.position,
            birthDate,
            shirtSize: shirtSize || me.shirtSize,
          }),
        });
        const upData = await upRes.json().catch(() => null);
        if (upRes.ok && upData?.ok && upData.member) {
          applyMemberState(upData.member as MemberState);
        }
      }

      const form = new FormData();
      const blob = await resizeImage(selectedFile, 512);
      form.append('file', new File([blob], blob.type === 'image/webp' ? 'avatar.webp' : 'avatar.jpg', { type: blob.type || 'image/webp' }));
      const res = await fetch('/api/members/avatar', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.member) {
        throw new Error(data?.error || 'Gagal mengunggah foto profil.');
      }
      applyMemberState(data.member as MemberState);
      showToast('success', 'Foto wajah profil berhasil disimpan. Akun siap digunakan!', 'Profil Lengkap');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengunggah foto.', 'Upload Gagal');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] bg-[#09090b]/92 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md pobo-card shadow-2xl overflow-hidden my-auto">
        <div className="bg-[#0d0d0f] border-b border-[#262830] px-5 py-4 text-white flex items-center gap-3">
          <div className="w-9 h-9 bg-[#16171b] border border-[#30333d] flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="pobo-display text-base font-bold uppercase tracking-wide">
              Wajib Upload Foto Wajah Profil
            </h2>
            <p className="pobo-mono text-[10px] uppercase tracking-wider text-[#b4b4bc]">
              {me.name} · Langkah wajib sebelum lanjut
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="bg-[var(--pobo-danger-soft)] border border-[var(--pobo-danger-border)] p-3 flex items-start gap-2.5 text-xs text-[var(--pobo-ink)]">
            <AlertCircle className="w-4 h-4 text-[var(--pobo-danger)] shrink-0 mt-0.5" strokeWidth={1.75} />
            <p>
              <b>Wajib pakai foto wajah asli &amp; jelas</b> (bukan gambar random/avatar kartun). Foto ini dipakai untuk verifikasi kehadiran di gate event serta profil resmi yang dapat dilihat panitia dan sesama peserta.
            </p>
          </div>

          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="w-32 h-32 border-2 border-dashed border-[var(--pobo-border-strong)] bg-[var(--pobo-surface)] flex flex-col items-center justify-center overflow-hidden cursor-pointer hover:border-[color:var(--pobo-accent)] transition"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Preview foto wajah" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center p-3 space-y-1">
                  <Upload className="w-6 h-6 text-[var(--pobo-ink-muted)] mx-auto" strokeWidth={1.75} />
                  <span className="pobo-mono text-[10px] uppercase font-bold text-[var(--pobo-ink-muted)] block">
                    Pilih Foto Wajah
                  </span>
                </div>
              )}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={e => handleFileChange(e.target.files?.[0])}
            />
          </div>

          {!me.birthDate && (
            <div>
              <label htmlFor="gate-birth" className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                Tanggal Lahir
              </label>
              <input
                id="gate-birth"
                type="date"
                value={birthDate}
                max={`${new Date().getFullYear() - 5}-12-31`}
                min="1940-01-01"
                onChange={e => setBirthDate(e.target.value)}
                className="w-full pobo-input p-2.5 text-sm"
                required
              />
            </div>
          )}

          {!me.shirtSize && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="gate-size" className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)]">
                  Ukuran Baju (Jersey)
                </label>
                <a
                  href="http://pobosportswear.com/sizing"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[var(--pobo-accent-ink)] inline-flex items-center gap-1 hover:underline"
                >
                  Size Chart POBO <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                </a>
              </div>
              <select
                id="gate-size"
                value={shirtSize}
                onChange={e => setShirtSize(e.target.value)}
                className="w-full pobo-input p-2.5 text-sm"
                required
              >
                <option value="">— Pilih Ukuran Baju —</option>
                {SHIRT_SIZES.map(sz => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            {busy ? 'Mengunggah Foto…' : 'Simpan Foto & Lanjutkan'}
          </button>

          <button
            type="button"
            onClick={handleUserLogout}
            className="w-full text-xs text-[var(--pobo-ink-muted)] py-1.5 hover:underline cursor-pointer"
          >
            Keluar dari akun ({me.email})
          </button>
        </form>
      </div>
    </div>
  );
};

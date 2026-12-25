'use client';

import React, { useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, ImagePlus, Link2, RefreshCw, Trash2, X } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { Button, Card, EmptyState, SectionHeader, inputCls } from './ui';

/** Shrinks a photo to max `maxSide` px WebP (with JPEG fallback) so uploads stay fast and lightweight. */
export async function resizeImage(file: File, maxSide = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      b => {
        if (b) return resolve(b);
        canvas.toBlob(jb => (jb ? resolve(jb) : reject(new Error('Gagal memproses foto'))), 'image/jpeg', 0.84);
      },
      'image/webp',
      0.85
    )
  );
}

function getPhotoSourceLabel(url: string): string {
  if (url.startsWith('/api/drive-image')) return 'Google Drive Embed';
  if (url.startsWith('/api/photos/')) return 'Upload Lokal';
  return 'Tautan Eksternal';
}

export const EventPhotos: React.FC = () => {
  const { state, handleUpdateEvent, showToast, requestConfirm } = usePoboApp();
  const evt = state.currentEvent;
  const photos = evt.galleryUrls || [];
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [driveUrl, setDriveUrl] = useState(evt.driveFolderUrl || '');
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const checkedCount = photos.filter(u => checked.has(u)).length;
  const toggleChecked = (url: string) =>
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const form = new FormData();
    form.set('eventId', evt.id);
    try {
      let i = 0;
      for (const f of Array.from(files)) {
        setProgress(`Konversi WebP ${++i}/${files.length}…`);
        const blob = await resizeImage(f, 1600);
        const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
        form.append('files', new File([blob], f.name.replace(/\.[^.]+$/, '') + ext, { type: blob.type || 'image/webp' }));
      }
      setProgress('Mengunggah…');
      const res = await fetch('/api/admin/photos', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Upload gagal');
      handleUpdateEvent({ ...evt, galleryUrls: [...photos, ...data.urls] });
      showToast('success', `${data.urls.length} foto ditambahkan.`, 'Foto');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Upload gagal', 'Foto');
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const syncDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = driveUrl.trim();
    if (!clean) {
      handleUpdateEvent({ ...evt, driveFolderUrl: undefined });
      showToast('info', 'Link Google Drive dihapus.', 'Google Drive');
      return;
    }
    setSyncingDrive(true);
    try {
      const res = await fetch('/api/admin/drive-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driveUrl: clean }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        warning?: string;
        urls?: string[];
      } | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Gagal menyambungkan Google Drive');
      }
      const nextUrls = Array.from(new Set([...photos, ...(data.urls || [])]));
      handleUpdateEvent({
        ...evt,
        driveFolderUrl: clean,
        galleryUrls: nextUrls,
      });
      if (data.warning) {
        showToast('warning', data.warning, 'Google Drive');
      } else {
        const added = nextUrls.length - photos.length;
        showToast(
          'success',
          added > 0
            ? `${added} foto dari Google Drive berhasil di-embed ke galeri.`
            : `${(data.urls || []).length} foto Drive sudah tersinkron.`,
          'Google Drive'
        );
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Sync Drive gagal', 'Google Drive');
    } finally {
      setSyncingDrive(false);
    }
  };

  const removeMany = (urls: string[], title: string) => {
    if (!urls.length) return;
    const drop = new Set(urls);
    requestConfirm({
      title,
      message:
        urls.length === 1
          ? 'Foto dihapus dari galeri event.'
          : `${urls.length} foto dihapus dari galeri event. Foto upload lokal ikut terhapus permanen.`,
      confirmLabel: 'Hapus',
      isDestructive: true,
      onConfirm: () => {
        setSelectedIndex(null);
        setChecked(new Set());
        handleUpdateEvent({ ...evt, galleryUrls: photos.filter(u => !drop.has(u)) });
        for (const url of drop) {
          if (url.startsWith('/api/photos/')) void fetch(`/api/admin/photos?url=${encodeURIComponent(url)}`, { method: 'DELETE' });
        }
      },
    });
  };
  const remove = (url: string) => removeMany([url], 'Hapus foto?');

  const activePhoto = selectedIndex !== null ? photos[selectedIndex] : null;

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <SectionHeader
          title="Embed otomatis dari Link Google Drive"
          subtitle='Masukkan link folder atau file Google Drive (akses "Siapa saja yang memiliki link"). Semua foto langsung masuk ke galeri event tanpa upload satu per satu.'
        />
        <form onSubmit={syncDrive} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={driveUrl}
              onChange={e => setDriveUrl(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <Button variant="primary" type="submit" disabled={syncingDrive}>
            <RefreshCw className={`w-4 h-4 ${syncingDrive ? 'animate-spin' : ''}`} />
            {syncingDrive ? 'Menyinkronkan…' : 'Embed Link Drive'}
          </Button>
        </form>
        {evt.driveFolderUrl && (
          <div className="text-xs text-zinc-500 flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="truncate">Terhubung ke: {evt.driveFolderUrl}</span>
            <a
              href={evt.driveFolderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--pobo-accent)] font-semibold underline shrink-0 inline-flex items-center gap-1"
            >
              Buka Folder Drive <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeader
          title={`Foto event (${photos.length})`}
          subtitle="Klik foto mana saja untuk melihat detail, sumber file, dan unduhan. Dokumentasi tampil di tab Foto member setelah check-in."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                id="photo-upload"
                onChange={e => void upload(e.target.files)}
              />
              <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={Boolean(progress)}>
                <ImagePlus className="w-4 h-4" /> {progress || 'Upload manual'}
              </Button>
              {photos.length > 0 && (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => setChecked(checkedCount === photos.length ? new Set() : new Set(photos))}
                  >
                    {checkedCount === photos.length ? 'Batal pilih' : 'Pilih semua'}
                  </Button>
                  <Button
                    variant="danger"
                    disabled={checkedCount === 0}
                    onClick={() => removeMany(photos.filter(u => checked.has(u)), `Hapus ${checkedCount} foto terpilih?`)}
                  >
                    <Trash2 className="w-4 h-4" /> Hapus terpilih ({checkedCount})
                  </Button>
                  <Button variant="danger" onClick={() => removeMany(photos, `Hapus semua ${photos.length} foto?`)}>
                    <Trash2 className="w-4 h-4" /> Hapus semua
                  </Button>
                </>
              )}
            </div>
          }
        />
        {photos.length === 0 ? (
          <EmptyState>Belum ada foto. Tempel link Google Drive di atas atau upload manual sekaligus.</EmptyState>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {photos.map((url, idx) => (
              <li
                key={`${url}-${idx}`}
                className={`relative group aspect-square rounded-lg overflow-hidden bg-zinc-100 border ${checked.has(url) ? 'border-[color:var(--pobo-accent)] ring-2 ring-[color:var(--pobo-accent)]' : 'border-zinc-200'}`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  aria-label={`Lihat detail foto #${idx + 1}`}
                  className="w-full h-full block cursor-zoom-in"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`${evt.title} foto ${idx + 1}`} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition" />
                </button>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked.has(url)}
                  aria-label={`Pilih foto #${idx + 1}`}
                  onClick={() => toggleChecked(url)}
                  className={`absolute top-1.5 left-1.5 w-8 h-8 rounded-md border-2 flex items-center justify-center cursor-pointer transition ${checked.has(url) ? 'bg-[var(--pobo-accent)] border-[color:var(--pobo-accent)] text-white' : 'bg-white/90 border-zinc-300 text-transparent'}`}
                >
                  <Check className="w-4 h-4" strokeWidth={3} />
                </button>
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/70 text-white">
                  #{idx + 1} · {url.startsWith('/api/drive-image') ? 'Drive' : 'Upload'}
                </span>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    remove(url);
                  }}
                  aria-label="Hapus foto"
                  className="absolute top-1.5 right-1.5 w-8 h-8 rounded-md bg-white/90 text-red-600 flex items-center justify-center opacity-100 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {activePhoto && selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedIndex(null)}
          className="fixed inset-0 z-[95] bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-4"
        >
          <button
            type="button"
            onClick={() => setSelectedIndex(null)}
            aria-label="Tutup detail foto"
            className="absolute top-4 right-4 w-10 h-10 bg-[#16171b] border border-[#30333d] hover:border-white text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setSelectedIndex((selectedIndex - 1 + photos.length) % photos.length);
                }}
                aria-label="Foto sebelumnya"
                className="absolute left-3 sm:left-5 bg-[#16171b] border border-[#30333d] hover:border-white text-white p-2.5 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setSelectedIndex((selectedIndex + 1) % photos.length);
                }}
                aria-label="Foto berikutnya"
                className="absolute right-3 sm:right-5 bg-[#16171b] border border-[#30333d] hover:border-white text-white p-2.5 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePhoto}
            alt={`${evt.title} #${selectedIndex + 1}`}
            onClick={e => e.stopPropagation()}
            className="max-h-[72vh] max-w-[90vw] object-contain border border-[#30333d] bg-[#0d0d0f]"
          />

          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#16171b] border border-[#30333d] text-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="font-bold text-sm truncate">{evt.title}</div>
              <div className="text-[#b4b4bc] pobo-mono text-[11px]">
                Foto #{selectedIndex + 1} dari {photos.length} · Sumber: {getPhotoSourceLabel(activePhoto)}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={activePhoto}
                target="_blank"
                rel="noopener noreferrer"
                download={`pobo-event-${selectedIndex + 1}.jpg`}
                className="px-3 py-2 bg-white text-[#0d0d0f] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} /> Buka / Unduh
              </a>
              <button
                type="button"
                onClick={() => remove(activePhoto)}
                className="px-3 py-2 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} /> Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

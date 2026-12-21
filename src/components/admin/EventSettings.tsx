'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { COUNTRY_CONFIGS } from '@/lib/i18n';
import { getEventFormat, POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import { formatDisplayEventDate, parseTimeRange, toIsoDateInput } from '@/lib/eventDate';
import { buildGoogleMapsUrl } from '@/lib/maps';
import { getAutoEventBannerUrl } from '@/data/initialData';
import type { EventCategory, EventFormat, MatchdayEvent, Position } from '@/types';
import { resizeImage } from './EventPhotos';
import { VenueMapPicker } from './VenueMapPicker';
import { Button, Card, Field, SectionHeader, inputCls, money } from './ui';

const DEFAULT_QUOTA: Record<Position, number> = { GK: 4, BACK: 12, MIDFIELD: 12, FORWARD: 12 };

function defaultFormatForCategory(cat: EventCategory): EventFormat {
  if (cat === 'workshop' || cat === 'community' || cat === 'coaching') return 'seminar';
  return 'fun_match';
}

export const EventSettings: React.FC<{ isNew?: boolean; onDone: () => void }> = ({ isNew = false, onDone }) => {
  const { state, handleUpdateEvent, handlePostNewEvent, handleDeleteEvent, requestConfirm, showToast } = usePoboApp();
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const base: MatchdayEvent = isNew
    ? {
        id: `evt-${Date.now().toString(36)}`, title: '', country: 'id', currency: 'IDR', category: 'football',
        eventFormat: 'fun_match', date: '', time: '', venue: '', price: 50000, description: '', imageUrl: '',
        maxOutfield: 36, maxGk: 4, maxTeams: 4, maxPlayersPerTeam: 9, maxGkPerTeam: 1, status: 'open',
        roleQuota: DEFAULT_QUOTA,
      }
    : state.currentEvent;

  const initialTimes = parseTimeRange(base.time);
  const [f, setF] = useState({
    title: base.title,
    category: (base.category || 'football') as EventCategory,
    eventFormat: getEventFormat(base),
    dateIso: toIsoDateInput(base.date) || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    timeStart: initialTimes.start,
    timeEnd: initialTimes.end,
    venue: base.venue,
    venueAddress: base.venueAddress || '',
    venueLat: base.venueLat,
    venueLng: base.venueLng,
    venueMapUrl: base.venueMapUrl || '',
    price: String(base.price),
    status: base.status,
    description: base.description,
    imageUrl: base.imageUrl,
    maxParticipants: String(base.maxParticipants || (base.maxOutfield || 0) + (base.maxGk || 0)),
    maxTeams: String(base.maxTeams ?? 4),
  });
  const [quota, setQuota] = useState<Record<Position, string>>(() => {
    const q = base.roleQuota || { ...DEFAULT_QUOTA, GK: base.maxGk ?? 4 };
    return Object.fromEntries(POSITIONS.map(p => [p, String(q[p] ?? 0)])) as Record<Position, string>;
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF(prev => ({ ...prev, [k]: e.target.value }));

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const cat = e.target.value as EventCategory;
    setF(prev => ({
      ...prev,
      category: cat,
      eventFormat: isNew ? defaultFormatForCategory(cat) : prev.eventFormat,
    }));
  };

  const handleUploadBanner = async (file: File | undefined) => {
    if (!file) return;
    setUploadingBanner(true);
    try {
      const blob = await resizeImage(file, 1600);
      const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
      const form = new FormData();
      form.append('file', new File([blob], `banner${ext}`, { type: blob.type || 'image/webp' }));
      form.append('eventId', base.id);
      if (f.imageUrl) form.append('previousUrl', f.imageUrl);

      const res = await fetch('/api/admin/banner', { method: 'POST', body: form });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
      if (!res.ok || !data?.ok || !data.url) {
        throw new Error(data?.error || 'Gagal mengunggah gambar banner.');
      }
      setF(prev => ({ ...prev, imageUrl: data.url! }));
      showToast('success', 'Gambar banner berhasil diunggah & dikonversi otomatis ke WebP.', 'Banner WebP');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengunggah banner.', 'Upload Banner');
    } finally {
      setUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
    }
  };

  const format: EventFormat = f.eventFormat === 'seminar' ? 'seminar' : 'fun_match';
  const teamsNum = Math.min(8, Math.max(2, Number(f.maxTeams) || 4));
  const quotaTotal = POSITIONS.reduce((s, p) => s + (Number(quota[p]) || 0), 0);

  const formattedDate = formatDisplayEventDate(f.dateIso, 'id');
  const formattedTime = `${f.timeStart || '19:00'} - ${f.timeEnd || '21:00'} ${COUNTRY_CONFIGS.id.timezone}`;
  const previewBanner =
    f.imageUrl.trim() || getAutoEventBannerUrl({ category: f.category, title: f.title, time: formattedTime, venue: f.venue });

  /** asDraft saves without publishing: hidden from the public site and needs only a title. */
  const save = (e: React.FormEvent | React.MouseEvent, asDraft = false) => {
    e.preventDefault();
    if (asDraft ? !f.title.trim() : !f.title.trim() || !f.dateIso.trim() || !f.venue.trim()) {
      showToast('warning', asDraft ? 'Isi judul event dulu.' : 'Judul, tanggal, dan lokasi wajib diisi.', 'Data belum lengkap');
      return;
    }
    // Publishing straight from a draft opens registration.
    const status = (asDraft ? 'draft' : f.status === 'draft' ? 'open' : f.status) as MatchdayEvent['status'];
    const roleQuota = Object.fromEntries(POSITIONS.map(p => [p, Math.max(0, Number(quota[p]) || 0)])) as Record<Position, number>;
    const totalSeminar = Math.max(1, Number(f.maxParticipants) || 0);

    const quotaFields =
      format === 'seminar'
        ? {
            roleQuota: undefined,
            maxOutfield: totalSeminar,
            maxGk: 0,
            maxParticipants: totalSeminar,
          }
        : {
            roleQuota,
            maxTeams: teamsNum,
            maxPlayersPerTeam: Math.max(1, Math.ceil((roleQuota.BACK + roleQuota.MIDFIELD + roleQuota.FORWARD) / teamsNum)),
            maxGkPerTeam: roleQuota.GK >= teamsNum ? 1 : 0,
            maxGk: roleQuota.GK,
            maxOutfield: roleQuota.BACK + roleQuota.MIDFIELD + roleQuota.FORWARD,
            maxParticipants: undefined,
          };

    const next: MatchdayEvent = {
      ...base,
      title: f.title.trim(),
      country: 'id',
      currency: 'IDR',
      category: f.category,
      eventFormat: format,
      date: formattedDate,
      time: formattedTime,
      venue: f.venue.trim(),
      venueAddress: f.venueAddress.trim() || undefined,
      venueLat: f.venueLat,
      venueLng: f.venueLng,
      venueMapUrl:
        f.venueMapUrl.trim() ||
        buildGoogleMapsUrl({
          venue: f.venue.trim(),
          venueAddress: f.venueAddress.trim(),
          venueLat: f.venueLat,
          venueLng: f.venueLng,
        }) ||
        undefined,
      price: Math.max(0, Number(f.price) || 0),
      status,
      description: f.description,
      imageUrl: f.imageUrl.trim() || getAutoEventBannerUrl({ category: f.category, title: f.title, time: formattedTime, venue: f.venue }),
      ...quotaFields,
    };
    if (isNew) handlePostNewEvent(next);
    else handleUpdateEvent(next);
    showToast('success', asDraft ? 'Disimpan sebagai draft (tidak tampil ke publik).' : isNew ? 'Event dibuat & dipublikasikan.' : 'Perubahan disimpan.', 'Event');
    onDone();
  };

  const executeDelete = async (force: boolean) => {
    setDeleting(true);
    try {
      const res = await handleDeleteEvent(base.id, force);
      if (res.ok) {
        onDone();
        return;
      }
      if (res.hasActiveRegistrations && !force) {
        requestConfirm({
          title: 'Event masih punya pendaftar aktif',
          message: `"${base.title}" masih memiliki ${res.activeCount || 1} pendaftar aktif. Hapus permanen event beserta seluruh data pendaftaran dan pembayarannya?`,
          confirmLabel: 'Hapus Permanen Semua',
          isDestructive: true,
          onConfirm: () => {
            void executeDelete(true);
          },
        });
      }
    } finally {
      setDeleting(false);
    }
  };

  const remove = () =>
    requestConfirm({
      title: 'Hapus event?',
      message: `"${base.title}" akan dihapus permanen dari database.`,
      confirmLabel: 'Hapus',
      isDestructive: true,
      onConfirm: () => {
        void executeDelete(false);
      },
    });

  return (
    <form onSubmit={save} className="space-y-5">
      <Card className="p-5 space-y-4">
        <SectionHeader title={isNew ? 'Buat event baru' : 'Pengaturan event'} />
        <Field label="Judul event">
          <input value={f.title} onChange={set('title')} className={inputCls} placeholder="Sunday Matchday #13" required />
        </Field>
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Kategori">
            <select value={f.category} onChange={handleCategoryChange} className={inputCls}>
              <option value="football">Football matchday</option>
              <option value="tournament">Turnamen (Acak Tim)</option>
              <option value="coaching">Coaching clinic</option>
              <option value="workshop">Workshop / Seminar</option>
              <option value="community">Komunitas</option>
            </select>
          </Field>
          <Field label="Format pendaftaran">
            <select
              value={format}
              onChange={e => setF(prev => ({ ...prev, eventFormat: e.target.value as EventFormat }))}
              className={inputCls}
            >
              <option value="fun_match">Matchday / Turnamen (Acak Tim)</option>
              <option value="seminar">Seminar / Workshop / Coaching (QR Absensi)</option>
            </select>
          </Field>
          <Field label="Status">
            <select value={f.status} onChange={set('status')} className={inputCls}>
              <option value="draft">Draft (tidak tampil ke publik)</option>
              <option value="open">Open (pendaftaran dibuka)</option>
              <option value="closed">Ditutup</option>
              <option value="live">Live</option>
              <option value="completed">Selesai</option>
            </select>
          </Field>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Tanggal Event" hint={`Tampil: ${formattedDate}`}>
            <input type="date" value={f.dateIso} onChange={set('dateIso')} className={inputCls} required />
          </Field>
          <Field label="Jam Mulai">
            <input type="time" value={f.timeStart} onChange={set('timeStart')} className={inputCls} required />
          </Field>
          <Field label="Jam Selesai">
            <input type="time" value={f.timeEnd} onChange={set('timeEnd')} className={inputCls} required />
          </Field>
          <Field
            label="Harga per peserta (IDR)"
            hint={`Tampil: ${money(Math.max(0, Number(f.price) || 0), 'IDR')} / peserta`}
          >
            <input type="number" min={0} value={f.price} onChange={set('price')} className={inputCls} />
          </Field>
        </div>
        <VenueMapPicker
          value={{
            venue: f.venue,
            venueAddress: f.venueAddress,
            venueLat: f.venueLat,
            venueLng: f.venueLng,
            venueMapUrl: f.venueMapUrl,
          }}
          onChange={loc =>
            setF(prev => ({
              ...prev,
              venue: loc.venue,
              venueAddress: loc.venueAddress,
              venueLat: loc.venueLat,
              venueLng: loc.venueLng,
              venueMapUrl: loc.venueMapUrl,
            }))
          }
        />
        <Field label="Deskripsi"><textarea value={f.description} onChange={set('description')} rows={3} className={`${inputCls} py-2`} /></Field>

        {/* Banner Upload with automatic WebP conversion */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-sm font-medium text-zinc-700 block">Gambar Banner Event</span>
              <span className="text-xs text-zinc-500">Upload JPG/PNG/WebP (maks 10 MB) — otomatis dikonversi ke format WebP ringan.</span>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">Auto WebP</span>
          </div>

          <div className="rounded-xl border border-zinc-200 overflow-hidden bg-zinc-100">
            <div className="relative aspect-[16/7] sm:aspect-[16/6] w-full bg-zinc-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewBanner} alt="Preview banner event" className="w-full h-full object-cover" />
              <span className="absolute bottom-2 left-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/75 text-white">
                {f.imageUrl.trim() ? 'Banner Custom (WebP)' : 'Banner Otomatis'}
              </span>
            </div>
            <div className="p-3 bg-white flex flex-wrap items-center gap-2">
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                id="event-banner-upload"
                onChange={e => void handleUploadBanner(e.target.files?.[0])}
              />
              <Button
                variant="secondary"
                disabled={uploadingBanner}
                onClick={() => bannerInputRef.current?.click()}
              >
                <ImagePlus className="w-4 h-4" />
                {uploadingBanner ? 'Mengonversi ke WebP…' : f.imageUrl.trim() ? 'Ganti Gambar Banner' : 'Upload Gambar Banner'}
              </Button>
              {f.imageUrl.trim() && (
                <Button
                  variant="ghost"
                  onClick={() => setF(prev => ({ ...prev, imageUrl: '' }))}
                >
                  <RotateCcw className="w-4 h-4" /> Gunakan Banner Otomatis
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <SectionHeader
          title={format === 'fun_match' ? 'Kuota tim & slot per posisi (Acak Tim)' : 'Kuota peserta (Seminar / Workshop)'}
          subtitle={
            format === 'fun_match'
              ? `Total ${quotaTotal} slot untuk ${teamsNum} tim (berlaku untuk Fun Match maupun Turnamen). Jika kuota posisi atau seluruh slot penuh, peserta tidak dapat bergabung — dan jika slot ditambah, event otomatis muncul kembali di member.`
              : 'Peserta mendaftar tanpa posisi dan tanpa acak tim. Check-in di venue tetap memakai QR Code. Jika kuota penuh, pendaftaran otomatis tertutup hingga slot ditambah.'
          }
        />

        {format === 'fun_match' ? (
          <div className="space-y-4">
            <Field label="Jumlah tim (acak tim)" hint={`Biasanya GK = jumlah tim (${teamsNum} GK jika ${teamsNum} tim).`}>
              <input
                type="number"
                min={2}
                max={8}
                value={f.maxTeams}
                onChange={e => {
                  const val = e.target.value;
                  setF(prev => ({ ...prev, maxTeams: val }));
                  const n = Math.min(8, Math.max(2, Number(val) || 4));
                  setQuota(q => ({ ...q, GK: String(n) }));
                }}
                className={`${inputCls} max-w-xs`}
              />
            </Field>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {POSITIONS.map(p => (
                <Field key={p} label={POSITION_LABEL[p]}>
                  <input type="number" min={0} value={quota[p]} onChange={e => setQuota(q => ({ ...q, [p]: e.target.value }))} className={inputCls} />
                </Field>
              ))}
            </div>
          </div>
        ) : (
          <Field label="Maksimal peserta">
            <input type="number" min={1} value={f.maxParticipants} onChange={set('maxParticipants')} className={`${inputCls} max-w-xs`} />
          </Field>
        )}
      </Card>

      <div className="flex flex-wrap justify-between gap-2">
        {!isNew ? (
          <Button variant="danger" disabled={deleting} onClick={remove}>
            <Trash2 className="w-4 h-4" /> {deleting ? 'Menghapus…' : 'Hapus event'}
          </Button>
        ) : <span />}
        <div className="flex gap-2">
          <Button onClick={onDone}>Batal</Button>
          <Button onClick={(e: React.MouseEvent) => save(e, true)}>Simpan sebagai draft</Button>
          <Button variant="primary" type="submit">
            {isNew || f.status === 'draft' ? 'Publikasikan' : 'Simpan perubahan'}
          </Button>
        </div>
      </div>
    </form>
  );
};

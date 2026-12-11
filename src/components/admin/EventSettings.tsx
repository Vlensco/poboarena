'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { COUNTRY_CONFIGS, SUPPORTED_COUNTRIES } from '@/lib/i18n';
import { getEventFormat, POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import { formatDisplayEventDate, parseTimeRange, toIsoDateInput } from '@/lib/eventDate';
import { getAutoEventBannerUrl } from '@/data/initialData';
import type { CountryCode, EventCategory, EventFormat, MatchdayEvent, Position } from '@/types';
import { Button, Card, Field, SectionHeader, inputCls, money } from './ui';

const DEFAULT_QUOTA: Record<Position, number> = { GK: 4, BACK: 12, MIDFIELD: 12, FORWARD: 12 };

function defaultFormatForCategory(cat: EventCategory): EventFormat {
  if (cat === 'tournament') return 'team_tournament';
  if (cat === 'workshop' || cat === 'community' || cat === 'coaching') return 'seminar';
  return 'fun_match';
}

export const EventSettings: React.FC<{ isNew?: boolean; onDone: () => void }> = ({ isNew = false, onDone }) => {
  const { state, handleUpdateEvent, handlePostNewEvent, handleDeleteEvent, requestConfirm, showToast } = usePoboApp();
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
    country: (base.country || 'id') as CountryCode,
    category: (base.category || 'football') as EventCategory,
    eventFormat: getEventFormat(base),
    dateIso: toIsoDateInput(base.date) || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    timeStart: initialTimes.start,
    timeEnd: initialTimes.end,
    venue: base.venue,
    price: String(base.price),
    status: base.status,
    description: base.description,
    imageUrl: base.imageUrl,
    maxParticipants: String(base.maxParticipants || (base.maxOutfield || 0) + (base.maxGk || 0)),
    maxTeams: String(base.maxTeams ?? 4),
    maxPlayersPerTeam: String(base.maxPlayersPerTeam ?? 7),
    maxGkPerTeam: String(base.maxGkPerTeam ?? 1),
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

  const format = f.eventFormat;
  const teamsNum = Math.min(8, Math.max(2, Number(f.maxTeams) || 4));
  const outfieldPerTeamNum = Math.max(1, Number(f.maxPlayersPerTeam) || 7);
  const gkPerTeamNum = Math.max(0, Number(f.maxGkPerTeam) || 0);
  const quotaTotal = POSITIONS.reduce((s, p) => s + (Number(quota[p]) || 0), 0);

  const formattedDate = formatDisplayEventDate(f.dateIso, f.country);
  const formattedTime = `${f.timeStart || '19:00'} - ${f.timeEnd || '21:00'} ${COUNTRY_CONFIGS[f.country].timezone}`;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim() || !f.dateIso.trim() || !f.venue.trim()) {
      showToast('warning', 'Judul, tanggal, dan lokasi wajib diisi.', 'Data belum lengkap');
      return;
    }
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
        : format === 'team_tournament'
          ? {
              roleQuota: undefined,
              maxTeams: teamsNum,
              maxPlayersPerTeam: outfieldPerTeamNum,
              maxGkPerTeam: gkPerTeamNum,
              maxOutfield: teamsNum * outfieldPerTeamNum,
              maxGk: teamsNum * gkPerTeamNum,
              maxParticipants: undefined,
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
      country: f.country,
      currency: COUNTRY_CONFIGS[f.country].currency as MatchdayEvent['currency'],
      category: f.category,
      eventFormat: format,
      date: formattedDate,
      time: formattedTime,
      venue: f.venue.trim(),
      price: Math.max(0, Number(f.price) || 0),
      status: f.status as MatchdayEvent['status'],
      description: f.description,
      imageUrl: f.imageUrl.trim() || getAutoEventBannerUrl({ category: f.category, title: f.title, time: formattedTime, venue: f.venue }),
      ...quotaFields,
    };
    if (isNew) handlePostNewEvent(next);
    else handleUpdateEvent(next);
    showToast('success', isNew ? 'Event dibuat.' : 'Perubahan disimpan.', 'Event');
    onDone();
  };

  const remove = () =>
    requestConfirm({
      title: 'Hapus event?',
      message: `"${base.title}" dihapus permanen. Event yang sudah punya pendaftar tidak bisa dihapus — ubah status ke Selesai/Ditutup.`,
      confirmLabel: 'Hapus',
      isDestructive: true,
      onConfirm: () => handleDeleteEvent(base.id),
    });

  return (
    <form onSubmit={save} className="space-y-5">
      <Card className="p-5 space-y-4">
        <SectionHeader title={isNew ? 'Buat event baru' : 'Pengaturan event'} />
        <Field label="Judul event">
          <input value={f.title} onChange={set('title')} className={inputCls} placeholder="Sunday Matchday #13" required />
        </Field>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Kategori">
            <select value={f.category} onChange={handleCategoryChange} className={inputCls}>
              <option value="football">Football matchday</option>
              <option value="tournament">Turnamen</option>
              <option value="coaching">Coaching clinic</option>
              <option value="workshop">Workshop / Seminar</option>
              <option value="community">Komunitas</option>
            </select>
          </Field>
          <Field label="Format pendaftaran">
            <select
              value={f.eventFormat}
              onChange={e => setF(prev => ({ ...prev, eventFormat: e.target.value as EventFormat }))}
              className={inputCls}
            >
              <option value="fun_match">Fun Match (Acak Tim)</option>
              <option value="seminar">Seminar / Coaching (QR Absensi)</option>
              <option value="team_tournament">Turnamen (Daftar Per Tim + Invite)</option>
            </select>
          </Field>
          <Field label="Negara">
            <select value={f.country} onChange={set('country')} className={inputCls}>
              {SUPPORTED_COUNTRIES.map(c => <option key={c} value={c}>{COUNTRY_CONFIGS[c].name.id} ({COUNTRY_CONFIGS[c].currency})</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={f.status} onChange={set('status')} className={inputCls}>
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
            label={
              format === 'team_tournament'
                ? `Harga per tim (${COUNTRY_CONFIGS[f.country].currency})`
                : `Harga per peserta (${COUNTRY_CONFIGS[f.country].currency})`
            }
            hint={`Tampil: ${money(Math.max(0, Number(f.price) || 0), COUNTRY_CONFIGS[f.country].currency)} ${format === 'team_tournament' ? '/ tim' : '/ peserta'}`}
          >
            <input type="number" min={0} value={f.price} onChange={set('price')} className={inputCls} />
          </Field>
        </div>
        <Field label="Lokasi"><input value={f.venue} onChange={set('venue')} className={inputCls} placeholder="POBO Mini Soccer Arena, Batam" required /></Field>
        <Field label="Deskripsi"><textarea value={f.description} onChange={set('description')} rows={3} className={`${inputCls} py-2`} /></Field>
        <Field label="URL gambar banner" hint="Kosongkan untuk banner otomatis.">
          <input value={f.imageUrl} onChange={set('imageUrl')} className={inputCls} placeholder="https://…" />
        </Field>
      </Card>

      <Card className="p-5 space-y-4">
        <SectionHeader
          title={
            format === 'team_tournament'
              ? 'Pengaturan tim & slot turnamen'
              : format === 'fun_match'
                ? 'Kuota tim & slot per posisi'
                : 'Kuota peserta (Seminar / Workshop)'
          }
          subtitle={
            format === 'team_tournament'
              ? `Maks ${teamsNum} tim (${teamsNum * (outfieldPerTeamNum + gkPerTeamNum)} total pemain). Captain membayar biaya tim dan mengundang anggota dengan link invite.`
              : format === 'fun_match'
                ? `Total ${quotaTotal} slot untuk ${teamsNum} tim. Posisi yang penuh otomatis masuk waiting list.`
                : 'Peserta mendaftar tanpa posisi dan tanpa acak tim. Check-in di venue tetap memakai QR Code.'
          }
        />

        {format === 'team_tournament' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Jumlah tim (2–8)">
              <input type="number" min={2} max={8} value={f.maxTeams} onChange={set('maxTeams')} className={inputCls} />
            </Field>
            <Field label="Outfield / tim">
              <input type="number" min={1} max={20} value={f.maxPlayersPerTeam} onChange={set('maxPlayersPerTeam')} className={inputCls} />
            </Field>
            <Field label="GK / tim">
              <input type="number" min={0} max={3} value={f.maxGkPerTeam} onChange={set('maxGkPerTeam')} className={inputCls} />
            </Field>
          </div>
        ) : format === 'fun_match' ? (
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
          <Button variant="danger" onClick={remove}><Trash2 className="w-4 h-4" /> Hapus event</Button>
        ) : <span />}
        <div className="flex gap-2">
          <Button onClick={onDone}>Batal</Button>
          <Button variant="primary" type="submit">{isNew ? 'Buat event' : 'Simpan perubahan'}</Button>
        </div>
      </div>
    </form>
  );
};

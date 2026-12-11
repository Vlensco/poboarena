'use client';

import React, { useEffect, useState } from 'react';
import { usePoboApp } from '@/context/PoboContext';
import type { PointsConfig } from '@/types';
import { Button, Card, Field, SectionHeader, inputCls } from './ui';

const LABELS: { key: keyof PointsConfig; label: string; hint: string }[] = [
  { key: 'attend', label: 'Hadir', hint: 'Tiket di-scan saat check-in' },
  { key: 'win', label: 'Menang', hint: 'Per pertandingan, untuk semua pemain tim' },
  { key: 'draw', label: 'Seri', hint: 'Per pertandingan' },
  { key: 'goal', label: 'Gol', hint: 'Per gol' },
  { key: 'assist', label: 'Assist', hint: 'Per assist' },
  { key: 'cleanSheet', label: 'Clean sheet (GK)', hint: 'GK yang timnya tidak kebobolan' },
  { key: 'mvp', label: 'MVP', hint: 'Satu pemain per event' },
];

export const PointsSettings: React.FC = () => {
  const { showToast } = usePoboApp();
  const [cfg, setCfg] = useState<Record<keyof PointsConfig, string> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => d.ok && setCfg(Object.fromEntries(Object.entries(d.points).map(([k, v]) => [k, String(v)])) as Record<keyof PointsConfig, string>));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    const points = Object.fromEntries(Object.entries(cfg).map(([k, v]) => [k, Number(v) || 0]));
    const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ points }) });
    setSaving(false);
    if (res.ok) showToast('success', 'Aturan poin disimpan. Leaderboard dihitung ulang.', 'Poin');
    else showToast('error', 'Gagal menyimpan aturan poin.', 'Poin');
  };

  return (
    <form onSubmit={save} className="max-w-3xl">
      <SectionHeader title="Pengaturan poin pemain" subtitle="Berlaku untuk semua event, termasuk yang sudah lewat (poin dihitung ulang)." />
      <Card className="p-5">
        {!cfg ? (
          <p className="text-sm text-zinc-500">Memuat…</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {LABELS.map(({ key, label, hint }) => (
              <Field key={key} label={label} hint={hint}>
                <input type="number" value={cfg[key]} onChange={e => setCfg({ ...cfg, [key]: e.target.value })} className={inputCls} />
              </Field>
            ))}
          </div>
        )}
      </Card>
      <div className="flex justify-end mt-4">
        <Button variant="primary" type="submit" disabled={!cfg || saving}>{saving ? 'Menyimpan…' : 'Simpan aturan poin'}</Button>
      </div>
    </form>
  );
};

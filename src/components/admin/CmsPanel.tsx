'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Monitor, MonitorPlay, Plus, RotateCcw, Smartphone, Trash2, X } from 'lucide-react';
import { CMS_MSG } from '@/components/CmsProvider';
import { usePoboApp } from '@/context/PoboContext';
import { TRANSLATIONS } from '@/lib/i18n';
import {
  COMMUNITY_MENU_URL,
  DEFAULT_CMS,
  newBlock,
  type CmsBlock,
  type CmsBlockType,
  type CmsConfig,
  type CmsLink,
  type CmsPolicy,
} from '@/lib/cms';
import { Button, Card, Field, SectionHeader, inputCls } from './ui';

type Tab = 'home' | 'text' | 'links' | 'theme' | 'pages';
type PolicyKey = 'terms' | 'refund';
const TABS: { key: Tab; label: string }[] = [
  { key: 'home', label: 'Halaman depan' },
  { key: 'text', label: 'Teks situs' },
  { key: 'links', label: 'Menu & link' },
  { key: 'theme', label: 'Tampilan & SEO' },
  { key: 'pages', label: 'S&K / Refund' },
];

const BLOCK_LABEL: Record<CmsBlockType, string> = {
  events: 'Carousel event (otomatis dari daftar event)',
  text: 'Blok teks',
  image: 'Gambar / banner',
  cta: 'Banner ajakan (CTA)',
};

const textareaCls = `${inputCls} py-2 min-h-[80px]`;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

// ---------- small list helpers ----------
function move<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

const RowTools: React.FC<{ onUp: () => void; onDown: () => void; onDelete?: () => void; first: boolean; last: boolean }> = ({
  onUp,
  onDown,
  onDelete,
  first,
  last,
}) => (
  <div className="flex items-center gap-1 shrink-0">
    <Button variant="ghost" onClick={onUp} disabled={first} aria-label="Naikkan" className="!min-h-[34px] !px-2">
      <ArrowUp className="w-4 h-4" />
    </Button>
    <Button variant="ghost" onClick={onDown} disabled={last} aria-label="Turunkan" className="!min-h-[34px] !px-2">
      <ArrowDown className="w-4 h-4" />
    </Button>
    {onDelete && (
      <Button variant="ghost" onClick={onDelete} aria-label="Hapus" className="!min-h-[34px] !px-2 text-red-600">
        <Trash2 className="w-4 h-4" />
      </Button>
    )}
  </div>
);

/** Uploads an image through the existing admin banner endpoint (auto-converted to WebP). */
const ImageInput: React.FC<{ value: string; onChange: (url: string) => void; dark?: boolean; label: string; resetTo?: string }> = ({
  value,
  onChange,
  dark,
  label,
  resetTo,
}) => {
  const { showToast } = usePoboApp();
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    const form = new FormData();
    form.append('file', file);
    form.append('eventId', 'cms');
    const res = await fetch('/api/admin/banner', { method: 'POST', body: form }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (data?.ok) onChange(data.url);
    else showToast('error', data?.error || 'Gagal mengunggah gambar.', 'CMS');
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-zinc-700">{label}</span>
      {value && (
        <div className={`rounded-lg border border-zinc-200 p-3 flex items-center justify-center ${dark ? 'bg-zinc-950' : 'bg-zinc-50'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="max-h-28 max-w-full object-contain" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg text-sm font-semibold ring-1 ring-inset ring-zinc-300 bg-white hover:bg-zinc-50 cursor-pointer">
          <ImagePlus className="w-4 h-4" />
          {busy ? 'Mengunggah…' : value ? 'Ganti gambar' : 'Unggah gambar'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = '';
            }}
          />
        </label>
        {resetTo !== undefined && value !== resetTo && (
          <Button variant="ghost" onClick={() => onChange(resetTo)}>
            <RotateCcw className="w-4 h-4" /> {resetTo ? 'Kembalikan bawaan' : 'Hapus gambar'}
          </Button>
        )}
      </div>
    </div>
  );
};

const LinkListEditor: React.FC<{
  items: CmsLink[];
  onChange: (items: CmsLink[]) => void;
  urlHint?: string;
  max: number;
  extra?: (item: CmsLink, i: number) => React.ReactNode;
  addLabel: string;
}> = ({ items, onChange, urlHint, max, extra, addLabel }) => {
  const set = (i: number, patch: Partial<CmsLink>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-zinc-200 p-3 space-y-3">
          <div className="flex items-start gap-2">
            <div className="grid sm:grid-cols-3 gap-3 flex-1">
              {extra?.(it, i)}
              <Field label="Label">
                <input className={inputCls} value={it.label} maxLength={80} onChange={e => set(i, { label: e.target.value })} />
              </Field>
              <Field label="Label (English, opsional)">
                <input className={inputCls} value={it.labelEn} maxLength={80} onChange={e => set(i, { labelEn: e.target.value })} />
              </Field>
              <Field label="Link (URL)" hint={urlHint}>
                <input className={inputCls} value={it.url} maxLength={500} onChange={e => set(i, { url: e.target.value })} placeholder="https://…" />
              </Field>
            </div>
            <RowTools
              first={i === 0}
              last={i === items.length - 1}
              onUp={() => onChange(move(items, i, -1))}
              onDown={() => onChange(move(items, i, 1))}
              onDelete={() => onChange(items.filter((_, j) => j !== i))}
            />
          </div>
        </div>
      ))}
      {items.length < max && (
        <Button onClick={() => onChange([...items, { label: '', labelEn: '', url: '' }])}>
          <Plus className="w-4 h-4" /> {addLabel}
        </Button>
      )}
    </div>
  );
};

// ---------- tabs ----------
const HomeTab: React.FC<{ cms: CmsConfig; set: (c: CmsConfig) => void; onFocusBlock: (id: string) => void }> = ({ cms, set, onFocusBlock }) => {
  const blocks = cms.home.blocks;
  const setBlocks = (b: CmsBlock[]) => set({ ...cms, home: { blocks: b } });
  const patch = (i: number, p: Partial<CmsBlock>) => setBlocks(blocks.map((b, j) => (j === i ? { ...b, ...p } : b)));
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-500">
        Susun bagian halaman depan dari atas ke bawah. Pakai panah untuk memindah, ikon mata untuk menyembunyikan. Kolom &quot;English&quot; dipakai saat
        pengunjung memilih bahasa EN (kosongkan untuk memakai teks Indonesia).
      </p>
      {blocks.map((b, i) => (
        <div key={b.id} onFocusCapture={() => onFocusBlock(b.id)} onClick={() => onFocusBlock(b.id)}>
        <Card className={`p-4 ${b.visible ? '' : 'opacity-60'}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="text-sm font-semibold text-zinc-900">
              {i + 1}. {BLOCK_LABEL[b.type]}
              {!b.visible && <span className="ml-2 text-xs font-medium text-zinc-500">(disembunyikan)</span>}
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" onClick={() => patch(i, { visible: !b.visible })} aria-label={b.visible ? 'Sembunyikan' : 'Tampilkan'} className="!min-h-[34px] !px-2">
                {b.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </Button>
              <RowTools
                first={i === 0}
                last={i === blocks.length - 1}
                onUp={() => setBlocks(move(blocks, i, -1))}
                onDown={() => setBlocks(move(blocks, i, 1))}
                onDelete={b.type === 'events' ? undefined : () => setBlocks(blocks.filter((_, j) => j !== i))}
              />
            </div>
          </div>
          {b.type === 'events' ? (
            <p className="text-xs text-zinc-500">
              Isi carousel diambil otomatis dari event yang sedang buka. Judul &amp; label carousel bisa diubah di tab Teks situs (cari &quot;carousel&quot;).
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={b.type === 'image' ? 'Keterangan gambar' : 'Judul'}>
                <input className={inputCls} value={b.title} maxLength={200} onChange={e => patch(i, { title: e.target.value })} />
              </Field>
              <Field label={b.type === 'image' ? 'Keterangan (English)' : 'Judul (English)'}>
                <input className={inputCls} value={b.titleEn} maxLength={200} onChange={e => patch(i, { titleEn: e.target.value })} />
              </Field>
              {b.type !== 'image' && (
                <>
                  <Field label="Isi teks">
                    <textarea className={textareaCls} value={b.body} maxLength={3000} onChange={e => patch(i, { body: e.target.value })} />
                  </Field>
                  <Field label="Isi teks (English)">
                    <textarea className={textareaCls} value={b.bodyEn} maxLength={3000} onChange={e => patch(i, { bodyEn: e.target.value })} />
                  </Field>
                  <Field label="Teks tombol (opsional)">
                    <input className={inputCls} value={b.buttonLabel} maxLength={60} onChange={e => patch(i, { buttonLabel: e.target.value })} />
                  </Field>
                  <Field label="Teks tombol (English)">
                    <input className={inputCls} value={b.buttonLabelEn} maxLength={60} onChange={e => patch(i, { buttonLabelEn: e.target.value })} />
                  </Field>
                </>
              )}
              <Field label={b.type === 'image' ? 'Link saat gambar diklik (opsional)' : 'Link tombol'} hint="Contoh: https://wa.me/62812… atau /id/terms">
                <input className={inputCls} value={b.buttonUrl} maxLength={500} onChange={e => patch(i, { buttonUrl: e.target.value })} placeholder="https://…" />
              </Field>
              {b.type !== 'text' && (
                <ImageInput
                  label={b.type === 'cta' ? 'Gambar latar (opsional)' : 'Gambar'}
                  value={b.imageUrl}
                  resetTo=""
                  onChange={url => patch(i, { imageUrl: url })}
                />
              )}
            </div>
          )}
        </Card>
        </div>
      ))}
      {blocks.length < 30 && (
        <div className="flex flex-wrap gap-2">
          {(['text', 'image', 'cta'] as const).map(t => (
            <Button key={t} onClick={() => setBlocks([...blocks, newBlock(t)])}>
              <Plus className="w-4 h-4" /> {BLOCK_LABEL[t]}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
};

const TextTab: React.FC<{ cms: CmsConfig; set: (c: CmsConfig) => void }> = ({ cms, set }) => {
  const [q, setQ] = useState('');
  const [onlyChanged, setOnlyChanged] = useState(false);
  const keys = useMemo(() => Object.keys(TRANSLATIONS.id) as (keyof typeof TRANSLATIONS.id)[], []);
  const query = q.trim().toLowerCase();
  const shown = keys.filter(k => {
    if (onlyChanged && !cms.copy.id[k] && !cms.copy.en[k]) return false;
    if (!query) return true;
    return [k, TRANSLATIONS.id[k], TRANSLATIONS.en[k], cms.copy.id[k] || '', cms.copy.en[k] || ''].some(v => String(v).toLowerCase().includes(query));
  });
  const setText = (lang: 'id' | 'en', key: string, val: string) => {
    const next = { ...cms.copy[lang] };
    if (val) next[key] = val;
    else delete next[key];
    set({ ...cms, copy: { ...cms.copy, [lang]: next } });
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-500">
        Semua tulisan bawaan situs. Cari teks yang ingin diganti (misalnya &quot;Sorotan&quot; atau &quot;Daftar&quot;), lalu isi kolomnya. Kolom kosong = memakai teks
        bawaan (terlihat abu-abu).
      </p>
      <div className="flex flex-wrap gap-3 items-center">
        <input className={`${inputCls} max-w-md`} placeholder="Cari teks…" value={q} onChange={e => setQ(e.target.value)} aria-label="Cari teks" />
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" checked={onlyChanged} onChange={e => setOnlyChanged(e.target.checked)} /> Hanya yang sudah diubah
        </label>
        <span className="text-xs text-zinc-400">{shown.length} teks</span>
      </div>
      <Card className="divide-y divide-zinc-100">
        {shown.map(k => (
          <div key={k} className="p-4 grid md:grid-cols-2 gap-3">
            {(['id', 'en'] as const).map(lang => {
              const def = String(TRANSLATIONS[lang][k]);
              const val = cms.copy[lang][k] || '';
              const long = def.length > 70;
              return (
                <div key={lang} className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-zinc-500 flex items-center gap-2">
                    {lang === 'id' ? 'Indonesia' : 'English'}
                    {val && (
                      <button type="button" className="text-[var(--pobo-accent)] hover:underline cursor-pointer" onClick={() => setText(lang, k, '')}>
                        kembalikan bawaan
                      </button>
                    )}
                  </span>
                  {long ? (
                    <textarea className={textareaCls} value={val} placeholder={def} maxLength={2000} onChange={e => setText(lang, k, e.target.value)} />
                  ) : (
                    <input className={inputCls} value={val} placeholder={def} maxLength={2000} onChange={e => setText(lang, k, e.target.value)} />
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {!shown.length && <p className="p-6 text-sm text-zinc-500 text-center">Tidak ada teks yang cocok.</p>}
      </Card>
    </div>
  );
};

const LinksTab: React.FC<{ cms: CmsConfig; set: (c: CmsConfig) => void }> = ({ cms, set }) => (
  <div className="space-y-6">
    <Card className="p-5 space-y-4">
      <SectionHeader title="Menu header" subtitle={`Tampil di samping menu Event. Isi link "${COMMUNITY_MENU_URL}" untuk membuka pop-up pilihan grup komunitas.`} />
      <LinkListEditor
        items={cms.nav.menu}
        max={8}
        addLabel="Tambah menu"
        urlHint={`https://… , /id/terms, atau ${COMMUNITY_MENU_URL}`}
        onChange={menu => set({ ...cms, nav: { ...cms.nav, menu } })}
      />
    </Card>
    <Card className="p-5 space-y-4">
      <SectionHeader title="Grup komunitas (pop-up Community)" subtitle="Pilihan grup WhatsApp yang muncul saat menu Community diklik." />
      <LinkListEditor
        items={cms.nav.community}
        max={10}
        addLabel="Tambah grup"
        urlHint="Link undangan grup WhatsApp"
        extra={(it, i) => (
          <Field label="Bendera / emoji">
            <input
              className={inputCls}
              value={cms.nav.community[i]?.flag || ''}
              maxLength={16}
              placeholder="🇮🇩"
              onChange={e =>
                set({ ...cms, nav: { ...cms.nav, community: cms.nav.community.map((g, j) => (j === i ? { ...g, flag: e.target.value } : g)) } })
              }
            />
          </Field>
        )}
        onChange={items =>
          set({ ...cms, nav: { ...cms.nav, community: items.map((it, i) => ({ flag: cms.nav.community[i]?.flag || '', ...it })) } })
        }
      />
    </Card>
    <Card className="p-5 space-y-4">
      <SectionHeader title="Kontak" />
      <Field label="Nomor WhatsApp kontak" hint="Dipakai di halaman S&K dan Refund (bagian Hubungi Kami).">
        <input className={`${inputCls} max-w-xs`} value={cms.nav.contactWa} maxLength={20} onChange={e => set({ ...cms, nav: { ...cms.nav, contactWa: e.target.value } })} />
      </Field>
    </Card>
    <Card className="p-5 space-y-4">
      <SectionHeader title="Footer: kolom Bantuan" />
      <LinkListEditor items={cms.footer.help} max={12} addLabel="Tambah link" onChange={help => set({ ...cms, footer: { ...cms.footer, help } })} />
    </Card>
    <Card className="p-5 space-y-4">
      <SectionHeader title="Footer: metode pembayaran & hak cipta" />
      <Field label="Metode pembayaran" hint="Satu per baris.">
        <textarea
          className={textareaCls}
          value={cms.footer.payments.join('\n')}
          onChange={e => set({ ...cms, footer: { ...cms.footer, payments: e.target.value.split('\n') } })}
        />
      </Field>
      <Field label="Teks hak cipta (paling bawah)" hint="Kosongkan untuk menyembunyikan.">
        <input className={inputCls} value={cms.footer.copyright} maxLength={200} onChange={e => set({ ...cms, footer: { ...cms.footer, copyright: e.target.value } })} />
      </Field>
    </Card>
  </div>
);

const ColorField: React.FC<{ label: string; value: string; def: string; onChange: (v: string) => void }> = ({ label, value, def, onChange }) => (
  <Field label={label}>
    <div className="flex items-center gap-2">
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : def} onChange={e => onChange(e.target.value)} className="h-10 w-12 rounded border border-zinc-300 cursor-pointer" aria-label={label} />
      <input className={`${inputCls} max-w-[120px] font-mono`} value={value} maxLength={7} onChange={e => onChange(e.target.value)} />
      {value !== def && (
        <Button variant="ghost" onClick={() => onChange(def)} aria-label="Kembalikan warna bawaan" className="!px-2">
          <RotateCcw className="w-4 h-4" />
        </Button>
      )}
    </div>
  </Field>
);

const ThemeTab: React.FC<{ cms: CmsConfig; set: (c: CmsConfig) => void }> = ({ cms, set }) => {
  const t = cms.theme;
  const d = DEFAULT_CMS.theme;
  const setTheme = (p: Partial<CmsConfig['theme']>) => set({ ...cms, theme: { ...t, ...p } });
  return (
    <div className="space-y-6">
      <Card className="p-5 space-y-4">
        <SectionHeader title="Warna" subtitle="Berlaku untuk seluruh situs dan admin panel." />
        <div className="grid sm:grid-cols-3 gap-4">
          <ColorField label="Warna utama (aksen)" value={t.accent} def={d.accent} onChange={accent => setTheme({ accent })} />
          <ColorField label="Warna tombol" value={t.cta} def={d.cta} onChange={cta => setTheme({ cta })} />
          <ColorField label="Warna tombol saat disentuh" value={t.ctaHover} def={d.ctaHover} onChange={ctaHover => setTheme({ ctaHover })} />
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-zinc-950 p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-white border-b-2 pb-1" style={{ borderColor: t.accent }}>
            Menu aktif
          </span>
          <span className="px-4 h-10 inline-flex items-center text-xs font-bold uppercase tracking-wider text-white" style={{ background: t.cta }}>
            Tombol
          </span>
          <span className="px-4 h-10 inline-flex items-center text-xs font-bold uppercase tracking-wider text-white" style={{ background: t.ctaHover }}>
            Tombol (hover)
          </span>
          <span className="text-sm font-bold" style={{ color: t.accent }}>
            Teks aksen
          </span>
        </div>
      </Card>
      <Card className="p-5 space-y-4">
        <SectionHeader title="Logo" subtitle="PNG transparan disarankan, tinggi minimal 120px." />
        <div className="grid sm:grid-cols-2 gap-6">
          <ImageInput label="Logo untuk latar gelap (header)" dark value={t.logoLight} resetTo={d.logoLight} onChange={logoLight => setTheme({ logoLight })} />
          <ImageInput label="Logo untuk latar terang (footer)" value={t.logoDark} resetTo={d.logoDark} onChange={logoDark => setTheme({ logoDark })} />
        </div>
        <Field label="Link saat logo footer diklik">
          <input className={inputCls} value={t.logoLink} maxLength={500} onChange={e => setTheme({ logoLink: e.target.value })} />
        </Field>
      </Card>
      <Card className="p-5 space-y-4">
        <SectionHeader title="SEO (tampilan di Google & saat link dibagikan)" />
        <Field label="Judul situs" hint={`${cms.seo.title.length}/120 karakter · ideal di bawah 60`}>
          <input className={inputCls} value={cms.seo.title} maxLength={120} onChange={e => set({ ...cms, seo: { ...cms.seo, title: e.target.value } })} />
        </Field>
        <Field label="Deskripsi" hint={`${cms.seo.description.length}/300 karakter · ideal 120–160`}>
          <textarea className={textareaCls} value={cms.seo.description} maxLength={300} onChange={e => set({ ...cms, seo: { ...cms.seo, description: e.target.value } })} />
        </Field>
      </Card>
    </div>
  );
};

const PagesTab: React.FC<{ cms: CmsConfig; set: (c: CmsConfig) => void; page: PolicyKey; setPage: (p: PolicyKey) => void }> = ({
  cms,
  set,
  page,
  setPage,
}) => {
  const p = cms.pages[page];
  const setP = (patch: Partial<CmsPolicy>) => set({ ...cms, pages: { ...cms.pages, [page]: { ...p, ...patch } } });
  const sections = p.sections;
  const setSec = (i: number, patch: Partial<CmsPolicy['sections'][number]>) => setP({ sections: sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['terms', 'refund'] as const).map(k => (
          <Button key={k} variant={page === k ? 'primary' : 'secondary'} onClick={() => setPage(k)}>
            {cms.pages[k].title}
          </Button>
        ))}
        <a href={`/id/${page}`} target="_blank" rel="noopener noreferrer" className="ml-auto self-center text-sm text-zinc-500 hover:text-zinc-900 underline">
          Lihat halaman
        </a>
      </div>
      <Card className="p-5 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Judul halaman">
            <input className={inputCls} value={p.title} maxLength={120} onChange={e => setP({ title: e.target.value })} />
          </Field>
          <Field label="Tanggal terakhir diperbarui">
            <input className={inputCls} value={p.updated} maxLength={60} onChange={e => setP({ updated: e.target.value })} />
          </Field>
        </div>
        <Field label="Paragraf pembuka">
          <textarea className={textareaCls} value={p.intro} maxLength={3000} onChange={e => setP({ intro: e.target.value })} />
        </Field>
      </Card>
      {sections.map((s, i) => (
        <Card key={i} className="p-4 space-y-3">
          <div className="flex items-start gap-2">
            <Field label={`Bagian ${i + 1}: judul`}>
              <input className={inputCls} value={s.heading} maxLength={200} onChange={e => setSec(i, { heading: e.target.value })} />
            </Field>
            <div className="mt-6">
              <RowTools
                first={i === 0}
                last={i === sections.length - 1}
                onUp={() => setP({ sections: move(sections, i, -1) })}
                onDown={() => setP({ sections: move(sections, i, 1) })}
                onDelete={() => setP({ sections: sections.filter((_, j) => j !== i) })}
              />
            </div>
          </div>
          <Field label="Poin-poin" hint="Satu poin per baris.">
            <textarea className={`${textareaCls} min-h-[140px]`} value={s.items.join('\n')} onChange={e => setSec(i, { items: e.target.value.split('\n') })} />
          </Field>
        </Card>
      ))}
      <Button onClick={() => setP({ sections: [...sections, { heading: 'Bagian baru', items: [] }] })}>
        <Plus className="w-4 h-4" /> Tambah bagian
      </Button>
    </div>
  );
};

const DEVICE_WIDTH = { desktop: 1280, mobile: 390 } as const;

/**
 * The real site in an iframe, fed the unsaved draft over postMessage (see CmsProvider),
 * so every edit shows up immediately; nothing is public until "Simpan & tayangkan".
 */
const LivePreview: React.FC<{ cms: CmsConfig; path: string; focusId: string | null; dirty: boolean; onClose?: () => void }> = ({
  cms,
  path,
  focusId,
  dirty,
  onClose,
}) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(cms);
  const [device, setDevice] = useState<keyof typeof DEVICE_WIDTH>('desktop');
  const [size, setSize] = useState({ w: 600, h: 700 });
  latest.current = cms;

  const post = (msg: Record<string, unknown>) => frame.current?.contentWindow?.postMessage(msg, window.location.origin);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === CMS_MSG.ready) {
        post({ type: CMS_MSG.draft, cms: latest.current });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => post({ type: CMS_MSG.draft, cms }), 120);
    return () => clearTimeout(t);
  }, [cms]);

  useEffect(() => {
    if (focusId) post({ type: CMS_MSG.focus, id: focusId });
  }, [focusId]);

  const deviceW = DEVICE_WIDTH[device];
  const scale = Math.min(1, size.w / deviceW);

  return (
    <div className="flex flex-col h-full rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-200 bg-zinc-50">
        <span className="text-xs font-semibold text-zinc-700">Pratinjau langsung</span>
        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${dirty ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
          {dirty ? 'Draf, belum tayang' : 'Sama dengan yang tayang'}
        </span>
        <div className="ml-auto flex items-center gap-1">
          {(['desktop', 'mobile'] as const).map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setDevice(d)}
              aria-label={d === 'desktop' ? 'Tampilan desktop' : 'Tampilan HP'}
              aria-pressed={device === d}
              className={`p-1.5 rounded-md cursor-pointer ${device === d ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:bg-zinc-200'}`}
            >
              {d === 'desktop' ? <Monitor className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
            </button>
          ))}
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Tutup pratinjau" className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      <div ref={box} className="relative flex-1 min-h-0 overflow-hidden bg-zinc-200">
        <iframe
          ref={frame}
          src={path}
          title="Pratinjau situs"
          className="absolute top-0 bg-white border-0"
          style={{
            width: deviceW,
            height: size.h / scale,
            left: Math.max(0, (size.w - deviceW * scale) / 2),
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        />
      </div>
    </div>
  );
};

/** Superadmin-only site editor: homepage layout, all texts, menus/links, colors/logos/SEO and policy pages. */
export const CmsPanel: React.FC = () => {
  const { showToast, adminProfile } = usePoboApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('home');
  const [saved, setSaved] = useState<CmsConfig | null>(null);
  const [cms, setCms] = useState<CmsConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [policyPage, setPolicyPage] = useState<PolicyKey>('terms');
  const [focusId, setFocusId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const isSuper = adminProfile?.role === 'superadmin';

  useEffect(() => {
    if (!isSuper) return;
    fetch('/api/admin/cms', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (d.ok) {
          setSaved(d.cms);
          setCms(clone(d.cms));
        }
      })
      .catch(() => undefined);
  }, [isSuper]);

  const dirty = !!cms && !!saved && JSON.stringify(cms) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!isSuper) {
    return (
      <Card className="p-6 max-w-xl">
        <p className="text-sm text-zinc-600">Pengaturan tampilan situs hanya bisa diubah oleh akun superadmin.</p>
      </Card>
    );
  }

  const save = async () => {
    if (!cms) return;
    setSaving(true);
    const res = await fetch('/api/admin/cms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cms }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setSaving(false);
    if (!data?.ok) {
      showToast('error', data?.error || 'Gagal menyimpan perubahan.', 'CMS');
      return;
    }
    // The server drops invalid entries (empty labels, unsafe links); show what was actually stored.
    setSaved(data.cms);
    setCms(clone(data.cms));
    router.refresh();
    showToast('success', 'Perubahan tampilan situs disimpan dan langsung tayang.', 'CMS');
  };

  const previewPath = tab === 'pages' ? `/id/${policyPage}` : '/id';

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:gap-6">
    <div className="min-w-0">
      <SectionHeader
        title="Tampilan situs (CMS)"
        subtitle="Ubah isi, susunan, dan tampilan situs tanpa bantuan developer. Perubahan tayang setelah disimpan."
        action={
          <Button className="xl:hidden" onClick={() => setPreviewOpen(true)}>
            <MonitorPlay className="w-4 h-4" /> Pratinjau langsung
          </Button>
        }
      />
      <div className="flex gap-1 overflow-x-auto border-b border-zinc-200 mb-5" role="tablist">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px cursor-pointer ${
              tab === t.key ? 'border-[color:var(--pobo-accent)] text-zinc-900' : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!cms ? (
        <p className="text-sm text-zinc-500">Memuat…</p>
      ) : (
        <>
          {tab === 'home' && <HomeTab cms={cms} set={setCms} onFocusBlock={setFocusId} />}
          {tab === 'text' && <TextTab cms={cms} set={setCms} />}
          {tab === 'links' && <LinksTab cms={cms} set={setCms} />}
          {tab === 'theme' && <ThemeTab cms={cms} set={setCms} />}
          {tab === 'pages' && <PagesTab cms={cms} set={setCms} page={policyPage} setPage={setPolicyPage} />}
        </>
      )}

      <div className="sticky bottom-20 lg:bottom-4 mt-6 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-zinc-200 bg-white/95 backdrop-blur p-3 shadow-sm">
        {dirty && <span className="text-sm text-amber-700 mr-auto">Ada perubahan yang belum disimpan.</span>}
        <Button disabled={!dirty || saving} onClick={() => saved && setCms(clone(saved))}>
          Batalkan perubahan
        </Button>
        <Button variant="primary" disabled={!dirty || saving} onClick={save}>
          {saving ? 'Menyimpan…' : 'Simpan & tayangkan'}
        </Button>
      </div>
    </div>
      {cms && (
        <div
          className={
            previewOpen
              ? 'fixed inset-0 z-50 bg-black/60 p-2 sm:p-4 flex'
              : 'hidden xl:block sticky top-4 h-[calc(100vh-2rem)]'
          }
        >
          <div className="flex-1 h-full min-w-0">
            <LivePreview
              key={previewPath}
              cms={cms}
              path={previewPath}
              focusId={focusId}
              dirty={dirty}
              onClose={previewOpen ? () => setPreviewOpen(false) : undefined}
            />
          </div>
        </div>
      )}
    </div>
  );
};

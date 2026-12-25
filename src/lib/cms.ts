import type { LocaleLang } from '../types';
import { TRANSLATIONS } from './i18n.ts';

/**
 * Site CMS: everything an admin can change without a code deploy.
 * Stored as one JSON row (settings.k = 'cms'); always read through sanitizeCms so stored data
 * can never break the page or inject markup/script (all text renders as React text).
 */

export interface CmsLink {
  label: string;
  labelEn: string;
  url: string;
}

export interface CmsCommunityGroup extends CmsLink {
  flag: string;
}

export type CmsBlockType = 'events' | 'text' | 'image' | 'cta';

export interface CmsBlock {
  id: string;
  type: CmsBlockType;
  visible: boolean;
  title: string;
  titleEn: string;
  body: string;
  bodyEn: string;
  imageUrl: string;
  buttonLabel: string;
  buttonLabelEn: string;
  buttonUrl: string;
}

export interface CmsPolicySection {
  heading: string;
  items: string[];
}

export interface CmsPolicy {
  title: string;
  updated: string;
  intro: string;
  sections: CmsPolicySection[];
}

export interface CmsConfig {
  seo: { title: string; description: string };
  copy: Record<LocaleLang, Record<string, string>>;
  theme: {
    accent: string;
    cta: string;
    ctaHover: string;
    logoLight: string;
    logoDark: string;
    logoLink: string;
  };
  nav: {
    menu: CmsLink[];
    community: CmsCommunityGroup[];
    contactWa: string;
  };
  footer: {
    help: CmsLink[];
    payments: string[];
    copyright: string;
  };
  home: { blocks: CmsBlock[] };
  pages: { terms: CmsPolicy; refund: CmsPolicy };
}

/** Header menu item URL that opens the community group picker instead of navigating. */
export const COMMUNITY_MENU_URL = '#community';

export const DEFAULT_LOGO_LIGHT = '/pobo.png';
export const DEFAULT_LOGO_DARK = '/pobo-hitam.png';

const POLICIES: CmsConfig['pages'] = {
  "terms": {
    "title": "Syarat & Ketentuan",
    "updated": "21 Desember 2026",
    "intro": "Syarat & Ketentuan ini berlaku untuk setiap penggunaan POBO Arena (arena.pobosportswear.com), platform pendaftaran dan pembelian tiket event olahraga yang dikelola oleh POBO Sportswear. Dengan membuat akun atau membeli tiket, kamu dianggap telah membaca dan menyetujui ketentuan berikut.",
    "sections": [
      {
        "heading": "Akun Member",
        "items": [
          "Pendaftaran akun memakai alamat email dan nomor WhatsApp aktif milik sendiri yang diverifikasi dengan kode OTP.",
          "Data diri (nama, tanggal lahir, domisili, ukuran baju, dan foto wajah) wajib diisi dengan benar. Foto wajah dipakai untuk verifikasi peserta di lokasi dan dokumentasi event.",
          "Kamu bertanggung jawab menjaga kerahasiaan akses email dan kode OTP. Satu akun hanya untuk satu orang.",
          "POBO Arena berhak menonaktifkan akun yang memakai data palsu, menyalahgunakan sistem, atau melanggar ketentuan ini."
        ]
      },
      {
        "heading": "Pendaftaran Event & Tiket",
        "items": [
          "Detail tiap event (tanggal, jam, lokasi, harga, dan kuota) tercantum di halaman event masing-masing.",
          "Slot peserta terbatas dan dialokasikan berdasarkan urutan pembayaran yang berhasil. Bila kuota posisi penuh, kamu dapat masuk daftar tunggu.",
          "Tiket berupa kode QR di menu Akun Saya. Tunjukkan kode QR saat check-in di lokasi. Satu tiket berlaku untuk satu orang dan satu event.",
          "Tiket tidak boleh diperjualbelikan kembali. Pemindahan slot ke member lain hanya dapat dilakukan dengan persetujuan admin."
        ]
      },
      {
        "heading": "Harga & Pembayaran",
        "items": [
          "Semua harga dalam Rupiah (IDR) dan berlaku per peserta, kecuali disebutkan lain di halaman event.",
          "Pembayaran diproses oleh payment gateway Midtrans melalui metode yang tersedia, seperti QRIS, Virtual Account bank, dan e-wallet.",
          "Pendaftaran baru terkonfirmasi setelah pembayaran dinyatakan berhasil oleh sistem. Pesanan yang tidak dibayar sampai batas waktu akan dibatalkan otomatis.",
          "POBO Arena tidak pernah meminta pembayaran melalui transfer ke rekening pribadi di luar sistem pembayaran resmi."
        ]
      },
      {
        "heading": "Pelaksanaan Event",
        "items": [
          "Peserta wajib datang tepat waktu, mengikuti arahan panitia, dan menjunjung sportivitas.",
          "Panitia dapat melakukan pengacakan tim, perubahan jadwal pertandingan, atau penyesuaian teknis lain demi kelancaran event.",
          "Panitia berhak mengeluarkan peserta yang membahayakan orang lain, berbuat curang, atau melanggar aturan, tanpa pengembalian dana.",
          "Kegiatan olahraga memiliki risiko cedera. Peserta wajib memastikan dirinya dalam kondisi sehat dan bertanggung jawab atas kondisi kesehatannya sendiri."
        ]
      },
      {
        "heading": "Dokumentasi & Data Pribadi",
        "items": [
          "Panitia dapat mengambil foto dan video selama event untuk dokumentasi serta publikasi POBO Arena dan POBO Sportswear.",
          "Data pribadi hanya dipakai untuk keperluan pendaftaran, verifikasi, komunikasi terkait event, dan pembayaran, serta tidak dijual kepada pihak lain.",
          "Nomor WhatsApp dan email dapat dipakai untuk mengirim kode verifikasi, konfirmasi tiket, dan informasi event."
        ]
      },
      {
        "heading": "Pembatalan & Refund",
        "items": [
          "Ketentuan pembatalan dan pengembalian dana diatur di halaman Kebijakan Refund yang merupakan bagian dari Syarat & Ketentuan ini."
        ]
      },
      {
        "heading": "Perubahan Ketentuan",
        "items": [
          "POBO Arena dapat memperbarui Syarat & Ketentuan ini sewaktu-waktu. Versi terbaru selalu tersedia di halaman ini, dan tanggal pembaruan tercantum di bagian atas."
        ]
      }
    ]
  },
  "refund": {
    "title": "Kebijakan Refund",
    "updated": "21 Desember 2026",
    "intro": "Kebijakan ini menjelaskan kapan dan bagaimana dana pembelian tiket event di POBO Arena (arena.pobosportswear.com) dapat dikembalikan. Kebijakan ini berlaku untuk semua transaksi yang dibayar melalui sistem pembayaran resmi POBO Arena.",
    "sections": [
      {
        "heading": "Event Dibatalkan atau Diundur oleh Panitia",
        "items": [
          "Bila event dibatalkan oleh panitia, peserta berhak atas pengembalian dana 100% dari harga tiket.",
          "Bila event diundur ke tanggal lain, tiket otomatis berlaku untuk jadwal baru. Peserta yang tidak dapat hadir pada jadwal baru dapat mengajukan refund 100% paling lambat 1x24 jam sebelum jadwal baru dimulai.",
          "Pembatalan karena keadaan kahar (cuaca ekstrem, bencana, larangan pemerintah, atau venue tidak dapat digunakan) mengikuti ketentuan yang sama."
        ]
      },
      {
        "heading": "Pembatalan oleh Peserta",
        "items": [
          "Pembatalan paling lambat 3x24 jam sebelum event dimulai: refund sebesar harga tiket dikurangi biaya layanan pembayaran yang telah dikenakan oleh payment gateway.",
          "Pembatalan kurang dari 3x24 jam sebelum event dimulai: dana tidak dapat dikembalikan. Sebagai gantinya, peserta dapat meminta pemindahan slot ke member lain dengan persetujuan admin.",
          "Peserta yang tidak hadir (no-show) atau dikeluarkan karena melanggar aturan event tidak berhak atas refund."
        ]
      },
      {
        "heading": "Pembayaran Ganda atau Kesalahan Sistem",
        "items": [
          "Bila terjadi pembayaran ganda untuk event yang sama, atau dana terpotong tetapi pendaftaran tidak terkonfirmasi, kelebihan dana dikembalikan 100% setelah diverifikasi.",
          "Bila pembayaran berhasil tetapi slot ternyata sudah penuh dan tidak tersedia daftar tunggu, dana dikembalikan 100%."
        ]
      },
      {
        "heading": "Cara Mengajukan Refund",
        "items": [
          "Hubungi admin melalui WhatsApp dengan menyertakan nama, email akun, nama event, nomor pesanan (Order ID), dan alasan pengajuan.",
          "Admin akan memverifikasi pengajuan paling lambat 3 hari kerja dan menginformasikan hasilnya melalui WhatsApp atau email.",
          "Refund yang disetujui diproses paling lambat 14 hari kerja ke metode pembayaran asal, atau ke rekening bank atas nama pemesan bila metode asal tidak mendukung pengembalian otomatis.",
          "Waktu dana masuk ke rekening atau e-wallet dapat berbeda tergantung kebijakan bank atau penyedia pembayaran."
        ]
      },
      {
        "heading": "Lain-lain",
        "items": [
          "Setelah refund diproses, tiket dan slot peserta otomatis dibatalkan.",
          "Kebijakan ini dapat diperbarui sewaktu-waktu. Pengajuan refund mengikuti versi kebijakan yang berlaku saat tiket dibeli."
        ]
      }
    ]
  }
};

export const DEFAULT_CMS: CmsConfig = {
  seo: {
    title: 'POBO Arena - Event Sepak Bola POBO Sportswear',
    description:
      'Daftar matchday sepak bola POBO Arena: pilih event, bayar online, dapatkan tiket QR, dan pantau skor, klasemen, serta leaderboard pemain.',
  },
  copy: { id: {}, en: {} },
  theme: {
    accent: '#ed3237',
    cta: '#d12328',
    ctaHover: '#b51c20',
    logoLight: DEFAULT_LOGO_LIGHT,
    logoDark: DEFAULT_LOGO_DARK,
    logoLink: 'https://pobosportswear.com/',
  },
  nav: {
    menu: [
      { label: 'Community', labelEn: '', url: COMMUNITY_MENU_URL },
      { label: 'Academy', labelEn: '', url: 'https://wa.me/6281210601335' },
    ],
    community: [
      { flag: '🇮🇩', label: 'Indonesia', labelEn: '', url: 'https://chat.whatsapp.com/Fc5aysyzrAbCKZenxf9WwO' },
      {
        flag: '🇸🇬',
        label: 'Singapore',
        labelEn: '',
        url: 'https://chat.whatsapp.com/FVHzwpV7eMmDDr7aibGxZk?s=cl&p=i&mlu=4&ilr=4&iam=2',
      },
    ],
    contactWa: '081267062253',
  },
  footer: {
    help: [
      { label: 'Hubungi Kami (WhatsApp)', labelEn: 'Contact Us (WhatsApp)', url: 'https://wa.me/6281267062253' },
      { label: 'Syarat & Ketentuan', labelEn: 'Terms & Conditions', url: '/id/terms' },
      { label: 'Kebijakan Refund', labelEn: 'Refund Policy', url: '/id/refund' },
    ],
    payments: ['QRIS', 'BCA / Mandiri VA', 'E-Wallet', 'Midtrans Snap'],
    copyright: '© 2026 POBO Sportswear · POBO Arena. Semua hak dilindungi.',
  },
  home: { blocks: [newBlock('events', 'events')] },
  pages: POLICIES,
};

export function newBlock(type: CmsBlockType, id = `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`): CmsBlock {
  return {
    id,
    type,
    visible: true,
    title: '',
    titleEn: '',
    body: '',
    bodyEn: '',
    imageUrl: '',
    buttonLabel: '',
    buttonLabelEn: '',
    buttonUrl: '',
  };
}

/** Picks the English variant when the page is in English and one was filled in. */
export function pickLang(lang: LocaleLang, id: string, en: string): string {
  return lang === 'en' && en ? en : id;
}

export function waNumberToUrl(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return `https://wa.me/${digits.startsWith('0') ? `62${digits.slice(1)}` : digits}`;
}

// ---------- sanitizing (runs on the server before save and on every read) ----------

const HEX = /^#[0-9a-fA-F]{6}$/;
// Links: http(s), mailto, tel, site-relative paths, or in-page anchors. Blocks javascript:, data:, //host and /\host.
const SAFE_URL = /^(https?:\/\/[^\s\\]+|mailto:[^\s]+|tel:[^\s]+|\/(?![\/\\])[^\s\\]*|#[\w-]*)$/i;
const SAFE_IMAGE = /^(https:\/\/|\/(?!\/))[^\s"'()\\<>]*$/i;
const BLOCK_TYPES: CmsBlockType[] = ['events', 'text', 'image', 'cta'];

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max: number, fallback = ''): string =>
  typeof v === 'string' ? v.replace(/\r\n/g, '\n').slice(0, max) : fallback;
const url = (v: unknown, fallback = ''): string => {
  const s = str(v, 500).trim();
  return SAFE_URL.test(s) ? s : fallback;
};
const image = (v: unknown, fallback: string): string => {
  const s = str(v, 500).trim();
  return SAFE_IMAGE.test(s) ? s : fallback;
};
const color = (v: unknown, fallback: string): string => {
  const s = str(v, 7).trim();
  return HEX.test(s) ? s.toLowerCase() : fallback;
};

function link(v: unknown): CmsLink | null {
  const o = obj(v);
  const label = str(o.label, 80).trim();
  const target = url(o.url);
  return label && target ? { label, labelEn: str(o.labelEn, 80).trim(), url: target } : null;
}

function policy(v: unknown, fallback: CmsPolicy): CmsPolicy {
  const o = obj(v);
  const sections = arr(o.sections)
    .slice(0, 40)
    .map(s => {
      const so = obj(s);
      return {
        heading: str(so.heading, 200).trim(),
        items: arr(so.items).map(i => str(i, 2000).trim()).filter(Boolean).slice(0, 50),
      };
    })
    .filter(s => s.heading);
  return {
    title: str(o.title, 120).trim() || fallback.title,
    updated: str(o.updated, 60).trim() || fallback.updated,
    intro: str(o.intro, 3000, fallback.intro),
    sections: Array.isArray(o.sections) ? sections : fallback.sections,
  };
}

export function sanitizeCms(input: unknown): CmsConfig {
  const d = DEFAULT_CMS;
  const o = obj(input);

  const copyIn = obj(o.copy);
  const copy = { id: {}, en: {} } as CmsConfig['copy'];
  for (const lang of ['id', 'en'] as const) {
    const src = obj(copyIn[lang]);
    for (const key of Object.keys(TRANSLATIONS.id)) {
      const val = str(src[key], 2000);
      if (val.trim()) copy[lang][key] = val;
    }
  }

  const seo = obj(o.seo);
  const t = obj(o.theme);
  const n = obj(o.nav);
  const f = obj(o.footer);
  const h = obj(o.home);
  const p = obj(o.pages);

  const menu = arr(n.menu).slice(0, 8).map(link).filter((x): x is CmsLink => !!x);
  const community = arr(n.community)
    .slice(0, 10)
    .map(g => {
      const l = link(g);
      return l ? { ...l, flag: str(obj(g).flag, 16).trim() } : null;
    })
    .filter((x): x is CmsCommunityGroup => !!x);
  const help = arr(f.help).slice(0, 12).map(link).filter((x): x is CmsLink => !!x);
  const payments = arr(f.payments).map(x => str(x, 40).trim()).filter(Boolean).slice(0, 12);

  const seen = new Set<string>();
  let blocks = arr(h.blocks)
    .slice(0, 30)
    .map(b => {
      const bo = obj(b);
      const type = BLOCK_TYPES.includes(bo.type as CmsBlockType) ? (bo.type as CmsBlockType) : null;
      const id = str(bo.id, 40).replace(/[^\w-]/g, '');
      if (!type || !id || seen.has(id) || (type === 'events' && seen.has('events'))) return null;
      seen.add(id);
      if (type === 'events') seen.add('events');
      return {
        id: type === 'events' ? 'events' : id,
        type,
        visible: bo.visible !== false,
        title: str(bo.title, 200),
        titleEn: str(bo.titleEn, 200),
        body: str(bo.body, 3000),
        bodyEn: str(bo.bodyEn, 3000),
        imageUrl: image(bo.imageUrl, ''),
        buttonLabel: str(bo.buttonLabel, 60),
        buttonLabelEn: str(bo.buttonLabelEn, 60),
        buttonUrl: url(bo.buttonUrl),
      } satisfies CmsBlock;
    })
    .filter((x): x is CmsBlock => !!x);
  // The event carousel is the core of the homepage: it can be hidden or moved, never lost.
  if (!blocks.some(b => b.type === 'events')) blocks = [newBlock('events', 'events'), ...blocks];

  const wa = str(n.contactWa, 20).replace(/[^\d+]/g, '');

  return {
    seo: {
      title: str(seo.title, 120).trim() || d.seo.title,
      description: str(seo.description, 300).trim() || d.seo.description,
    },
    copy,
    theme: {
      accent: color(t.accent, d.theme.accent),
      cta: color(t.cta, d.theme.cta),
      ctaHover: color(t.ctaHover, d.theme.ctaHover),
      logoLight: image(t.logoLight, d.theme.logoLight),
      logoDark: image(t.logoDark, d.theme.logoDark),
      logoLink: url(t.logoLink, d.theme.logoLink),
    },
    nav: {
      menu: Array.isArray(n.menu) ? menu : d.nav.menu,
      community: Array.isArray(n.community) ? community : d.nav.community,
      contactWa: wa.replace(/\D/g, '').length >= 8 ? wa : d.nav.contactWa,
    },
    footer: {
      help: Array.isArray(f.help) ? help : d.footer.help,
      payments: Array.isArray(f.payments) ? payments : d.footer.payments,
      copyright: typeof f.copyright === 'string' ? str(f.copyright, 200) : d.footer.copyright,
    },
    home: { blocks },
    pages: { terms: policy(p.terms, d.pages.terms), refund: policy(p.refund, d.pages.refund) },
  };
}

/** CSS that recolors the site's accent variables; empty when the defaults are kept. */
export function cmsThemeCss(theme: CmsConfig['theme']): string {
  const d = DEFAULT_CMS.theme;
  if (theme.accent === d.accent && theme.cta === d.cta && theme.ctaHover === d.ctaHover) return '';
  // Values passed sanitizeCms (strict #rrggbb), so they are safe to put in a <style> tag.
  const vars = `--pobo-accent:${theme.accent};--pobo-accent-ink:${theme.accent};--pobo-accent-cta:${theme.cta};--pobo-accent-cta-hover:${theme.ctaHover};--pobo-accent-soft:color-mix(in srgb,${theme.accent} 8%,#fff);--pobo-accent-border:color-mix(in srgb,${theme.accent} 45%,#fff);`;
  const darkVars = `--pobo-accent-ink:${theme.accent};--pobo-accent-soft:color-mix(in srgb,${theme.accent} 14%,#111);--pobo-accent-border:color-mix(in srgb,${theme.accent} 45%,#111);`;
  return `:root,.pobo-root{${vars}}.pobo-root[data-pobo-theme="dark"]{${darkVars}}`;
}

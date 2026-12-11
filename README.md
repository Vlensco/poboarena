# POBO ARENA — #FYP [FootballYukPobo]

Aplikasi full-stack manajemen matchday sepak bola berbasis **Next.js (App Router) + TypeScript + Tailwind CSS v4 + Nodemailer**, dilengkapi pendaftaran 3 tahap (**1. Isi Data Email & Nomor WA → 2. Verifikasi OTP Gmail → 3. Pembayaran Midtrans**), kuota ketat 40 pemain (36 outfield + 4 GK), generator tim otomatis, jadwal & skor live, dashboard member, dan panel admin.

---

## Prasyarat

- **Node.js** versi `20.x` atau lebih baru (termasuk `npm`)

---

## Cara Membuka & Menjalankan Secara Lokal

1. **Siapkan file environment (`.env.local`)**
   Salin `.env.example` menjadi `.env.local` di root proyek:
   ```bash
   cp .env.example .env.local
   ```
   > Semua variabel bersifat opsional untuk pengujian lokal. Jika `GMAIL_USER` / `GMAIL_APP_PASSWORD` belum diisi, sistem OTP berjalan dalam **Mode Simulasi Lokal** (kode 6 digit otomatis ditampilkan di modal & log server).

2. **Instal dependensi**
   ```bash
   npm install
   ```
   *(Di PowerShell Windows yang membatasi skrip `.ps1`, gunakan `npm.cmd install`)*

3. **Jalankan server pengembangan (Development)**
   ```bash
   npm run dev
   ```
   Aplikasi dan seluruh API Next.js akan berjalan di **`http://localhost:3000`**.

4. **Pemeriksaan Tipe TypeScript & Build Produksi**
   ```bash
   npm run lint
   npm run build
   npm run start
   ```

---

## Panduan Konfigurasi Pengiriman OTP Gmail

Untuk mengirim kode OTP asli ke kotak masuk Gmail pendaftar menggunakan **Google App Password**:

1. Buka [Pengaturan Keamanan Akun Google](https://myaccount.google.com/security) dan pastikan **Verifikasi 2 Langkah (2-Step Verification)** sudah aktif.
2. Buka halaman [App Passwords](https://myaccount.google.com/apppasswords), buat App Password baru (misalnya bernama `POBO ARENA`), lalu salin **16 karakter sandi aplikasi** tersebut.
3. Isi variabel berikut di file `.env.local`:
   ```env
   GMAIL_USER="emailanda@gmail.com"
   GMAIL_APP_PASSWORD="xxxx xxxx xxxx xxxx"
   FROM_EMAIL="POBO EVENT <emailanda@gmail.com>"
   ```
   *(Spasi pada App Password akan otomatis dibersihkan oleh `src/lib/mailer.ts`, dan `FROM_EMAIL` otomatis disesuaikan agar Gmail tidak menolak pengiriman.)*
4. Restart server Next.js (`npm run dev` atau `npm run start`), lalu cek status konfigurasi melalui endpoint **`GET /api/health`** (`emailService: "gmail_smtp"`, `emailConfigured: true`).
5. Uji alur 3 tahap di modal **Sign Up** pada halaman utama:
   - **Tahap 1**: Isi profil lengkap termasuk **Email (Gmail)** dan **Nomor WhatsApp**.
   - **Tahap 2**: Cek kotak masuk (atau folder Spam) Gmail untuk memasukkan kode **OTP 6 digit**.
   - **Tahap 3**: Selesaikan simulasi pembayaran **Midtrans**.

---

## Rute Halaman & API

### Halaman Frontend (App Router)
| Rute | Fungsi |
| :--- | :--- |
| `/` | Homepage pendaftaran event, pilihan event, dan Sign Up + verifikasi OTP |
| `/user` | Dashboard Member (Event Pass, Squad, Jadwal, Transaksi) |
| `/admin` | Panel Admin Backoffice (Event, Kuota, Squad Draw, Live Score, Audit Log) |
| `/live` | Tampilan Live Preview publik (Standings, Jadwal, Leaderboard) tanpa login |

### Endpoint API (`src/app/api/`)
| Endpoint | Metode | Fungsi |
| :--- | :--- | :--- |
| `/api/email-otp/send` | `POST` | Generate & kirim OTP 6 digit ke email via Gmail SMTP (atau simulasi) |
| `/api/email-otp/verify` | `POST` | Verifikasi kode OTP email (masa berlaku 10 menit, maks 5 percobaan) |
| `/api/email-otp/resend` | `POST` | Kirim ulang kode OTP baru ke email |
| `/api/health` | `GET` | Cek status server Next.js & konfigurasi Gmail SMTP |
| `/api/export-project-zip` | `GET` | Unduh arsip ZIP source code bersih |

---

## Struktur Proyek

```text
pobo-arena/
├── public/                        # Aset statis (logo SVG, dll.)
├── src/
│   ├── app/                       # Next.js App Router (layout, globals.css, pages & API routes)
│   │   ├── api/
│   │   │   ├── email-otp/         # Route handlers OTP Gmail/Email (send, verify, resend)
│   │   │   ├── export-project-zip/# Route handler ekspor ZIP bersih
│   │   │   └── health/            # Route handler healthcheck & status SMTP
│   │   ├── admin/page.tsx         # Halaman /admin
│   │   ├── live/page.tsx          # Halaman /live
│   │   ├── user/page.tsx          # Halaman /user
│   │   ├── globals.css            # Konfigurasi Tailwind CSS v4 & tema warna
│   │   ├── layout.tsx             # Root layout & metadata
│   │   └── page.tsx               # Halaman utama /
│   ├── components/                # Komponen UI interaktif ('use client')
│   ├── context/                   # PoboContext.tsx (state global & persistensi localStorage)
│   ├── data/                      # Data awal event, tim, dan jadwal (SSR-safe)
│   ├── lib/                       # Modul server: mailer.ts (Gmail SMTP) & otpStore.ts
│   ├── views/                     # Komponen view halaman (HomePage, UserPage, AdminPage, LivePreviewPage)
│   └── types.ts                   # Definisi tipe TypeScript
├── next.config.ts                 # Konfigurasi Next.js
├── postcss.config.mjs             # Konfigurasi PostCSS Tailwind v4
├── package.json                   # Daftar dependensi & skrip npm
├── tsconfig.json                  # Konfigurasi TypeScript
└── .env.example                   # Template variabel lingkungan (tanpa rahasia)
```

---

## Catatan

- Data event, pendaftar, tim, dan akun pada mode default tersimpan di `localStorage` browser (`fyp_pobo_app_data_v7`).
- File `.env` / `.env.local` sengaja tidak disertakan dalam arsip ZIP demi keamanan kredensial. Pastikan tidak meng-commit kredensial Gmail App Password ke repositori publik.

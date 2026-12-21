import type { Metadata } from 'next';
import { PolicyPage } from '@/components/PolicyPage';

export const metadata: Metadata = { title: 'Syarat & Ketentuan - POBO Arena' };

export default function TermsPage() {
  return (
    <PolicyPage
      title="Syarat & Ketentuan"
      updated="21 Desember 2026"
      intro="Syarat & Ketentuan ini berlaku untuk setiap penggunaan POBO Arena (arena.pobosportswear.com), platform pendaftaran dan pembelian tiket event olahraga yang dikelola oleh POBO Sportswear. Dengan membuat akun atau membeli tiket, kamu dianggap telah membaca dan menyetujui ketentuan berikut."
      sections={[
        {
          heading: 'Akun Member',
          items: [
            'Pendaftaran akun memakai alamat email dan nomor WhatsApp aktif milik sendiri yang diverifikasi dengan kode OTP.',
            'Data diri (nama, tanggal lahir, domisili, ukuran baju, dan foto wajah) wajib diisi dengan benar. Foto wajah dipakai untuk verifikasi peserta di lokasi dan dokumentasi event.',
            'Kamu bertanggung jawab menjaga kerahasiaan akses email dan kode OTP. Satu akun hanya untuk satu orang.',
            'POBO Arena berhak menonaktifkan akun yang memakai data palsu, menyalahgunakan sistem, atau melanggar ketentuan ini.',
          ],
        },
        {
          heading: 'Pendaftaran Event & Tiket',
          items: [
            'Detail tiap event (tanggal, jam, lokasi, harga, dan kuota) tercantum di halaman event masing-masing.',
            'Slot peserta terbatas dan dialokasikan berdasarkan urutan pembayaran yang berhasil. Bila kuota posisi penuh, kamu dapat masuk daftar tunggu.',
            'Tiket berupa kode QR di menu Akun Saya. Tunjukkan kode QR saat check-in di lokasi. Satu tiket berlaku untuk satu orang dan satu event.',
            'Tiket tidak boleh diperjualbelikan kembali. Pemindahan slot ke member lain hanya dapat dilakukan dengan persetujuan admin.',
          ],
        },
        {
          heading: 'Harga & Pembayaran',
          items: [
            'Semua harga dalam Rupiah (IDR) dan berlaku per peserta, kecuali disebutkan lain di halaman event.',
            'Pembayaran diproses oleh payment gateway Midtrans melalui metode yang tersedia, seperti QRIS, Virtual Account bank, dan e-wallet.',
            'Pendaftaran baru terkonfirmasi setelah pembayaran dinyatakan berhasil oleh sistem. Pesanan yang tidak dibayar sampai batas waktu akan dibatalkan otomatis.',
            'POBO Arena tidak pernah meminta pembayaran melalui transfer ke rekening pribadi di luar sistem pembayaran resmi.',
          ],
        },
        {
          heading: 'Pelaksanaan Event',
          items: [
            'Peserta wajib datang tepat waktu, mengikuti arahan panitia, dan menjunjung sportivitas.',
            'Panitia dapat melakukan pengacakan tim, perubahan jadwal pertandingan, atau penyesuaian teknis lain demi kelancaran event.',
            'Panitia berhak mengeluarkan peserta yang membahayakan orang lain, berbuat curang, atau melanggar aturan, tanpa pengembalian dana.',
            'Kegiatan olahraga memiliki risiko cedera. Peserta wajib memastikan dirinya dalam kondisi sehat dan bertanggung jawab atas kondisi kesehatannya sendiri.',
          ],
        },
        {
          heading: 'Dokumentasi & Data Pribadi',
          items: [
            'Panitia dapat mengambil foto dan video selama event untuk dokumentasi serta publikasi POBO Arena dan POBO Sportswear.',
            'Data pribadi hanya dipakai untuk keperluan pendaftaran, verifikasi, komunikasi terkait event, dan pembayaran, serta tidak dijual kepada pihak lain.',
            'Nomor WhatsApp dan email dapat dipakai untuk mengirim kode verifikasi, konfirmasi tiket, dan informasi event.',
          ],
        },
        {
          heading: 'Pembatalan & Refund',
          items: [
            'Ketentuan pembatalan dan pengembalian dana diatur di halaman Kebijakan Refund yang merupakan bagian dari Syarat & Ketentuan ini.',
          ],
        },
        {
          heading: 'Perubahan Ketentuan',
          items: [
            'POBO Arena dapat memperbarui Syarat & Ketentuan ini sewaktu-waktu. Versi terbaru selalu tersedia di halaman ini, dan tanggal pembaruan tercantum di bagian atas.',
          ],
        },
      ]}
    />
  );
}

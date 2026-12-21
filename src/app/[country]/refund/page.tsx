import type { Metadata } from 'next';
import { PolicyPage } from '@/components/PolicyPage';

export const metadata: Metadata = { title: 'Kebijakan Refund - POBO Arena' };

export default function RefundPage() {
  return (
    <PolicyPage
      title="Kebijakan Refund"
      updated="21 Desember 2026"
      intro="Kebijakan ini menjelaskan kapan dan bagaimana dana pembelian tiket event di POBO Arena (arena.pobosportswear.com) dapat dikembalikan. Kebijakan ini berlaku untuk semua transaksi yang dibayar melalui sistem pembayaran resmi POBO Arena."
      sections={[
        {
          heading: 'Event Dibatalkan atau Diundur oleh Panitia',
          items: [
            'Bila event dibatalkan oleh panitia, peserta berhak atas pengembalian dana 100% dari harga tiket.',
            'Bila event diundur ke tanggal lain, tiket otomatis berlaku untuk jadwal baru. Peserta yang tidak dapat hadir pada jadwal baru dapat mengajukan refund 100% paling lambat 1x24 jam sebelum jadwal baru dimulai.',
            'Pembatalan karena keadaan kahar (cuaca ekstrem, bencana, larangan pemerintah, atau venue tidak dapat digunakan) mengikuti ketentuan yang sama.',
          ],
        },
        {
          heading: 'Pembatalan oleh Peserta',
          items: [
            'Pembatalan paling lambat 3x24 jam sebelum event dimulai: refund sebesar harga tiket dikurangi biaya layanan pembayaran yang telah dikenakan oleh payment gateway.',
            'Pembatalan kurang dari 3x24 jam sebelum event dimulai: dana tidak dapat dikembalikan. Sebagai gantinya, peserta dapat meminta pemindahan slot ke member lain dengan persetujuan admin.',
            'Peserta yang tidak hadir (no-show) atau dikeluarkan karena melanggar aturan event tidak berhak atas refund.',
          ],
        },
        {
          heading: 'Pembayaran Ganda atau Kesalahan Sistem',
          items: [
            'Bila terjadi pembayaran ganda untuk event yang sama, atau dana terpotong tetapi pendaftaran tidak terkonfirmasi, kelebihan dana dikembalikan 100% setelah diverifikasi.',
            'Bila pembayaran berhasil tetapi slot ternyata sudah penuh dan tidak tersedia daftar tunggu, dana dikembalikan 100%.',
          ],
        },
        {
          heading: 'Cara Mengajukan Refund',
          items: [
            'Hubungi admin melalui WhatsApp dengan menyertakan nama, email akun, nama event, nomor pesanan (Order ID), dan alasan pengajuan.',
            'Admin akan memverifikasi pengajuan paling lambat 3 hari kerja dan menginformasikan hasilnya melalui WhatsApp atau email.',
            'Refund yang disetujui diproses paling lambat 14 hari kerja ke metode pembayaran asal, atau ke rekening bank atas nama pemesan bila metode asal tidak mendukung pengembalian otomatis.',
            'Waktu dana masuk ke rekening atau e-wallet dapat berbeda tergantung kebijakan bank atau penyedia pembayaran.',
          ],
        },
        {
          heading: 'Lain-lain',
          items: [
            'Setelah refund diproses, tiket dan slot peserta otomatis dibatalkan.',
            'Kebijakan ini dapat diperbarui sewaktu-waktu. Pengajuan refund mengikuti versi kebijakan yang berlaku saat tiket dibeli.',
          ],
        },
      ]}
    />
  );
}

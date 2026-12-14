import type { AdminRecap } from '@/context/PoboContext';

export interface StatementFilterMeta {
  periodLabel: string;
  eventLabel: string;
  paymentStatusLabel: string;
  eventStatusLabel: string;
}

export interface StatementStats {
  totalEvents: number;
  totalMembers: number;
  confirmedCount: number;
  waitingCount: number;
  checkedInCount: number;
  paidCount: number;
  paidTotalIdr: number;
  idleCount: number;
  idleTotalIdr: number;
  failedCount: number;
  failedTotalIdr: number;
  totalTransactions: number;
  successRatePct: number;
}

export interface StatementPayload {
  meta: StatementFilterMeta;
  stats: StatementStats;
  summary: AdminRecap['summary'];
  registrations: AdminRecap['registrations'];
  payments: AdminRecap['payments'];
}

const fmtMoney = (n: number, cur = 'IDR') =>
  `${cur === 'IDR' ? 'Rp ' : `${cur} `}${Number(n || 0).toLocaleString('id-ID')}`;

export function statusLabelId(status: string): string {
  if (status === 'PAID') return 'Sukses (PAID)';
  if (status === 'PENDING') return 'Idle / Menunggu (PENDING)';
  if (status === 'FAILED') return 'Gagal / Batal (FAILED)';
  return status;
}

export function computeStatementStats(
  summary: AdminRecap['summary'],
  registrations: AdminRecap['registrations'],
  payments: AdminRecap['payments'],
  memberCount: number
): StatementStats {
  const paid = payments.filter(p => p.status === 'PAID');
  const idle = payments.filter(p => p.status === 'PENDING');
  const failed = payments.filter(p => p.status === 'FAILED');
  const sumAmt = (arr: typeof payments) => arr.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalTx = payments.length;

  return {
    totalEvents: summary.length,
    totalMembers: memberCount,
    confirmedCount: registrations.filter(r => r.status === 'confirmed').length,
    waitingCount: registrations.filter(r => r.status === 'waiting').length,
    checkedInCount: registrations.filter(r => r.status === 'confirmed' && Boolean(r.checkedInAt)).length,
    paidCount: paid.length,
    paidTotalIdr: sumAmt(paid),
    idleCount: idle.length,
    idleTotalIdr: sumAmt(idle),
    failedCount: failed.length,
    failedTotalIdr: sumAmt(failed),
    totalTransactions: totalTx,
    successRatePct: totalTx > 0 ? Math.round((paid.length / totalTx) * 100) : 0,
  };
}

function triggerDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvEsc(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

function xmlEsc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Export complete statement + breakdown + registrations + payments as UTF-8 BOM CSV. */
export function exportStatementCsv(payload: StatementPayload) {
  const { meta, stats, summary, registrations, payments } = payload;
  const lines: string[] = [];
  const row = (cols: unknown[]) => lines.push(cols.map(csvEsc).join(','));

  row(['POBO ARENA - LAPORAN STATEMENT ADMIN']);
  row(['Dicetak', new Date().toLocaleString('id-ID')]);
  row(['Periode', meta.periodLabel]);
  row(['Filter Event', meta.eventLabel]);
  row(['Filter Status Event', meta.eventStatusLabel]);
  row(['Filter Status Bayar', meta.paymentStatusLabel]);
  lines.push('');

  row(['RINGKASAN STATEMENT', 'NILAI', 'NOMINAL']);
  row(['Total Event', stats.totalEvents, '']);
  row(['Total Member', stats.totalMembers, '']);
  row(['Peserta Terkonfirmasi', stats.confirmedCount, '']);
  row(['Waiting List', stats.waitingCount, '']);
  row(['Sudah Check-in', stats.checkedInCount, '']);
  row(['Pembayaran Sukses (PAID)', stats.paidCount, stats.paidTotalIdr]);
  row(['Pembayaran Idle / Menunggu (PENDING)', stats.idleCount, stats.idleTotalIdr]);
  row(['Pembayaran Gagal / Batal (FAILED)', stats.failedCount, stats.failedTotalIdr]);
  row(['Total Transaksi', stats.totalTransactions, '']);
  row(['Rasio Sukses (%)', `${stats.successRatePct}%`, '']);
  lines.push('');

  row(['RINGKASAN PER EVENT']);
  row(['Event', 'Tanggal', 'Status', 'Harga', 'Terisi', 'Kapasitas', 'Waiting', 'Check-in', 'Bayar Sukses', 'Bayar Idle', 'Bayar Gagal', 'Pendapatan']);
  summary.forEach(s =>
    row([
      s.title, s.date, s.status, s.price, s.confirmed, s.capacity, s.waiting, s.checkedIn,
      s.paidPayments ?? 0, s.pendingPayments ?? 0, s.failedPayments ?? 0, s.revenue,
    ])
  );
  lines.push('');

  row(['TRANSAKSI PEMBAYARAN']);
  row(['Order ID', 'Tanggal Dibuat', 'Event', 'Nama', 'Email', 'WhatsApp', 'Nominal', 'Mata Uang', 'Status', 'Status Midtrans', 'Metode', 'Waktu Lunas']);
  payments.forEach(p =>
    row([
      p.orderId, p.createdAt, p.eventTitle || p.eventId, p.name, p.email, p.wa,
      p.amount, p.currency, statusLabelId(p.status), p.midtransStatus || '', p.method || '', p.paidAt || '',
    ])
  );
  lines.push('');

  row(['DAFTAR PESERTA']);
  row(['Waktu Daftar', 'Event', 'Nama', 'Email', 'WhatsApp', 'Posisi', 'Ukuran Baju', 'Domisili', 'Status', 'Kode Tiket', 'Check-in', 'Check-in Oleh', 'Nominal', 'Order ID']);
  registrations.forEach(r =>
    row([
      r.registeredAt, r.eventTitle, r.name, r.email, r.wa, r.position, r.shirtSize || '', r.address || '',
      r.status, r.ticketCode, r.checkedInAt || '', r.checkedInBy || '', r.amount ?? 0, r.orderId || '',
    ])
  );

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  triggerDownload(`pobo-statement-${dateStamp()}.csv`, blob);
}

/** Export multi-worksheet Excel workbook (.xls SpreadsheetML XML) opening natively in Excel & Google Sheets. */
export function exportStatementExcel(payload: StatementPayload) {
  const { meta, stats, summary, registrations, payments } = payload;

  const makeSheet = (name: string, rows: unknown[][]) => {
    const xmlRows = rows
      .map(
        (r, rIdx) =>
          `<Row>${r
            .map(cell => {
              const isNum = typeof cell === 'number' && Number.isFinite(cell);
              const style = rIdx === 0 ? ' ss:StyleID="hdr"' : '';
              return `<Cell${style}><Data ss:Type="${isNum ? 'Number' : 'String'}">${xmlEsc(cell)}</Data></Cell>`;
            })
            .join('')}</Row>`
      )
      .join('');
    return `<Worksheet ss:Name="${xmlEsc(name.slice(0, 31))}"><Table>${xmlRows}</Table></Worksheet>`;
  };

  const sheetStatement: unknown[][] = [
    ['POBO ARENA - STATEMENT ADMIN', 'Keterangan', 'Nominal / Nilai'],
    ['Dicetak Pada', new Date().toLocaleString('id-ID'), ''],
    ['Periode Filter', meta.periodLabel, ''],
    ['Event', meta.eventLabel, ''],
    ['Status Event', meta.eventStatusLabel, ''],
    ['Status Pembayaran', meta.paymentStatusLabel, ''],
    ['', '', ''],
    ['Total Event', stats.totalEvents, ''],
    ['Total Member', stats.totalMembers, ''],
    ['Peserta Terkonfirmasi', stats.confirmedCount, ''],
    ['Waiting List', stats.waitingCount, ''],
    ['Sudah Check-in', stats.checkedInCount, ''],
    ['Pembayaran Sukses (PAID)', `${stats.paidCount} transaksi`, stats.paidTotalIdr],
    ['Pembayaran Idle / Menunggu (PENDING)', `${stats.idleCount} transaksi`, stats.idleTotalIdr],
    ['Pembayaran Gagal / Batal (FAILED)', `${stats.failedCount} transaksi`, stats.failedTotalIdr],
    ['Total Seluruh Transaksi', stats.totalTransactions, `${stats.successRatePct}% sukses`],
  ];

  const sheetEvents: unknown[][] = [
    ['Event', 'Tanggal', 'Status', 'Harga', 'Terisi', 'Kapasitas', 'Waiting', 'Check-in', 'Sukses', 'Idle', 'Gagal', 'Pendapatan'],
    ...summary.map(s => [
      s.title, s.date, s.status, Number(s.price || 0), Number(s.confirmed || 0), Number(s.capacity || 0),
      Number(s.waiting || 0), Number(s.checkedIn || 0), Number(s.paidPayments || 0),
      Number(s.pendingPayments || 0), Number(s.failedPayments || 0), Number(s.revenue || 0),
    ]),
  ];

  const sheetPayments: unknown[][] = [
    ['Order ID', 'Waktu Dibuat', 'Event', 'Nama', 'Email', 'WhatsApp', 'Nominal', 'Mata Uang', 'Status', 'Midtrans', 'Metode', 'Waktu Lunas'],
    ...payments.map(p => [
      p.orderId, p.createdAt, p.eventTitle || p.eventId, p.name, p.email, p.wa,
      Number(p.amount || 0), p.currency, statusLabelId(p.status), p.midtransStatus || '', p.method || '', p.paidAt || '',
    ]),
  ];

  const sheetRegistrations: unknown[][] = [
    ['Waktu Daftar', 'Event', 'Nama', 'Email', 'WhatsApp', 'Posisi', 'Baju', 'Domisili', 'Status', 'Kode Tiket', 'Check-in', 'Petugas', 'Nominal', 'Order ID'],
    ...registrations.map(r => [
      r.registeredAt, r.eventTitle, r.name, r.email, r.wa, r.position, r.shirtSize || '', r.address || '',
      r.status, r.ticketCode, r.checkedInAt || '', r.checkedInBy || '', Number(r.amount || 0), r.orderId || '',
    ]),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0D0D0F" ss:Pattern="Solid"/></Style>
  </Styles>
  ${makeSheet('Statement', sheetStatement)}
  ${makeSheet('Ringkasan Event', sheetEvents)}
  ${makeSheet('Transaksi Pembayaran', sheetPayments)}
  ${makeSheet('Daftar Peserta', sheetRegistrations)}
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  triggerDownload(`pobo-statement-${dateStamp()}.xls`, blob);
}

/** Export crisp 1-click A4 PDF statement report with full payment breakdown using jsPDF + autoTable. */
export async function exportStatementPdf(payload: StatementPayload) {
  const { meta, stats, summary, registrations, payments } = payload;
  const { jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // POBO Obsidian Header Band
  doc.setFillColor(13, 13, 15);
  doc.rect(0, 0, pageW, 74, 'F');
  doc.setFillColor(237, 50, 55);
  doc.rect(0, 74, pageW, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('POBO ARENA — LAPORAN STATEMENT ADMIN', 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 180, 188);
  doc.text(
    `Dicetak: ${new Date().toLocaleString('id-ID')}  |  Periode: ${meta.periodLabel}  |  Event: ${meta.eventLabel}`,
    36,
    54
  );

  // Section 1: Statement Summary Table
  doc.setTextColor(17, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Ringkasan Statement & Status Pembayaran', 36, 102);

  autoTable(doc, {
    startY: 110,
    margin: { left: 36, right: 36 },
    head: [['Indikator', 'Jumlah', 'Nominal / Keterangan']],
    body: [
      ['Total Event (Filter)', String(stats.totalEvents), `Status Event: ${meta.eventStatusLabel}`],
      ['Total Member Terdaftar', String(stats.totalMembers), 'Semua akun member'],
      ['Peserta Terkonfirmasi', String(stats.confirmedCount), `Waiting List: ${stats.waitingCount} · Check-in: ${stats.checkedInCount}`],
      ['Pembayaran Sukses (PAID)', `${stats.paidCount} transaksi`, fmtMoney(stats.paidTotalIdr)],
      ['Pembayaran Idle / Menunggu (PENDING)', `${stats.idleCount} transaksi`, fmtMoney(stats.idleTotalIdr)],
      ['Pembayaran Gagal / Batal (FAILED)', `${stats.failedCount} transaksi`, fmtMoney(stats.failedTotalIdr)],
      ['Total Seluruh Transaksi', `${stats.totalTransactions} transaksi`, `Rasio Sukses: ${stats.successRatePct}%`],
    ],
    headStyles: { fillColor: [13, 13, 15], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [24, 24, 27] },
    alternateRowStyles: { fillColor: [246, 246, 244] },
  });

  const after1 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 280;

  // Section 2: Per-Event Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Ringkasan Per Event', 36, after1 + 24);

  autoTable(doc, {
    startY: after1 + 32,
    margin: { left: 36, right: 36 },
    head: [['Event', 'Tanggal', 'Status', 'Terisi', 'Check-in', 'Sukses/Idle/Gagal', 'Pendapatan']],
    body: summary.length
      ? summary.map(s => [
          s.title,
          s.date,
          s.status,
          `${s.confirmed}/${s.capacity}`,
          `${s.checkedIn}/${s.confirmed}`,
          `${s.paidPayments ?? 0} / ${s.pendingPayments ?? 0} / ${s.failedPayments ?? 0}`,
          fmtMoney(Number(s.revenue || 0), s.currency),
        ])
      : [['Tidak ada event sesuai filter', '-', '-', '-', '-', '-', '-']],
    headStyles: { fillColor: [13, 13, 15], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [24, 24, 27] },
    alternateRowStyles: { fillColor: [246, 246, 244] },
  });

  const after2 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 440;

  // Section 3: Payment Transactions
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`3. Detail Transaksi Pembayaran (${payments.length})`, 36, after2 + 24);

  autoTable(doc, {
    startY: after2 + 32,
    margin: { left: 36, right: 36 },
    head: [['Order ID', 'Tanggal', 'Event', 'Member', 'Status', 'Metode', 'Nominal']],
    body: payments.length
      ? payments.map(p => [
          p.orderId,
          String(p.createdAt || '').slice(0, 16),
          p.eventTitle || p.eventId,
          `${p.name}\n${p.email}`,
          statusLabelId(p.status),
          p.method || '-',
          fmtMoney(Number(p.amount || 0), p.currency),
        ])
      : [['Tidak ada transaksi sesuai filter', '-', '-', '-', '-', '-', '-']],
    headStyles: { fillColor: [209, 35, 40], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [24, 24, 27] },
    alternateRowStyles: { fillColor: [246, 246, 244] },
  });

  const after3 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 580;

  // Section 4: Participants
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`4. Daftar Peserta (${registrations.length})`, 36, after3 + 24);

  autoTable(doc, {
    startY: after3 + 32,
    margin: { left: 36, right: 36 },
    head: [['Nama', 'Kontak', 'Event', 'Posisi / Baju', 'Status', 'Tiket', 'Check-in']],
    body: registrations.length
      ? registrations.map(r => [
          r.name,
          `${r.email}\n${r.wa}`,
          r.eventTitle,
          `${r.position}${r.shirtSize ? ` · ${r.shirtSize}` : ''}`,
          r.status,
          r.ticketCode,
          r.checkedInAt ? String(r.checkedInAt).slice(0, 16) : 'Belum',
        ])
      : [['Tidak ada peserta sesuai filter', '-', '-', '-', '-', '-', '-']],
    headStyles: { fillColor: [13, 13, 15], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [24, 24, 27] },
    alternateRowStyles: { fillColor: [246, 246, 244] },
  });

  doc.save(`pobo-statement-${dateStamp()}.pdf`);
}

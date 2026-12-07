import { AppSettingsRecord, BookingRecord } from '../../config/database.ts';

export function normalizeWhatsappNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function buildBookingConfirmationPayload(
  booking: BookingRecord,
  settings: AppSettingsRecord
): {
  whatsappMessage: string;
  whatsappUrl: string;
  emailSubject: string;
  emailBody: string;
  logText: string;
} {
  const formattedTotal = new Intl.NumberFormat('id-ID').format(booking.total_amount);

  const paxBreakdown = [
    booking.dewasa_count > 0 ? `${booking.dewasa_count} Dewasa` : null,
    booking.anak_count > 0 ? `${booking.anak_count} Anak` : null,
    booking.bayi_count > 0 ? `${booking.bayi_count} Bayi` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const vehicleLine = booking.vehicle_golongan
    ? `Kendaraan: Gol. ${booking.vehicle_golongan} - ${booking.vehicle_label} (${booking.vehicle_load_type || 'Kosong'}${booking.vehicle_plate_number ? `, Nopol ${booking.vehicle_plate_number}` : ''})`
    : null;

  const methodText = booking.payment_method || 'QRIS DANA';
  const proofLine = booking.payment_proof_name
    ? `Bukti Bayar: ${booking.payment_proof_name} (terlampir di sistem)`
    : null;

  const whatsappMessage = [
    `*KONFIRMASI PEMESANAN - ${settings.app_name}*`,
    `Halo ${booking.passenger_name}, pembayaran (${methodText}) Anda telah tercatat dengan bukti bayar.`,
    ``,
    `Kode Pemesanan: *${booking.booking_code}*`,
    `Rute: ${booking.origin_port} -> ${booking.destination_port}`,
    `Kapal: ${booking.ship_name}`,
    `Berangkat: ${booking.departure_date} pukul ${booking.departure_time} WITA`,
    booking.passenger_count > 0
      ? `Penumpang: ${booking.ticket_class} (${paxBreakdown || `${booking.passenger_count} orang`})`
      : 'Penumpang: Tidak ada (Tiket Kendaraan)',
    ...(vehicleLine ? [vehicleLine] : []),
    `Metode Bayar: ${methodText}`,
    ...(proofLine ? [proofLine] : []),
    `Total Terbayar: Rp ${formattedTotal}`,
    ``,
    `Status E-Tiket: *Menunggu penerbitan resmi dari aplikasi reseller*.`,
    `Setelah E-Tiket terbit, Anda dapat mengunduhnya di menu *Cek Tiket* menggunakan Kode Pemesanan *${booking.booking_code}*.`,
    `Kontak Admin (${settings.owner_name}): ${settings.admin_whatsapp_display}`,
  ].join('\n');

  const customerWa = normalizeWhatsappNumber(booking.passenger_whatsapp);
  const whatsappUrl = `https://wa.me/${customerWa}?text=${encodeURIComponent(whatsappMessage)}`;

  const emailSubject = `Konfirmasi Pemesanan Tiket Kapal [${booking.booking_code}] - ${settings.app_name}`;
  const emailBody = [
    `Yth. ${booking.passenger_name},`,
    ``,
    `Pembayaran (${methodText}) Anda untuk pemesanan ${booking.booking_code} telah kami terima dan dicatat.`,
    `Detail Perjalanan:`,
    `- Rute: ${booking.origin_port} -> ${booking.destination_port}`,
    `- Kapal: ${booking.ship_name}`,
    `- Jadwal Berangkat: ${booking.departure_date} ${booking.departure_time} WITA`,
    booking.passenger_count > 0
      ? `- Penumpang: ${booking.ticket_class} (${paxBreakdown || `${booking.passenger_count} orang`})`
      : `- Penumpang: Tidak ada (Khusus Tiket Kendaraan)`,
    ...(vehicleLine ? [`- ${vehicleLine}`] : []),
    `- Total Pembayaran: Rp ${formattedTotal}`,
    ``,
    `Catatan Penerbitan E-Tiket:`,
    `Dokumen E-Tiket resmi diterbitkan secara terpisah oleh tim kami melalui sistem reseller dan tidak dilampirkan otomatis di email konfirmasi ini.`,
    `Gunakan Kode Pemesanan ${booking.booking_code} pada menu Cek Tiket untuk memantau nomor kursi/kabin dan mengunduh E-Tiket resmi Anda.`,
    ``,
    `Hormat kami,`,
    `${settings.owner_name} — ${settings.app_name}`,
    `WhatsApp: ${settings.admin_whatsapp_display}`,
  ].join('\n');

  const logText = `Konfirmasi pemesanan (${booking.booking_code}) disiapkan & dicatat untuk WhatsApp (${booking.passenger_whatsapp}) dan Email (${booking.passenger_email}) tanpa lampiran E-Tiket otomatis.`;

  return {
    whatsappMessage,
    whatsappUrl,
    emailSubject,
    emailBody,
    logText,
  };
}

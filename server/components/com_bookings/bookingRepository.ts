import crypto from 'crypto';
import { RowDataPacket } from 'mysql2/promise';
import { isMysqlConfigured } from '../../config/env.ts';
import {
  BookingRecord,
  TicketClass,
  mysqlExecute,
  mysqlQuery,
  readLocalStore,
  writeLocalStore,
} from '../../config/database.ts';
import { calculateScheduleQuote, getScheduleById } from '../com_schedules/scheduleRepository.ts';
import { addCashLedgerEntry } from '../com_cashbook/cashbookRepository.ts';
import { getPublicAppSettings } from '../com_settings/settingsRepository.ts';
import { buildBookingConfirmationPayload } from '../../modules/mod_notifications/notifier.ts';

function generateBookingCode(): string {
  const now = new Date();
  const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `DBE-${ym}-${rand}`;
}

export async function createBooking(input: {
  routeId: number;
  ticketClass: TicketClass;
  dewasaCount: number;
  anakCount: number;
  bayiCount: number;
  includeVehicle?: boolean;
  vehicleGolongan?: string | null;
  vehicleLoadType?: 'Kosong' | 'Isi' | null;
  vehiclePlateNumber?: string | null;
  passengerName: string;
  passengerIdentityNo: string;
  passengerWhatsapp: string;
  passengerEmail: string;
  passengerNotes?: string;
}): Promise<BookingRecord> {
  const route = await getScheduleById(input.routeId);
  if (!route || route.is_active !== 1) {
    throw new Error('Rute atau jadwal keberangkatan tidak ditemukan.');
  }

  const quote = calculateScheduleQuote(route, {
    ticketClass: input.ticketClass,
    dewasaCount: input.dewasaCount,
    anakCount: input.anakCount,
    bayiCount: input.bayiCount,
    includeVehicle: input.includeVehicle,
    vehicleGolongan: input.vehicleGolongan,
    vehicleLoadType: input.vehicleLoadType,
  });

  if (quote.passengerCount === 0 && !quote.vehicleGolongan) {
    throw new Error('Pilih minimal 1 penumpang atau 1 unit kendaraan.');
  }
  if (quote.vehicleIsNego) {
    throw new Error(
      'Tarif Alat Berat (Golongan VII) berstatus NEGO. Silakan hubungi Admin Mohamad Rinaldi (085299203889) untuk penawaran harga.'
    );
  }
  if (quote.passengerCount > route.seats_available) {
    throw new Error('Kapasitas kursi pada jadwal ini tidak mencukupi.');
  }

  const plate = quote.vehicleGolongan
    ? (input.vehiclePlateNumber || '').trim().toUpperCase() || null
    : null;
  const bookingCode = generateBookingCode();
  const now = new Date().toISOString();

  if (isMysqlConfigured()) {
    const res = await mysqlExecute(
      `INSERT INTO bookings (
        booking_code, route_id, origin_port, destination_port, ship_name,
        departure_date, departure_time, ticket_class,
        dewasa_count, anak_count, bayi_count, passenger_count,
        vehicle_golongan, vehicle_label, vehicle_load_type, vehicle_plate_number, vehicle_price, vehicle_is_nego,
        passenger_name, passenger_identity_no, passenger_whatsapp, passenger_email, passenger_notes,
        unit_price, route_discount_per_pax, subtotal_amount, total_discount, total_amount,
        paid_amount, payment_method, payment_status, reseller_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'QRIS DANA', 'unpaid', 'pending_reseller')`,
      [
        bookingCode,
        route.id,
        route.origin_port,
        route.destination_port,
        route.ship_name,
        route.departure_date,
        route.departure_time,
        quote.ticketClass,
        quote.dewasaCount,
        quote.anakCount,
        quote.bayiCount,
        quote.passengerCount,
        quote.vehicleGolongan,
        quote.vehicleLabel,
        quote.vehicleLoadType,
        plate,
        quote.vehiclePrice,
        quote.vehicleIsNego ? 1 : 0,
        input.passengerName.trim(),
        input.passengerIdentityNo.trim(),
        input.passengerWhatsapp.trim(),
        input.passengerEmail.trim(),
        input.passengerNotes?.trim() || null,
        quote.unitPrice,
        quote.discountPerPax,
        quote.subtotalAmount,
        quote.totalDiscount,
        quote.totalAmount,
      ]
    );
    const created = await getBookingById(res.insertId);
    if (!created) throw new Error('Gagal menyimpan pemesanan.');
    return created;
  }

  const store = readLocalStore();
  const nextId = ++store.counters.bookings;
  const booking: BookingRecord = {
    id: nextId,
    booking_code: bookingCode,
    route_id: route.id,
    origin_port: route.origin_port,
    destination_port: route.destination_port,
    ship_name: route.ship_name,
    departure_date: route.departure_date,
    departure_time: route.departure_time,
    ticket_class: quote.ticketClass,
    dewasa_count: quote.dewasaCount,
    anak_count: quote.anakCount,
    bayi_count: quote.bayiCount,
    passenger_count: quote.passengerCount,
    vehicle_golongan: quote.vehicleGolongan,
    vehicle_label: quote.vehicleLabel,
    vehicle_load_type: quote.vehicleLoadType,
    vehicle_plate_number: plate,
    vehicle_price: quote.vehiclePrice,
    vehicle_is_nego: quote.vehicleIsNego ? 1 : 0,
    passenger_name: input.passengerName.trim(),
    passenger_identity_no: input.passengerIdentityNo.trim(),
    passenger_whatsapp: input.passengerWhatsapp.trim(),
    passenger_email: input.passengerEmail.trim(),
    passenger_notes: input.passengerNotes?.trim() || null,
    unit_price: quote.unitPrice,
    route_discount_per_pax: quote.discountPerPax,
    subtotal_amount: quote.subtotalAmount,
    total_discount: quote.totalDiscount,
    total_amount: quote.totalAmount,
    paid_amount: 0,
    payment_method: 'QRIS DANA',
    payment_reference: null,
    payment_proof_path: null,
    payment_proof_name: null,
    payment_proof_uploaded_at: null,
    payment_status: 'unpaid',
    paid_at: null,
    confirmation_wa_sent: 0,
    confirmation_email_sent: 0,
    confirmation_log: null,
    reseller_status: 'pending_reseller',
    reseller_booking_code: null,
    seat_cabin_number: null,
    eticket_file_path: null,
    eticket_original_name: null,
    eticket_uploaded_at: null,
    created_at: now,
    updated_at: now,
  };
  store.bookings.push(booking);
  writeLocalStore(store);
  return booking;
}

export async function getBookingById(id: number): Promise<BookingRecord | null> {
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM bookings WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? (rows[0] as unknown as BookingRecord) : null;
  }
  return readLocalStore().bookings.find((b) => b.id === id) || null;
}

export async function getBookingByCode(bookingCode: string): Promise<BookingRecord | null> {
  const cleanCode = bookingCode.trim().toUpperCase();
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM bookings WHERE booking_code = ? LIMIT 1',
      [cleanCode]
    );
    return rows.length > 0 ? (rows[0] as unknown as BookingRecord) : null;
  }
  return (
    readLocalStore().bookings.find((b) => b.booking_code.toUpperCase() === cleanCode) || null
  );
}

export async function verifyQrisDanaPayment(
  bookingCode: string,
  options?: {
    paymentReference?: string;
    paymentMethod?: 'QRIS DANA' | 'Transfer Nomor DANA';
    proofStoredFileName?: string | null;
    proofOriginalFileName?: string | null;
  }
): Promise<{
  booking: BookingRecord;
  confirmation: ReturnType<typeof buildBookingConfirmationPayload>;
}> {
  const existing = await getBookingByCode(bookingCode);
  if (!existing) {
    throw new Error('Kode pemesanan tidak ditemukan.');
  }

  const settings = await getPublicAppSettings();
  const methodLabel: 'QRIS DANA' | 'Transfer Nomor DANA' =
    options?.paymentMethod === 'Transfer Nomor DANA' ? 'Transfer Nomor DANA' : 'QRIS DANA';
  const refPrefix = methodLabel === 'Transfer Nomor DANA' ? 'DANA-HP' : 'DANA-QRIS';
  const ref =
    options?.paymentReference?.trim() ||
    existing.payment_reference ||
    `${refPrefix}-${Date.now().toString().slice(-6)}`;
  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const proofPath = options?.proofStoredFileName || existing.payment_proof_path || null;
  const proofName = options?.proofOriginalFileName || existing.payment_proof_name || null;
  const proofUploadedAt = options?.proofStoredFileName
    ? nowIso
    : existing.payment_proof_uploaded_at || null;

  const previewRecord: BookingRecord = {
    ...existing,
    payment_method: methodLabel,
    payment_reference: ref,
    payment_proof_path: proofPath,
    payment_proof_name: proofName,
    payment_proof_uploaded_at: proofUploadedAt,
  };
  const confirmation = buildBookingConfirmationPayload(previewRecord, settings);

  if (existing.payment_status !== 'paid') {
    if (isMysqlConfigured()) {
      const mysqlNow = nowIso.slice(0, 19).replace('T', ' ');
      const mysqlProofAt = proofUploadedAt
        ? proofUploadedAt.slice(0, 19).replace('T', ' ')
        : null;
      await mysqlExecute(
        `UPDATE bookings SET
          payment_status = 'paid',
          paid_amount = total_amount,
          payment_method = ?,
          payment_reference = ?,
          payment_proof_path = ?,
          payment_proof_name = ?,
          payment_proof_uploaded_at = ?,
          paid_at = ?,
          confirmation_wa_sent = 1,
          confirmation_email_sent = 1,
          confirmation_log = ?
        WHERE id = ?`,
        [
          methodLabel,
          ref,
          proofPath,
          proofName,
          mysqlProofAt,
          mysqlNow,
          confirmation.logText,
          existing.id,
        ]
      );
      await mysqlExecute(
        'UPDATE routes_schedules SET seats_available = GREATEST(seats_available - ?, 0) WHERE id = ?',
        [existing.passenger_count, existing.route_id]
      );
    } else {
      const store = readLocalStore();
      const target = store.bookings.find((b) => b.id === existing.id);
      if (target) {
        target.payment_status = 'paid';
        target.paid_amount = target.total_amount;
        target.payment_method = methodLabel;
        target.payment_reference = ref;
        target.payment_proof_path = proofPath;
        target.payment_proof_name = proofName;
        target.payment_proof_uploaded_at = proofUploadedAt;
        target.paid_at = nowIso;
        target.confirmation_wa_sent = 1;
        target.confirmation_email_sent = 1;
        target.confirmation_log = confirmation.logText;
        target.updated_at = nowIso;
      }
      const route = store.routes_schedules.find((r) => r.id === existing.route_id);
      if (route) {
        route.seats_available = Math.max(0, route.seats_available - existing.passenger_count);
      }
      writeLocalStore(store);
    }

    const vehicleDesc = existing.vehicle_golongan
      ? ` + Kendaraan ${existing.vehicle_golongan} (${existing.vehicle_load_type})`
      : '';

    const paxOrVehicleSummary =
      existing.passenger_count > 0
        ? `${existing.passenger_count} pax ${existing.ticket_class}${vehicleDesc}`
        : `Khusus Kendaraan ${existing.vehicle_golongan || ''} (${existing.vehicle_load_type || 'Kosong'})`;

    await addCashLedgerEntry({
      entry_date: todayIso,
      entry_type: 'income',
      category: 'Penjualan Tiket',
      description: `${methodLabel} ${existing.booking_code} (${existing.origin_port}-${existing.destination_port}, ${paxOrVehicleSummary})`,
      amount: existing.total_amount,
      related_booking_code: existing.booking_code,
      payment_channel: methodLabel,
      created_by: 'Sistem Otomatis',
    });
  } else if (options?.proofStoredFileName) {
    if (isMysqlConfigured()) {
      const mysqlProofAt = nowIso.slice(0, 19).replace('T', ' ');
      await mysqlExecute(
        `UPDATE bookings SET payment_proof_path = ?, payment_proof_name = ?, payment_proof_uploaded_at = ? WHERE id = ?`,
        [proofPath, proofName, mysqlProofAt, existing.id]
      );
    } else {
      const store = readLocalStore();
      const target = store.bookings.find((b) => b.id === existing.id);
      if (target) {
        target.payment_proof_path = proofPath;
        target.payment_proof_name = proofName;
        target.payment_proof_uploaded_at = proofUploadedAt;
        target.updated_at = nowIso;
        writeLocalStore(store);
      }
    }
  }

  const updated = (await getBookingById(existing.id)) || previewRecord;
  return {
    booking: updated,
    confirmation: buildBookingConfirmationPayload(updated, settings),
  };
}

export async function listBookingsForAdmin(): Promise<BookingRecord[]> {
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM bookings ORDER BY id DESC LIMIT 200'
    );
    return rows as unknown as BookingRecord[];
  }
  return [...readLocalStore().bookings].sort((a, b) => b.id - a.id);
}

export async function issueResellerEticket(input: {
  bookingId: number;
  resellerBookingCode: string;
  seatCabinNumber: string;
  storedFileName: string;
  originalFileName: string;
}): Promise<BookingRecord> {
  const existing = await getBookingById(input.bookingId);
  if (!existing) {
    throw new Error('Pemesanan tidak ditemukan.');
  }

  const nowIso = new Date().toISOString();

  if (isMysqlConfigured()) {
    const mysqlNow = nowIso.slice(0, 19).replace('T', ' ');
    await mysqlExecute(
      `UPDATE bookings SET
        reseller_status = 'issued',
        reseller_booking_code = ?,
        seat_cabin_number = ?,
        eticket_file_path = ?,
        eticket_original_name = ?,
        eticket_uploaded_at = ?
      WHERE id = ?`,
      [
        input.resellerBookingCode.trim(),
        input.seatCabinNumber.trim(),
        input.storedFileName,
        input.originalFileName,
        mysqlNow,
        input.bookingId,
      ]
    );
    const updated = await getBookingById(input.bookingId);
    if (!updated) throw new Error('Gagal memperbarui E-Tiket.');
    return updated;
  }

  const store = readLocalStore();
  const target = store.bookings.find((b) => b.id === input.bookingId);
  if (!target) throw new Error('Pemesanan tidak ditemukan.');
  target.reseller_status = 'issued';
  target.reseller_booking_code = input.resellerBookingCode.trim();
  target.seat_cabin_number = input.seatCabinNumber.trim();
  target.eticket_file_path = input.storedFileName;
  target.eticket_original_name = input.originalFileName;
  target.eticket_uploaded_at = nowIso;
  target.updated_at = nowIso;
  writeLocalStore(store);
  return target;
}

import fs from 'fs';
import path from 'path';
import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { DATA_DIR, ENV, isMysqlConfigured } from './env.ts';
import {
  DLU_DONGGALA_BALIKPAPAN_PASSENGERS,
  DLU_DONGGALA_BALIKPAPAN_VEHICLES,
  DLU_DONGGALA_SURABAYA_PASSENGERS,
  DLU_DONGGALA_SURABAYA_VEHICLES,
  PassengerClassName,
  PassengerTariffMap,
  VehicleTariffItem,
  buildDerivedPassengerTariffs,
  buildDerivedVehicleTariffs,
} from './tariffs.ts';

export interface AppSettingsRecord {
  id: number;
  app_name: string;
  tagline: string;
  operational_region: string;
  owner_name: string;
  admin_whatsapp: string;
  admin_whatsapp_display: string;
  admin_email: string;
  qris_merchant_name: string;
  qris_nmid: string;
  qris_dana_number: string;
  qris_payload_string: string;
  qris_image_url: string | null;
  promo_banner_text: string;
  hero_title: string;
  hero_description: string;
  owner_photo_url: string | null;
  owner_role: string;
  owner_bio: string;
  footer_address: string;
  footer_note: string;
  updated_at: string;
}

export interface AdminCredentialRecord {
  id: number;
  pin_hash: string;
  pin_salt: string;
  updated_at: string;
}

export type TicketClass = PassengerClassName;

export interface RouteScheduleRecord {
  id: number;
  origin_port: string;
  destination_port: string;
  ship_name: string;
  operator_name: string;
  departure_date: string;
  departure_time: string;
  arrival_estimate: string;
  price_ekonomi: number;
  price_bisnis: number;
  price_vip: number;
  passenger_tariffs: PassengerTariffMap;
  vehicle_tariffs: VehicleTariffItem[];
  route_discount_amount: number;
  route_discount_label: string | null;
  seats_available: number;
  source_provider: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface BookingRecord {
  id: number;
  booking_code: string;
  route_id: number;
  origin_port: string;
  destination_port: string;
  ship_name: string;
  departure_date: string;
  departure_time: string;
  ticket_class: string;
  dewasa_count: number;
  anak_count: number;
  bayi_count: number;
  passenger_count: number;
  vehicle_golongan: string | null;
  vehicle_label: string | null;
  vehicle_load_type: 'Kosong' | 'Isi' | null;
  vehicle_plate_number: string | null;
  vehicle_price: number;
  vehicle_is_nego: number;
  passenger_name: string;
  passenger_identity_no: string;
  passenger_whatsapp: string;
  passenger_email: string;
  passenger_notes: string | null;
  unit_price: number;
  route_discount_per_pax: number;
  subtotal_amount: number;
  total_discount: number;
  total_amount: number;
  paid_amount: number;
  payment_method: string;
  payment_reference: string | null;
  payment_proof_path?: string | null;
  payment_proof_name?: string | null;
  payment_proof_uploaded_at?: string | null;
  payment_status: 'unpaid' | 'pending_verification' | 'paid';
  paid_at: string | null;
  confirmation_wa_sent: number;
  confirmation_email_sent: number;
  confirmation_log: string | null;
  reseller_status: 'pending_reseller' | 'issued';
  reseller_booking_code: string | null;
  seat_cabin_number: string | null;
  eticket_file_path: string | null;
  eticket_original_name: string | null;
  eticket_uploaded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CashLedgerRecord {
  id: number;
  entry_date: string;
  entry_type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
  related_booking_code: string | null;
  payment_channel: string;
  created_by: string;
  created_at: string;
}

export interface SyncLogRecord {
  id: number;
  source_name: string;
  source_url: string;
  status: 'success' | 'fallback' | 'error';
  parsed_count: number;
  summary_message: string;
  synced_at: string;
}

export interface LocalDatabaseStore {
  app_settings: AppSettingsRecord;
  admin_credentials: AdminCredentialRecord | null;
  routes_schedules: RouteScheduleRecord[];
  bookings: BookingRecord[];
  cash_ledger: CashLedgerRecord[];
  sync_logs: SyncLogRecord[];
  counters: {
    routes: number;
    bookings: number;
    cash_ledger: number;
    sync_logs: number;
  };
}

const LOCAL_DB_FILE = path.resolve(DATA_DIR, 'donggala_bahari_store.json');

function addDaysIso(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function resolveRouteTariffs(route: {
  origin_port: string;
  destination_port: string;
  price_ekonomi: number;
  price_bisnis: number;
  price_vip: number;
}): { passenger_tariffs: PassengerTariffMap; vehicle_tariffs: VehicleTariffItem[] } {
  const orig = route.origin_port.toLowerCase();
  const dest = route.destination_port.toLowerCase();

  if (orig.includes('donggala') && dest.includes('surabaya')) {
    return {
      passenger_tariffs: DLU_DONGGALA_SURABAYA_PASSENGERS,
      vehicle_tariffs: DLU_DONGGALA_SURABAYA_VEHICLES,
    };
  }
  if (orig.includes('donggala') && dest.includes('balikpapan')) {
    return {
      passenger_tariffs: DLU_DONGGALA_BALIKPAPAN_PASSENGERS,
      vehicle_tariffs: DLU_DONGGALA_BALIKPAPAN_VEHICLES,
    };
  }
  return {
    passenger_tariffs: buildDerivedPassengerTariffs(
      route.price_ekonomi,
      route.price_bisnis,
      route.price_vip
    ),
    vehicle_tariffs: buildDerivedVehicleTariffs(route.price_ekonomi),
  };
}

function createInitialStore(): LocalDatabaseStore {
  const now = new Date().toISOString();
  return {
    app_settings: {
      id: 1,
      app_name: 'Donggala Bahari Express',
      tagline:
        'Layanan Pemesanan Tiket Penumpang & Kendaraan Kapal Laut Resmi Sulawesi Tengah',
      operational_region: 'Kabupaten Donggala & Sulawesi Tengah (Donggala, Pantoloan/Palu, Wani)',
      owner_name: 'Mohamad Rinaldi',
      admin_whatsapp: '6285299203889',
      admin_whatsapp_display: '085299203889',
      admin_email: 'admin@donggalabahari.id',
      qris_merchant_name: 'DONGGALA BAHARI EXPRESS - MOHAMAD RINALDI',
      qris_nmid: 'ID1026384920194',
      qris_dana_number: '085299203889',
      qris_payload_string:
        '00020101021126610014ID.CO.DANA.WWW011893600915308529920388902152026000012345670303UMI51440014ID.CO.QRIS.WWW0215ID10263849201940303UMI5204472253033605802ID5925DONGGALA BAHARI EXPRESS6008DONGGALA6105943516304A1B2',
      qris_image_url: null,
      promo_banner_text:
        'Tarif resmi KM. Dharma Kencana V (Penumpang 9 Kelas & Kendaraan Gol. II.A - VII) — Donggala, Pantoloan/Palu & Wani',
      hero_title: 'Tiket Kapal Laut Resmi dari Donggala, Pantoloan & Wani',
      hero_description:
        'Layanan Pemesanan Tiket Kapal Laut Resmi & Cepat Sulawesi Tengah. Cek tarif resmi 9 kelas penumpang (Dewasa, Anak, Bayi) dan 12 golongan kendaraan (Gol. II.A s/d VII Kosong & Isi), bayar instan via QRIS DANA, lalu pantau penerbitan E-Tiket resmi Anda.',
      owner_photo_url: null,
      owner_role: 'Pemilik & Pengelola Resmi',
      owner_bio:
        'Melayani pemesanan resmi tiket penumpang dan kendaraan jalur laut Sulawesi Tengah secara cepat, transparan, dan terpercaya hingga E-Tiket resmi terbit.',
      footer_address: 'Jl. Pelabuhan Donggala No. 12, Kab. Donggala, Sulawesi Tengah',
      footer_note:
        'Layanan resmi pemesanan tiket penumpang & kendaraan kapal laut wilayah Sulawesi Tengah.',
      updated_at: now,
    },
    admin_credentials: null,
    routes_schedules: [
      {
        id: 1,
        origin_port: 'Donggala',
        destination_port: 'Balikpapan',
        ship_name: 'KM. Dharma Kencana V',
        operator_name: 'PT. Dharma Lautan Utama',
        departure_date: addDaysIso(2),
        departure_time: '14:00',
        arrival_estimate: '16 Jam (Tiba 06:00 WITA)',
        price_ekonomi: 335000,
        price_bisnis: 435000,
        price_vip: 1010000,
        passenger_tariffs: DLU_DONGGALA_BALIKPAPAN_PASSENGERS,
        vehicle_tariffs: DLU_DONGGALA_BALIKPAPAN_VEHICLES,
        route_discount_amount: 0,
        route_discount_label: 'Tarif Resmi DLU Update 01 Okt 2026',
        seats_available: 140,
        source_provider: 'dlu_official',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        origin_port: 'Donggala',
        destination_port: 'Surabaya',
        ship_name: 'KM. Dharma Kencana V',
        operator_name: 'PT. Dharma Lautan Utama',
        departure_date: addDaysIso(4),
        departure_time: '12:00',
        arrival_estimate: '36 Jam (Via Balikpapan)',
        price_ekonomi: 785000,
        price_bisnis: 1015000,
        price_vip: 2360000,
        passenger_tariffs: DLU_DONGGALA_SURABAYA_PASSENGERS,
        vehicle_tariffs: DLU_DONGGALA_SURABAYA_VEHICLES,
        route_discount_amount: 0,
        route_discount_label: 'Tarif Resmi DLU Update 01 Okt 2026',
        seats_available: 120,
        source_provider: 'dlu_official',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        origin_port: 'Pantoloan/Palu',
        destination_port: 'Balikpapan',
        ship_name: 'KM. Lambelu',
        operator_name: 'PELNI / Mitra Reseller',
        departure_date: addDaysIso(3),
        departure_time: '16:30',
        arrival_estimate: '15 Jam (Tiba 07:30 WITA)',
        price_ekonomi: 295000,
        price_bisnis: 425000,
        price_vip: 590000,
        passenger_tariffs: buildDerivedPassengerTariffs(295000, 425000, 590000),
        vehicle_tariffs: buildDerivedVehicleTariffs(295000),
        route_discount_amount: 15000,
        route_discount_label: 'Potongan Langsung Pantoloan',
        seats_available: 110,
        source_provider: 'darmawisata_monitor',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: 4,
        origin_port: 'Donggala',
        destination_port: 'Samarinda',
        ship_name: 'KM. Kirana IX',
        operator_name: 'PT. Dharma Lautan Utama',
        departure_date: addDaysIso(5),
        departure_time: '11:00',
        arrival_estimate: '19 Jam (Tiba 06:00 WITA)',
        price_ekonomi: 340000,
        price_bisnis: 480000,
        price_vip: 660000,
        passenger_tariffs: buildDerivedPassengerTariffs(340000, 480000, 660000),
        vehicle_tariffs: buildDerivedVehicleTariffs(340000),
        route_discount_amount: 20000,
        route_discount_label: 'Promo Rute Langsung Samarinda',
        seats_available: 84,
        source_provider: 'dlu_monitor',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: 5,
        origin_port: 'Pantoloan/Palu',
        destination_port: 'Tarakan',
        ship_name: 'KM. Bukit Siguntang',
        operator_name: 'PELNI / Mitra Reseller',
        departure_date: addDaysIso(6),
        departure_time: '19:00',
        arrival_estimate: '22 Jam (Tiba 17:00 WITA)',
        price_ekonomi: 385000,
        price_bisnis: 520000,
        price_vip: 710000,
        passenger_tariffs: buildDerivedPassengerTariffs(385000, 520000, 710000),
        vehicle_tariffs: buildDerivedVehicleTariffs(385000),
        route_discount_amount: 20000,
        route_discount_label: 'Hemat Rute Kalimantan Utara',
        seats_available: 72,
        source_provider: 'darmawisata_monitor',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: 6,
        origin_port: 'Wani',
        destination_port: 'Tolitoli',
        ship_name: 'KM. Sabuk Nusantara 89',
        operator_name: 'Perintis Bahari Sulteng',
        departure_date: addDaysIso(1),
        departure_time: '08:30',
        arrival_estimate: '10 Jam (Tiba 18:30 WITA)',
        price_ekonomi: 165000,
        price_bisnis: 240000,
        price_vip: 340000,
        passenger_tariffs: buildDerivedPassengerTariffs(165000, 240000, 340000),
        vehicle_tariffs: buildDerivedVehicleTariffs(165000),
        route_discount_amount: 10000,
        route_discount_label: 'Subsidi Jalur Pesisir Sulteng',
        seats_available: 130,
        source_provider: 'manual',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      {
        id: 7,
        origin_port: 'Donggala',
        destination_port: 'Parepare',
        ship_name: 'KM. Dharma Ferry VII',
        operator_name: 'PT. Dharma Lautan Utama',
        departure_date: addDaysIso(7),
        departure_time: '13:00',
        arrival_estimate: '21 Jam (Tiba 10:00 WITA)',
        price_ekonomi: 330000,
        price_bisnis: 465000,
        price_vip: 640000,
        passenger_tariffs: buildDerivedPassengerTariffs(330000, 465000, 640000),
        vehicle_tariffs: buildDerivedVehicleTariffs(330000),
        route_discount_amount: 15000,
        route_discount_label: 'Diskon Rute Sulawesi Selatan',
        seats_available: 90,
        source_provider: 'dlu_monitor',
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
    ],
    bookings: [
      {
        id: 1,
        booking_code: 'DBE-2612-001',
        route_id: 1,
        origin_port: 'Donggala',
        destination_port: 'Balikpapan',
        ship_name: 'KM. Dharma Kencana V',
        departure_date: addDaysIso(2),
        departure_time: '14:00',
        ticket_class: 'Kelas 2',
        dewasa_count: 2,
        anak_count: 0,
        bayi_count: 0,
        passenger_count: 2,
        vehicle_golongan: 'II.A',
        vehicle_label: 'Sepeda Motor (Di Bawah 250cc)',
        vehicle_load_type: 'Kosong',
        vehicle_plate_number: 'DN 4521 PA',
        vehicle_price: 356200,
        vehicle_is_nego: 0,
        passenger_name: 'Rahmat Hidayat',
        passenger_identity_no: '7203081504910002',
        passenger_whatsapp: '085241008812',
        passenger_email: 'rahmat.hidayat@example.id',
        passenger_notes: 'Kabin berdekatan + 1 motor matic',
        unit_price: 435000,
        route_discount_per_pax: 0,
        subtotal_amount: 1226200,
        total_discount: 0,
        total_amount: 1226200,
        paid_amount: 1226200,
        payment_method: 'QRIS DANA',
        payment_reference: 'DANA-QR-992014',
        payment_status: 'paid',
        paid_at: now,
        confirmation_wa_sent: 1,
        confirmation_email_sent: 1,
        confirmation_log: 'Konfirmasi pemesanan terkirim ke WhatsApp 085241008812 & email.',
        reseller_status: 'pending_reseller',
        reseller_booking_code: null,
        seat_cabin_number: null,
        eticket_file_path: null,
        eticket_original_name: null,
        eticket_uploaded_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        booking_code: 'DBE-2612-002',
        route_id: 3,
        origin_port: 'Pantoloan/Palu',
        destination_port: 'Balikpapan',
        ship_name: 'KM. Lambelu',
        departure_date: addDaysIso(3),
        departure_time: '16:30',
        ticket_class: 'Ekonomi',
        dewasa_count: 1,
        anak_count: 0,
        bayi_count: 0,
        passenger_count: 1,
        vehicle_golongan: null,
        vehicle_label: null,
        vehicle_load_type: null,
        vehicle_plate_number: null,
        vehicle_price: 0,
        vehicle_is_nego: 0,
        passenger_name: 'Siti Nurhaliza',
        passenger_identity_no: '7271025208950004',
        passenger_whatsapp: '081341229900',
        passenger_email: 'siti.nurhaliza@example.id',
        passenger_notes: null,
        unit_price: 295000,
        route_discount_per_pax: 15000,
        subtotal_amount: 295000,
        total_discount: 15000,
        total_amount: 280000,
        paid_amount: 0,
        payment_method: 'QRIS DANA',
        payment_reference: null,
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
      },
    ],
    cash_ledger: [
      {
        id: 1,
        entry_date: addDaysIso(0),
        entry_type: 'income',
        category: 'Penjualan Tiket',
        description:
          'Pembayaran QRIS DANA Tiket DBE-2612-001 (Donggala - Balikpapan, 2 Dewasa Kelas 2 + Motor II.A)',
        amount: 1226200,
        related_booking_code: 'DBE-2612-001',
        payment_channel: 'QRIS DANA',
        created_by: 'Sistem Otomatis',
        created_at: now,
      },
      {
        id: 2,
        entry_date: addDaysIso(0),
        entry_type: 'expense',
        category: 'Setor Reseller Tiket',
        description: 'Deposit saldo tiket mitra reseller DLU/PELNI',
        amount: 560000,
        related_booking_code: 'DBE-2612-001',
        payment_channel: 'Transfer DANA',
        created_by: 'Mohamad Rinaldi',
        created_at: now,
      },
    ],
    sync_logs: [
      {
        id: 1,
        source_name: 'PT. Dharma Lautan Utama (KM. Dharma Kencana V)',
        source_url: 'https://dlu.co.id/',
        status: 'success',
        parsed_count: 7,
        summary_message:
          'Daftar tarif resmi penumpang 9 kelas (Dewasa, Anak, Bayi) & kendaraan Gol. II.A - VII update 01 Okt 2026 aktif.',
        synced_at: now,
      },
    ],
    counters: {
      routes: 7,
      bookings: 2,
      cash_ledger: 2,
      sync_logs: 1,
    },
  };
}

function migrateStoreIfNeeded(store: LocalDatabaseStore): boolean {
  let changed = false;
  const now = new Date().toISOString();

  // Pastikan Donggala - Balikpapan memakai tarif resmi DLU 01 Okt 2026
  const bpn = store.routes_schedules.find(
    (r) =>
      r.origin_port.toLowerCase().includes('donggala') &&
      r.destination_port.toLowerCase().includes('balikpapan')
  );
  if (bpn && (!bpn.passenger_tariffs || !bpn.vehicle_tariffs || bpn.price_ekonomi !== 335000)) {
    bpn.ship_name = 'KM. Dharma Kencana V';
    bpn.operator_name = 'PT. Dharma Lautan Utama';
    bpn.price_ekonomi = 335000;
    bpn.price_bisnis = 435000;
    bpn.price_vip = 1010000;
    bpn.passenger_tariffs = DLU_DONGGALA_BALIKPAPAN_PASSENGERS;
    bpn.vehicle_tariffs = DLU_DONGGALA_BALIKPAPAN_VEHICLES;
    bpn.route_discount_amount = 0;
    bpn.route_discount_label = 'Tarif Resmi DLU Update 01 Okt 2026';
    changed = true;
  }

  // Pastikan Donggala - Surabaya tersedia sesuai tabel resmi
  const hasSby = store.routes_schedules.some(
    (r) =>
      r.origin_port.toLowerCase().includes('donggala') &&
      r.destination_port.toLowerCase().includes('surabaya')
  );
  if (!hasSby) {
    const nextId = ++store.counters.routes;
    store.routes_schedules.splice(1, 0, {
      id: nextId,
      origin_port: 'Donggala',
      destination_port: 'Surabaya',
      ship_name: 'KM. Dharma Kencana V',
      operator_name: 'PT. Dharma Lautan Utama',
      departure_date: addDaysIso(4),
      departure_time: '12:00',
      arrival_estimate: '36 Jam (Via Balikpapan)',
      price_ekonomi: 785000,
      price_bisnis: 1015000,
      price_vip: 2360000,
      passenger_tariffs: DLU_DONGGALA_SURABAYA_PASSENGERS,
      vehicle_tariffs: DLU_DONGGALA_SURABAYA_VEHICLES,
      route_discount_amount: 0,
      route_discount_label: 'Tarif Resmi DLU Update 01 Okt 2026',
      seats_available: 120,
      source_provider: 'dlu_official',
      is_active: 1,
      created_at: now,
      updated_at: now,
    });
    changed = true;
  }

  // Pastikan setiap rute memiliki passenger_tariffs & vehicle_tariffs
  for (const r of store.routes_schedules) {
    if (!r.passenger_tariffs || !r.vehicle_tariffs) {
      const resolved = resolveRouteTariffs(r);
      r.passenger_tariffs = resolved.passenger_tariffs;
      r.vehicle_tariffs = resolved.vehicle_tariffs;
      changed = true;
    }
  }

  // Pastikan booking lama memiliki field umur & kendaraan
  for (const b of store.bookings) {
    if (typeof b.dewasa_count !== 'number') {
      b.dewasa_count = b.passenger_count || 1;
      b.anak_count = 0;
      b.bayi_count = 0;
      b.vehicle_golongan = null;
      b.vehicle_label = null;
      b.vehicle_load_type = null;
      b.vehicle_plate_number = null;
      b.vehicle_price = 0;
      b.vehicle_is_nego = 0;
      changed = true;
    }
    if (typeof b.payment_proof_path === 'undefined') {
      b.payment_proof_path = null;
      b.payment_proof_name = null;
      b.payment_proof_uploaded_at = null;
      changed = true;
    }
  }

  // Pastikan app_settings memiliki field profil pemilik, hero, dan footer
  const s = store.app_settings;
  if (typeof s.hero_title !== 'string') {
    s.hero_title = 'Tiket Kapal Laut Resmi dari Donggala, Pantoloan & Wani';
    changed = true;
  }
  if (typeof s.hero_description !== 'string') {
    s.hero_description =
      'Layanan Pemesanan Tiket Kapal Laut Resmi & Cepat Sulawesi Tengah. Cek tarif resmi 9 kelas penumpang (Dewasa, Anak, Bayi) dan 12 golongan kendaraan (Gol. II.A s/d VII Kosong & Isi), bayar instan via QRIS DANA, lalu pantau penerbitan E-Tiket resmi Anda.';
    changed = true;
  }
  if (typeof s.owner_photo_url === 'undefined') {
    s.owner_photo_url = null;
    changed = true;
  }
  if (typeof s.owner_role !== 'string') {
    s.owner_role = 'Pemilik & Pengelola Resmi';
    changed = true;
  }
  if (typeof s.owner_bio !== 'string') {
    s.owner_bio =
      'Melayani pemesanan resmi tiket penumpang dan kendaraan jalur laut Sulawesi Tengah secara cepat, transparan, dan terpercaya hingga E-Tiket resmi terbit.';
    changed = true;
  }
  if (typeof s.footer_address !== 'string') {
    s.footer_address = 'Jl. Pelabuhan Donggala No. 12, Kab. Donggala, Sulawesi Tengah';
    changed = true;
  }
  if (typeof s.footer_note !== 'string') {
    s.footer_note =
      'Layanan resmi pemesanan tiket penumpang & kendaraan kapal laut wilayah Sulawesi Tengah.';
    changed = true;
  }

  return changed;
}

let mysqlPool: Pool | null = null;

export function getMysqlPool(): Pool | null {
  if (!isMysqlConfigured()) return null;
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      host: ENV.MYSQL_HOST,
      port: ENV.MYSQL_PORT,
      user: ENV.MYSQL_USER,
      password: ENV.MYSQL_PASSWORD,
      database: ENV.MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true,
    });
  }
  return mysqlPool;
}

export type SqlParam = string | number | boolean | null | Date | Buffer;

export async function mysqlQuery<T extends RowDataPacket[]>(
  sql: string,
  params: SqlParam[] = []
): Promise<T> {
  const pool = getMysqlPool();
  if (!pool) {
    throw new Error('MySQL tidak terkonfigurasi.');
  }
  const [rows] = await pool.execute<T>(sql, params);
  return rows;
}

export async function mysqlExecute(
  sql: string,
  params: SqlParam[] = []
): Promise<ResultSetHeader> {
  const pool = getMysqlPool();
  if (!pool) {
    throw new Error('MySQL tidak terkonfigurasi.');
  }
  const [result] = await pool.execute<ResultSetHeader>(sql, params);
  return result;
}

let cachedStore: LocalDatabaseStore | null = null;

export function readLocalStore(): LocalDatabaseStore {
  if (cachedStore) return cachedStore;
  if (fs.existsSync(LOCAL_DB_FILE)) {
    try {
      const raw = fs.readFileSync(LOCAL_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as LocalDatabaseStore;
      if (migrateStoreIfNeeded(parsed)) {
        writeLocalStore(parsed);
      } else {
        cachedStore = parsed;
      }
      return cachedStore!;
    } catch {
      cachedStore = createInitialStore();
      writeLocalStore(cachedStore);
      return cachedStore;
    }
  }
  cachedStore = createInitialStore();
  writeLocalStore(cachedStore);
  return cachedStore;
}

export function writeLocalStore(store: LocalDatabaseStore): void {
  cachedStore = store;
  const tmpFile = `${LOCAL_DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, LOCAL_DB_FILE);
}

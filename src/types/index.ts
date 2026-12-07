export const PASSENGER_CLASSES = [
  'Ekonomi',
  'Ekonomi Duduk',
  'Ekonomi Tidur',
  'Kelas 3 / Cabin',
  'Kelas 3 (Sea View)',
  'Kelas 2',
  'Kelas 2 (Sea View)',
  'Kelas 1',
  'VIP',
] as const;

export type TicketClass = (typeof PASSENGER_CLASSES)[number];

export interface PassengerAgePrice {
  dewasa: number;
  anak: number;
  bayi: number;
}

export type PassengerTariffMap = Record<TicketClass, PassengerAgePrice>;

export interface VehicleTariffItem {
  golongan: string;
  label: string;
  price_kosong: number | null;
  price_isi: number | null;
  is_nego?: boolean;
}

export type AppViewTab = 'booking' | 'schedules' | 'checker' | 'poster' | 'admin';

export interface BookingSelectionOptions {
  bookingMode?: 'passenger' | 'vehicle' | 'both';
  ticketClass?: TicketClass;
  vehicleGolongan?: string;
  vehicleLoadType?: 'Kosong' | 'Isi';
}

export interface BookingSelectionRequest extends BookingSelectionOptions {
  nonce: number;
  routeId: number;
}

export interface AppSettings {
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

export interface RouteSchedule {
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
}

export interface Booking {
  id: number;
  booking_code: string;
  route_id: number;
  origin_port: string;
  destination_port: string;
  ship_name: string;
  departure_date: string;
  departure_time: string;
  ticket_class: TicketClass;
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
}

export interface BookingConfirmation {
  whatsappMessage: string;
  whatsappUrl: string;
  emailSubject: string;
  emailBody: string;
  logText: string;
}

export interface CashLedgerEntry {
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

export interface CashSummary {
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  pendingReceivables: number;
  paidBookingsCount: number;
  unpaidBookingsCount: number;
}

export interface SyncLog {
  id: number;
  source_name: string;
  source_url: string;
  status: 'success' | 'fallback' | 'error';
  parsed_count: number;
  summary_message: string;
  synced_at: string;
}

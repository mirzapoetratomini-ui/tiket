-- Skema Database MySQL: Donggala Bahari Express
-- Mendukung 9 Kelas Penumpang (Dewasa, Anak, Bayi) + 12 Golongan Kendaraan (Kosong / Isi)

CREATE DATABASE IF NOT EXISTS donggala_bahari_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE donggala_bahari_db;

CREATE TABLE IF NOT EXISTS app_settings (
  id INT PRIMARY KEY DEFAULT 1,
  app_name VARCHAR(120) NOT NULL DEFAULT 'Donggala Bahari Express',
  tagline VARCHAR(255) NOT NULL DEFAULT 'Layanan Pemesanan Tiket Kapal Laut Resmi & Cepat Sulawesi Tengah',
  operational_region VARCHAR(255) NOT NULL DEFAULT 'Kabupaten Donggala & Sulawesi Tengah (Donggala, Pantoloan/Palu, Wani)',
  owner_name VARCHAR(120) NOT NULL DEFAULT 'Mohamad Rinaldi',
  admin_whatsapp VARCHAR(32) NOT NULL DEFAULT '6285299203889',
  admin_whatsapp_display VARCHAR(32) NOT NULL DEFAULT '085299203889',
  admin_email VARCHAR(160) NOT NULL DEFAULT 'admin@donggalabahari.id',
  qris_merchant_name VARCHAR(160) NOT NULL DEFAULT 'DONGGALA BAHARI EXPRESS - MOHAMAD RINALDI',
  qris_nmid VARCHAR(80) NOT NULL DEFAULT 'ID1026384920194',
  qris_dana_number VARCHAR(32) NOT NULL DEFAULT '085299203889',
  qris_payload_string TEXT NOT NULL,
  qris_image_url VARCHAR(255) NULL,
  promo_banner_text VARCHAR(255) NOT NULL DEFAULT 'Tarif resmi KM. Dharma Kencana V & armada Sulawesi Tengah — penumpang & kendaraan tanpa kode promo',
  hero_title VARCHAR(255) NOT NULL DEFAULT 'Tiket Kapal Laut Resmi dari Donggala, Pantoloan & Wani',
  hero_description TEXT NOT NULL,
  owner_photo_url VARCHAR(255) NULL,
  owner_role VARCHAR(120) NOT NULL DEFAULT 'Pemilik & Pengelola Resmi',
  owner_bio TEXT NOT NULL,
  footer_address VARCHAR(255) NOT NULL DEFAULT 'Jl. Pelabuhan Donggala No. 12, Kab. Donggala, Sulawesi Tengah',
  footer_note VARCHAR(255) NOT NULL DEFAULT 'Pemesanan resmi tiket penumpang & kendaraan jalur laut Sulawesi Tengah.',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_credentials (
  id INT PRIMARY KEY DEFAULT 1,
  pin_hash VARCHAR(255) NOT NULL,
  pin_salt VARCHAR(128) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS routes_schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  origin_port VARCHAR(80) NOT NULL,
  destination_port VARCHAR(80) NOT NULL,
  ship_name VARCHAR(120) NOT NULL,
  operator_name VARCHAR(120) NOT NULL DEFAULT 'PT Dharma Lautan Utama',
  departure_date DATE NOT NULL,
  departure_time VARCHAR(16) NOT NULL,
  arrival_estimate VARCHAR(64) NOT NULL,
  price_ekonomi INT UNSIGNED NOT NULL DEFAULT 0,
  price_bisnis INT UNSIGNED NOT NULL DEFAULT 0,
  price_vip INT UNSIGNED NOT NULL DEFAULT 0,
  passenger_tariffs_json LONGTEXT NULL,
  vehicle_tariffs_json LONGTEXT NULL,
  route_discount_amount INT UNSIGNED NOT NULL DEFAULT 0,
  route_discount_label VARCHAR(120) NULL,
  seats_available INT UNSIGNED NOT NULL DEFAULT 120,
  source_provider VARCHAR(64) NOT NULL DEFAULT 'manual',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_route_ports (origin_port, destination_port, is_active),
  INDEX idx_departure_date (departure_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_code VARCHAR(32) NOT NULL UNIQUE,
  route_id INT NOT NULL,
  origin_port VARCHAR(80) NOT NULL,
  destination_port VARCHAR(80) NOT NULL,
  ship_name VARCHAR(120) NOT NULL,
  departure_date DATE NOT NULL,
  departure_time VARCHAR(16) NOT NULL,
  ticket_class VARCHAR(48) NOT NULL DEFAULT 'Ekonomi',
  dewasa_count INT UNSIGNED NOT NULL DEFAULT 1,
  anak_count INT UNSIGNED NOT NULL DEFAULT 0,
  bayi_count INT UNSIGNED NOT NULL DEFAULT 0,
  passenger_count INT UNSIGNED NOT NULL DEFAULT 1,
  vehicle_golongan VARCHAR(16) NULL,
  vehicle_label VARCHAR(120) NULL,
  vehicle_load_type ENUM('Kosong', 'Isi') NULL,
  vehicle_plate_number VARCHAR(32) NULL,
  vehicle_price INT UNSIGNED NOT NULL DEFAULT 0,
  vehicle_is_nego TINYINT(1) NOT NULL DEFAULT 0,
  passenger_name VARCHAR(120) NOT NULL,
  passenger_identity_no VARCHAR(40) NOT NULL,
  passenger_whatsapp VARCHAR(32) NOT NULL,
  passenger_email VARCHAR(160) NOT NULL,
  passenger_notes TEXT NULL,
  unit_price INT UNSIGNED NOT NULL,
  route_discount_per_pax INT UNSIGNED NOT NULL DEFAULT 0,
  subtotal_amount INT UNSIGNED NOT NULL,
  total_discount INT UNSIGNED NOT NULL DEFAULT 0,
  total_amount INT UNSIGNED NOT NULL,
  paid_amount INT UNSIGNED NOT NULL DEFAULT 0,
  payment_method VARCHAR(40) NOT NULL DEFAULT 'QRIS DANA',
  payment_reference VARCHAR(120) NULL,
  payment_proof_path VARCHAR(255) NULL,
  payment_proof_name VARCHAR(255) NULL,
  payment_proof_uploaded_at DATETIME NULL,
  payment_status ENUM('unpaid', 'pending_verification', 'paid') NOT NULL DEFAULT 'unpaid',
  paid_at DATETIME NULL,
  confirmation_wa_sent TINYINT(1) NOT NULL DEFAULT 0,
  confirmation_email_sent TINYINT(1) NOT NULL DEFAULT 0,
  confirmation_log TEXT NULL,
  reseller_status ENUM('pending_reseller', 'issued') NOT NULL DEFAULT 'pending_reseller',
  reseller_booking_code VARCHAR(80) NULL,
  seat_cabin_number VARCHAR(64) NULL,
  eticket_file_path VARCHAR(255) NULL,
  eticket_original_name VARCHAR(255) NULL,
  eticket_uploaded_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_booking_code (booking_code),
  INDEX idx_reseller_queue (payment_status, reseller_status),
  CONSTRAINT fk_bookings_route FOREIGN KEY (route_id) REFERENCES routes_schedules(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cash_ledger (
  id INT AUTO_INCREMENT PRIMARY KEY,
  entry_date DATE NOT NULL,
  entry_type ENUM('income', 'expense') NOT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL,
  amount INT UNSIGNED NOT NULL,
  related_booking_code VARCHAR(32) NULL,
  payment_channel VARCHAR(64) NOT NULL DEFAULT 'QRIS DANA',
  created_by VARCHAR(80) NOT NULL DEFAULT 'Mohamad Rinaldi',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ledger_date (entry_date, entry_type)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sync_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source_name VARCHAR(80) NOT NULL,
  source_url VARCHAR(255) NOT NULL,
  status ENUM('success', 'fallback', 'error') NOT NULL,
  parsed_count INT UNSIGNED NOT NULL DEFAULT 0,
  summary_message TEXT NOT NULL,
  synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO app_settings (
  id, app_name, tagline, operational_region, owner_name,
  admin_whatsapp, admin_whatsapp_display, admin_email,
  qris_merchant_name, qris_nmid, qris_dana_number, qris_payload_string, promo_banner_text,
  hero_title, hero_description, owner_role, owner_bio, footer_address, footer_note
) VALUES (
  1,
  'Donggala Bahari Express',
  'Layanan Pemesanan Tiket Penumpang & Kendaraan Kapal Laut Resmi Sulawesi Tengah',
  'Kabupaten Donggala & Sulawesi Tengah (Donggala, Pantoloan/Palu, Wani)',
  'Mohamad Rinaldi',
  '6285299203889',
  '085299203889',
  'admin@donggalabahari.id',
  'DONGGALA BAHARI EXPRESS - MOHAMAD RINALDI',
  'ID1026384920194',
  '085299203889',
  '00020101021126610014ID.CO.DANA.WWW011893600915308529920388902152026000012345670303UMI51440014ID.CO.QRIS.WWW0215ID10263849201940303UMI5204472253033605802ID5925DONGGALA BAHARI EXPRESS6008DONGGALA6105943516304A1B2',
  'Tarif resmi KM. Dharma Kencana V (Penumpang 9 Kelas & Kendaraan Gol. II.A - VII) — Donggala, Pantoloan/Palu & Wani',
  'Tiket Kapal Laut Resmi dari Donggala, Pantoloan & Wani',
  'Layanan Pemesanan Tiket Kapal Laut Resmi & Cepat Sulawesi Tengah. Cek tarif resmi 9 kelas penumpang (Dewasa, Anak, Bayi) dan 12 golongan kendaraan (Gol. II.A s/d VII Kosong & Isi), bayar instan via QRIS DANA, lalu pantau penerbitan E-Tiket resmi Anda.',
  'Pemilik & Pengelola Resmi',
  'Melayani pemesanan resmi tiket penumpang dan kendaraan jalur laut Sulawesi Tengah secara cepat, transparan, dan terpercaya hingga E-Tiket resmi terbit.',
  'Jl. Pelabuhan Donggala No. 12, Kab. Donggala, Sulawesi Tengah',
  'Layanan resmi pemesanan tiket penumpang & kendaraan kapal laut wilayah Sulawesi Tengah.'
) ON DUPLICATE KEY UPDATE app_name = VALUES(app_name);

INSERT INTO routes_schedules (
  origin_port, destination_port, ship_name, operator_name, departure_date,
  departure_time, arrival_estimate, price_ekonomi, price_bisnis, price_vip,
  route_discount_amount, route_discount_label, seats_available, source_provider, is_active
) VALUES
  ('Donggala', 'Balikpapan', 'KM. Dharma Kencana V', 'PT. Dharma Lautan Utama', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '14:00', '16 Jam (Tiba 06:00 WITA)', 335000, 435000, 1010000, 0, 'Tarif Resmi Update 01 Okt 2026', 140, 'dlu_official', 1),
  ('Donggala', 'Surabaya', 'KM. Dharma Kencana V', 'PT. Dharma Lautan Utama', DATE_ADD(CURDATE(), INTERVAL 4 DAY), '12:00', '36 Jam (Via Balikpapan)', 785000, 1015000, 2360000, 0, 'Tarif Resmi Update 01 Okt 2026', 120, 'dlu_official', 1),
  ('Pantoloan/Palu', 'Balikpapan', 'KM. Lambelu', 'PELNI / Mitra Reseller', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '16:30', '15 Jam (Tiba 07:30 WITA)', 295000, 425000, 590000, 15000, 'Potongan Langsung Pantoloan', 110, 'darmawisata_monitor', 1),
  ('Donggala', 'Samarinda', 'KM. Kirana IX', 'PT. Dharma Lautan Utama', DATE_ADD(CURDATE(), INTERVAL 5 DAY), '11:00', '19 Jam (Tiba 06:00 WITA)', 340000, 480000, 660000, 20000, 'Promo Rute Langsung Samarinda', 84, 'dlu_monitor', 1),
  ('Pantoloan/Palu', 'Tarakan', 'KM. Bukit Siguntang', 'PELNI / Mitra Reseller', DATE_ADD(CURDATE(), INTERVAL 6 DAY), '19:00', '22 Jam (Tiba 17:00 WITA)', 385000, 520000, 710000, 20000, 'Hemat Rute Kalimantan Utara', 72, 'darmawisata_monitor', 1),
  ('Wani', 'Tolitoli', 'KM. Sabuk Nusantara 89', 'Perintis Bahari Sulteng', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:30', '10 Jam (Tiba 18:30 WITA)', 165000, 240000, 340000, 10000, 'Subsidi Jalur Pesisir Sulteng', 130, 'manual', 1),
  ('Donggala', 'Parepare', 'KM. Dharma Ferry VII', 'PT. Dharma Lautan Utama', DATE_ADD(CURDATE(), INTERVAL 7 DAY), '13:00', '21 Jam (Tiba 10:00 WITA)', 330000, 465000, 640000, 15000, 'Diskon Rute Sulawesi Selatan', 90, 'dlu_monitor', 1);

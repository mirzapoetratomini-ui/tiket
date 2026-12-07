-- Instalasi Database MySQL Komponen Joomla: com_donggalabahari
CREATE TABLE IF NOT EXISTS `#__dbe_settings` (
  `id` INT NOT NULL DEFAULT 1,
  `app_name` VARCHAR(120) NOT NULL DEFAULT 'Donggala Bahari Express',
  `tagline` VARCHAR(255) NOT NULL DEFAULT 'Layanan Pemesanan Tiket Penumpang & Kendaraan Kapal Laut Resmi Sulawesi Tengah',
  `operational_region` VARCHAR(255) NOT NULL DEFAULT 'Kabupaten Donggala & Sulawesi Tengah (Donggala, Pantoloan/Palu, Wani)',
  `owner_name` VARCHAR(120) NOT NULL DEFAULT 'Mohamad Rinaldi',
  `admin_whatsapp` VARCHAR(32) NOT NULL DEFAULT '6285299203889',
  `admin_whatsapp_display` VARCHAR(32) NOT NULL DEFAULT '085299203889',
  `admin_email` VARCHAR(160) NOT NULL DEFAULT 'admin@donggalabahari.id',
  `qris_merchant_name` VARCHAR(160) NOT NULL DEFAULT 'DONGGALA BAHARI EXPRESS - MOHAMAD RINALDI',
  `qris_nmid` VARCHAR(80) NOT NULL DEFAULT 'ID1026384920194',
  `qris_dana_number` VARCHAR(32) NOT NULL DEFAULT '085299203889',
  `qris_payload_string` TEXT NOT NULL,
  `qris_image_url` VARCHAR(255) NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `#__dbe_schedules` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `origin_port` VARCHAR(80) NOT NULL,
  `destination_port` VARCHAR(80) NOT NULL,
  `ship_name` VARCHAR(120) NOT NULL,
  `operator_name` VARCHAR(120) NOT NULL DEFAULT 'PT Dharma Lautan Utama / PELNI',
  `departure_date` DATE NOT NULL,
  `departure_time` VARCHAR(16) NOT NULL,
  `arrival_estimate` VARCHAR(64) NOT NULL,
  `price_ekonomi` INT UNSIGNED NOT NULL DEFAULT 0,
  `price_bisnis` INT UNSIGNED NOT NULL DEFAULT 0,
  `price_vip` INT UNSIGNED NOT NULL DEFAULT 0,
  `passenger_tariffs_json` MEDIUMTEXT NULL,
  `vehicle_tariffs_json` MEDIUMTEXT NULL,
  `route_discount_amount` INT UNSIGNED NOT NULL DEFAULT 0,
  `route_discount_label` VARCHAR(120) NULL,
  `seats_available` INT UNSIGNED NOT NULL DEFAULT 100,
  `source_provider` VARCHAR(64) NOT NULL DEFAULT 'manual',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_dbe_route` (`origin_port`, `destination_port`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `#__dbe_bookings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `booking_code` VARCHAR(32) NOT NULL,
  `route_id` INT NOT NULL,
  `origin_port` VARCHAR(80) NOT NULL,
  `destination_port` VARCHAR(80) NOT NULL,
  `ship_name` VARCHAR(120) NOT NULL,
  `departure_date` DATE NOT NULL,
  `departure_time` VARCHAR(16) NOT NULL,
  `ticket_class` VARCHAR(48) NOT NULL DEFAULT 'Ekonomi',
  `dewasa_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `anak_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `bayi_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `passenger_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `vehicle_golongan` VARCHAR(16) NULL,
  `vehicle_label` VARCHAR(120) NULL,
  `vehicle_load_type` VARCHAR(16) NULL,
  `vehicle_plate_number` VARCHAR(24) NULL,
  `vehicle_price` INT UNSIGNED NOT NULL DEFAULT 0,
  `vehicle_is_nego` TINYINT(1) NOT NULL DEFAULT 0,
  `passenger_name` VARCHAR(120) NOT NULL,
  `passenger_identity_no` VARCHAR(40) NOT NULL,
  `passenger_whatsapp` VARCHAR(32) NOT NULL,
  `passenger_email` VARCHAR(160) NOT NULL,
  `unit_price` INT UNSIGNED NOT NULL,
  `route_discount_per_pax` INT UNSIGNED NOT NULL DEFAULT 0,
  `subtotal_amount` INT UNSIGNED NOT NULL,
  `total_discount` INT UNSIGNED NOT NULL DEFAULT 0,
  `total_amount` INT UNSIGNED NOT NULL,
  `paid_amount` INT UNSIGNED NOT NULL DEFAULT 0,
  `payment_method` VARCHAR(40) NOT NULL DEFAULT 'QRIS DANA',
  `payment_reference` VARCHAR(120) NULL,
  `payment_status` ENUM('unpaid', 'paid') NOT NULL DEFAULT 'unpaid',
  `paid_at` DATETIME NULL,
  `reseller_status` ENUM('pending_reseller', 'issued') NOT NULL DEFAULT 'pending_reseller',
  `reseller_booking_code` VARCHAR(80) NULL,
  `seat_cabin_number` VARCHAR(64) NULL,
  `eticket_file_path` VARCHAR(255) NULL,
  `eticket_original_name` VARCHAR(255) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_dbe_booking_code` (`booking_code`),
  KEY `idx_dbe_reseller` (`payment_status`, `reseller_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `#__dbe_cashbook` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `entry_date` DATE NOT NULL,
  `entry_type` ENUM('income', 'expense') NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `amount` INT UNSIGNED NOT NULL,
  `related_booking_code` VARCHAR(32) NULL,
  `payment_channel` VARCHAR(64) NOT NULL DEFAULT 'QRIS DANA',
  `created_by` VARCHAR(80) NOT NULL DEFAULT 'Mohamad Rinaldi',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `#__dbe_settings` (`id`, `qris_payload_string`) VALUES (
  1,
  '00020101021126610014ID.CO.DANA.WWW011893600915308529920388902152026000012345670303UMI51440014ID.CO.QRIS.WWW0215ID10263849201940303UMI5204472253033605802ID5925DONGGALA BAHARI EXPRESS6008DONGGALA6105943516304A1B2'
);

INSERT INTO `#__dbe_schedules` (
  `origin_port`, `destination_port`, `ship_name`, `operator_name`, `departure_date`,
  `departure_time`, `arrival_estimate`, `price_ekonomi`, `price_bisnis`, `price_vip`,
  `passenger_tariffs_json`, `vehicle_tariffs_json`,
  `route_discount_amount`, `route_discount_label`, `seats_available`, `source_provider`
) VALUES
  (
    'Donggala', 'Balikpapan', 'KM. Dharma Kencana V', 'PT. Dharma Lautan Utama',
    DATE_ADD(CURDATE(), INTERVAL 2 DAY), '14:00', '16 Jam', 335000, 435000, 1010000,
    '{"Ekonomi":{"dewasa":335000,"anak":255000,"bayi":35000},"Ekonomi Duduk":{"dewasa":335000,"anak":255000,"bayi":35000},"Ekonomi Tidur":{"dewasa":345000,"anak":265000,"bayi":35000},"Kelas 3 / Cabin":{"dewasa":405000,"anak":310000,"bayi":45000},"Kelas 3 (Sea View)":{"dewasa":420000,"anak":320000,"bayi":45000},"Kelas 2":{"dewasa":435000,"anak":335000,"bayi":45000},"Kelas 2 (Sea View)":{"dewasa":450000,"anak":345000,"bayi":50000},"Kelas 1":{"dewasa":465000,"anak":355000,"bayi":50000},"VIP":{"dewasa":1010000,"anak":1010000,"bayi":1010000}}',
    '[{"golongan":"II.A","label":"Sepeda Motor (Di Bawah 250cc)","price_kosong":356200,"price_isi":null},{"golongan":"II.B","label":"Sepeda Motor (Diatas 250cc)","price_kosong":861200,"price_isi":null},{"golongan":"III.A","label":"Kendaraan Mobil (0 s/d 2.000cc)","price_kosong":2317000,"price_isi":2917000},{"golongan":"III.B","label":"Kendaraan Mobil (2.000cc Ke Atas)","price_kosong":2977000,"price_isi":3577000},{"golongan":"IV.A","label":"Kendaraan Mobil ELF / Hiace","price_kosong":4340000,"price_isi":5699000},{"golongan":"IV.B","label":"Truk / Bus Sedang Bak Besi/Kayu","price_kosong":4544000,"price_isi":5919000},{"golongan":"IV.C","label":"Truk / Bus Sedang (Lebih Dari 7 m)","price_kosong":5864000,"price_isi":7514000},{"golongan":"V.B","label":"Truk / Bus Besar Bak Besi/Kayu","price_kosong":6328000,"price_isi":8253000},{"golongan":"V.C","label":"Truk / Bus Besar (Lebih Dari 10 m)","price_kosong":7478000,"price_isi":10118000},{"golongan":"VI.B","label":"Tronton Bak Besi/Kayu (Roda 10)","price_kosong":7848000,"price_isi":10873000},{"golongan":"VI.C","label":"Tronton Trailer / Crane (Roda 10)","price_kosong":12963000,"price_isi":17573000},{"golongan":"VII","label":"Alat Berat","price_kosong":null,"price_isi":null,"is_nego":true}]',
    0, 'Tarif Resmi DLU Update 01 Okt 2026', 140, 'dlu_official'
  ),
  (
    'Donggala', 'Surabaya', 'KM. Dharma Kencana V', 'PT. Dharma Lautan Utama',
    DATE_ADD(CURDATE(), INTERVAL 4 DAY), '12:00', '36 Jam', 785000, 1015000, 2360000,
    '{"Ekonomi":{"dewasa":785000,"anak":595000,"bayi":85000},"Ekonomi Duduk":{"dewasa":785000,"anak":595000,"bayi":85000},"Ekonomi Tidur":{"dewasa":795000,"anak":605000,"bayi":85000},"Kelas 3 / Cabin":{"dewasa":940000,"anak":710000,"bayi":105000},"Kelas 3 (Sea View)":{"dewasa":970000,"anak":735000,"bayi":105000},"Kelas 2":{"dewasa":1015000,"anak":770000,"bayi":110000},"Kelas 2 (Sea View)":{"dewasa":1050000,"anak":795000,"bayi":115000},"Kelas 1":{"dewasa":1090000,"anak":825000,"bayi":120000},"VIP":{"dewasa":2360000,"anak":2360000,"bayi":2360000}}',
    '[{"golongan":"II.A","label":"Sepeda Motor (Di Bawah 250cc)","price_kosong":1006200,"price_isi":null},{"golongan":"II.B","label":"Sepeda Motor (Diatas 250cc)","price_kosong":1926200,"price_isi":null},{"golongan":"III.A","label":"Kendaraan Mobil (0 s/d 2.000cc)","price_kosong":3857000,"price_isi":5057000},{"golongan":"III.B","label":"Kendaraan Mobil (2.000cc Ke Atas)","price_kosong":4722000,"price_isi":5922000},{"golongan":"IV.A","label":"Kendaraan Mobil ELF / Hiace","price_kosong":7244000,"price_isi":10004000},{"golongan":"IV.B","label":"Truk / Bus Sedang Bak Besi/Kayu","price_kosong":8224000,"price_isi":10984000},{"golongan":"IV.C","label":"Truk / Bus Sedang (Lebih Dari 7 m)","price_kosong":11389000,"price_isi":14839000},{"golongan":"V.B","label":"Truk / Bus Besar Bak Besi/Kayu","price_kosong":11868000,"price_isi":16698000},{"golongan":"V.C","label":"Truk / Bus Besar (Lebih Dari 10 m)","price_kosong":17333000,"price_isi":22853000},{"golongan":"VI.B","label":"Tronton Bak Besi/Kayu (Roda 10)","price_kosong":19663000,"price_isi":26563000},{"golongan":"VI.C","label":"Tronton Trailer / Crane (Roda 10)","price_kosong":24898000,"price_isi":33868000},{"golongan":"VII","label":"Alat Berat","price_kosong":null,"price_isi":null,"is_nego":true}]',
    0, 'Tarif Resmi DLU Update 01 Okt 2026', 120, 'dlu_official'
  );

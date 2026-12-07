import fs from 'fs';
import express, { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import {
  ETICKET_UPLOAD_DIR,
  OWNER_UPLOAD_DIR,
  PAYMENT_PROOF_UPLOAD_DIR,
  QRIS_UPLOAD_DIR,
  isMysqlConfigured,
} from './config/env.ts';
import { PASSENGER_CLASSES } from './config/tariffs.ts';
import {
  claimFirstRunAdminPin,
  getAdminAuthStatus,
  requireAdmin,
  verifyAdminPinAndCreateToken,
} from './administrator/authMiddleware.ts';
import {
  getPublicAppSettings,
  updateAdminAppSettings,
} from './components/com_settings/settingsRepository.ts';
import {
  calculateScheduleQuote,
  createOrUpdateSchedule,
  deleteSchedule,
  getScheduleById,
  listActiveSchedules,
} from './components/com_schedules/scheduleRepository.ts';
import {
  listSyncLogs,
  runScheduledSourceMonitor,
} from './components/com_schedules/scheduleScraper.ts';
import {
  createBooking,
  getBookingByCode,
  getBookingById,
  issueResellerEticket,
  listBookingsForAdmin,
  verifyQrisDanaPayment,
} from './components/com_bookings/bookingRepository.ts';
import {
  addCashLedgerEntry,
  deleteCashLedgerEntry,
  getCashSummary,
  listCashLedger,
} from './components/com_cashbook/cashbookRepository.ts';
import { buildBookingConfirmationPayload } from './modules/mod_notifications/notifier.ts';
import { buildJoomlaInstallPackageZip } from './modules/mod_joomla_export/zipBuilder.ts';
import {
  eticketUpload,
  ownerPhotoUpload,
  paymentProofUpload,
  qrisImageUpload,
  resolveSafeUploadPath,
} from './modules/mod_uploads/uploadHandler.ts';

export const apiRouter = Router();
apiRouter.use(express.json({ limit: '2mb' }));

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

function phoneMatches(storedPhone: string, providedPhone: string): boolean {
  const a = normalizeDigits(storedPhone);
  const b = normalizeDigits(providedPhone);
  if (b.length < 4) return false;
  return a === b || a.endsWith(b) || (a.slice(-6) === b.slice(-6) && b.length >= 6);
}

// ==========================================
// PUBLIC ROUTES
// ==========================================

apiRouter.get('/public/bootstrap', async (_req, res) => {
  try {
    const [settings, schedules, syncLogs] = await Promise.all([
      getPublicAppSettings(),
      listActiveSchedules(),
      listSyncLogs(),
    ]);
    const qrisQrDataUrl = await QRCode.toDataURL(settings.qris_payload_string, {
      margin: 2,
      width: 320,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    res.json({
      settings,
      qrisQrDataUrl,
      schedules,
      latestSync: syncLogs[0] || null,
    });
  } catch (err) {
    console.error('Bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data aplikasi.' });
  }
});

apiRouter.get('/public/schedules', async (req, res) => {
  try {
    const origin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const destination =
      typeof req.query.destination === 'string' ? req.query.destination : undefined;
    const schedules = await listActiveSchedules({ origin, destination });
    res.json({ schedules });
  } catch (err) {
    console.error('Schedules error:', err);
    res.status(500).json({ error: 'Gagal memuat jadwal kapal.' });
  }
});

const quoteSchema = z
  .object({
    routeId: z.number().int().positive(),
    ticketClass: z.enum(PASSENGER_CLASSES),
    dewasaCount: z.number().int().min(0).max(20),
    anakCount: z.number().int().min(0).max(20),
    bayiCount: z.number().int().min(0).max(20),
    includeVehicle: z.boolean().optional(),
    vehicleGolongan: z.string().max(16).nullable().optional(),
    vehicleLoadType: z.enum(['Kosong', 'Isi']).nullable().optional(),
  })
  .refine(
    (d) =>
      d.dewasaCount + d.anakCount + d.bayiCount > 0 ||
      Boolean(d.includeVehicle && d.vehicleGolongan),
    { message: 'Pilih minimal 1 penumpang atau 1 kendaraan.' }
  );

apiRouter.post('/public/quote', async (req, res) => {
  try {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Parameter perhitungan tarif tidak valid.' });
      return;
    }
    const route = await getScheduleById(parsed.data.routeId);
    if (!route || route.is_active !== 1) {
      res.status(404).json({ error: 'Jadwal rute tidak ditemukan.' });
      return;
    }
    res.json({
      quote: calculateScheduleQuote(route, parsed.data),
    });
  } catch (err) {
    console.error('Quote error:', err);
    res.status(500).json({ error: 'Gagal menghitung tarif.' });
  }
});

const createBookingSchema = z
  .object({
    routeId: z.number().int().positive(),
    ticketClass: z.enum(PASSENGER_CLASSES),
    dewasaCount: z.number().int().min(0).max(20),
    anakCount: z.number().int().min(0).max(20),
    bayiCount: z.number().int().min(0).max(20),
    includeVehicle: z.boolean().optional(),
    vehicleGolongan: z.string().max(16).nullable().optional(),
    vehicleLoadType: z.enum(['Kosong', 'Isi']).nullable().optional(),
    vehiclePlateNumber: z.string().max(24).nullable().optional(),
    passengerName: z.string().min(3).max(120),
    passengerIdentityNo: z.string().min(6).max(40),
    passengerWhatsapp: z.string().min(8).max(32),
    passengerEmail: z.string().email().max(160),
    passengerNotes: z.string().max(400).optional(),
  })
  .refine(
    (d) =>
      d.dewasaCount + d.anakCount + d.bayiCount > 0 ||
      Boolean(d.includeVehicle && d.vehicleGolongan),
    { message: 'Pilih minimal 1 penumpang atau 1 unit kendaraan.' }
  );

apiRouter.post('/public/bookings', async (req, res) => {
  try {
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Mohon lengkapi seluruh data penumpang dengan benar.' });
      return;
    }

    const booking = await createBooking(parsed.data);
    const settings = await getPublicAppSettings();
    const qrisQrDataUrl = await QRCode.toDataURL(settings.qris_payload_string, {
      margin: 2,
      width: 320,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });

    res.status(201).json({
      booking,
      qris: {
        merchantName: settings.qris_merchant_name,
        nmid: settings.qris_nmid,
        danaNumber: settings.qris_dana_number,
        imageUrl: settings.qris_image_url,
        qrDataUrl: qrisQrDataUrl,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal membuat pemesanan.';
    res.status(400).json({ error: message });
  }
});

apiRouter.post(
  '/public/bookings/:code/verify-qris',
  paymentProofUpload.single('paymentProof'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({
          error: 'Bukti bayar (foto/screenshot QRIS atau transfer nomor telepon) wajib diunggah.',
        });
        return;
      }

      const paymentReference =
        typeof req.body?.paymentReference === 'string' ? req.body.paymentReference : undefined;
      const rawChannel =
        typeof req.body?.paymentChannel === 'string' ? req.body.paymentChannel.trim() : '';
      const paymentMethod: 'QRIS DANA' | 'Transfer Nomor DANA' =
        rawChannel === 'Transfer Nomor DANA' ? 'Transfer Nomor DANA' : 'QRIS DANA';

      const result = await verifyQrisDanaPayment(req.params.code, {
        paymentReference,
        paymentMethod,
        proofStoredFileName: req.file.filename,
        proofOriginalFileName: req.file.originalname,
      });
      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran & bukti bayar.';
      res.status(400).json({ error: message });
    }
  }
);

apiRouter.get('/public/bookings/lookup', async (req, res) => {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const whatsapp = typeof req.query.whatsapp === 'string' ? req.query.whatsapp.trim() : '';

    if (!code || !whatsapp) {
      res.status(400).json({ error: 'Masukkan Kode Pemesanan dan Nomor WhatsApp.' });
      return;
    }

    const booking = await getBookingByCode(code);
    if (!booking || !phoneMatches(booking.passenger_whatsapp, whatsapp)) {
      res.status(404).json({
        error: 'Pemesanan tidak ditemukan atau nomor WhatsApp tidak cocok.',
      });
      return;
    }

    const settings = await getPublicAppSettings();
    const confirmation =
      booking.payment_status === 'paid'
        ? buildBookingConfirmationPayload(booking, settings)
        : null;

    res.json({
      booking,
      confirmation,
      downloadUrl:
        booking.reseller_status === 'issued' && booking.eticket_file_path
          ? `/api/public/eticket/${encodeURIComponent(booking.booking_code)}/download?whatsapp=${encodeURIComponent(whatsapp)}`
          : null,
    });
  } catch (err) {
    console.error('Lookup error:', err);
    res.status(500).json({ error: 'Gagal mencari data tiket.' });
  }
});

apiRouter.get('/public/eticket/:code/download', async (req, res) => {
  try {
    const whatsapp = typeof req.query.whatsapp === 'string' ? req.query.whatsapp.trim() : '';
    const booking = await getBookingByCode(req.params.code);
    if (!booking || !phoneMatches(booking.passenger_whatsapp, whatsapp)) {
      res.status(403).json({ error: 'Akses unduhan E-Tiket ditolak.' });
      return;
    }
    if (booking.reseller_status !== 'issued' || !booking.eticket_file_path) {
      res.status(404).json({ error: 'E-Tiket resmi reseller belum tersedia.' });
      return;
    }

    const safePath = resolveSafeUploadPath(ETICKET_UPLOAD_DIR, booking.eticket_file_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Berkas E-Tiket tidak ditemukan di server.' });
      return;
    }

    const downloadName =
      booking.eticket_original_name ||
      `ETiket-${booking.booking_code}${safePath.slice(safePath.lastIndexOf('.'))}`;
    res.download(safePath, downloadName);
  } catch (err) {
    console.error('Download E-Ticket error:', err);
    res.status(500).json({ error: 'Gagal mengunduh berkas E-Tiket.' });
  }
});

apiRouter.get('/uploads/qris/:filename', (req, res) => {
  const safePath = resolveSafeUploadPath(QRIS_UPLOAD_DIR, req.params.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Gambar QRIS tidak ditemukan.' });
    return;
  }
  res.sendFile(safePath);
});

apiRouter.get('/uploads/owner/:filename', (req, res) => {
  const safePath = resolveSafeUploadPath(OWNER_UPLOAD_DIR, req.params.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Foto pemilik usaha tidak ditemukan.' });
    return;
  }
  res.sendFile(safePath);
});

// ==========================================
// ADMIN AUTH ROUTES
// ==========================================

apiRouter.get('/admin/auth/status', async (_req, res) => {
  try {
    const authStatus = await getAdminAuthStatus();
    res.json({
      ...authStatus,
      databaseEngine: isMysqlConfigured() ? 'MySQL' : 'Local Store',
    });
  } catch (err) {
    console.error('Auth status error:', err);
    res.status(500).json({ error: 'Gagal memeriksa status autentikasi Admin.' });
  }
});

apiRouter.post('/admin/auth/claim', async (req, res) => {
  try {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    const token = await claimFirstRunAdminPin(pin);
    res.status(201).json({ token });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal membuat PIN Admin.';
    res.status(400).json({ error: message });
  }
});

apiRouter.post('/admin/auth/login', async (req, res) => {
  try {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    const token = await verifyAdminPinAndCreateToken(pin);
    if (!token) {
      res.status(401).json({ error: 'PIN Admin salah.' });
      return;
    }
    res.json({ token });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Gagal memverifikasi PIN Admin.' });
  }
});

// ==========================================
// PROTECTED ADMIN ROUTES
// ==========================================

apiRouter.get('/admin/dashboard', requireAdmin, async (_req, res) => {
  try {
    const [settings, schedules, bookings, cashLedger, cashSummary, syncLogs] =
      await Promise.all([
        getPublicAppSettings(),
        listActiveSchedules({ includeInactive: true }),
        listBookingsForAdmin(),
        listCashLedger(),
        getCashSummary(),
        listSyncLogs(),
      ]);

    res.json({
      settings,
      schedules,
      bookings,
      cashLedger,
      cashSummary,
      syncLogs,
      databaseEngine: isMysqlConfigured() ? 'MySQL' : 'Local Store',
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Gagal memuat data dashboard Admin.' });
  }
});

const settingsSchema = z.object({
  app_name: z.string().min(2).max(120),
  tagline: z.string().min(2).max(255),
  operational_region: z.string().min(2).max(255),
  owner_name: z.string().min(2).max(120),
  admin_whatsapp: z.string().min(8).max(32),
  admin_whatsapp_display: z.string().min(8).max(32),
  admin_email: z.string().email().max(160),
  qris_merchant_name: z.string().min(2).max(160),
  qris_nmid: z.string().min(2).max(80),
  qris_dana_number: z.string().min(6).max(32),
  qris_payload_string: z.string().min(10).max(1000),
  promo_banner_text: z.string().min(2).max(255),
  hero_title: z.string().min(2).max(255).optional(),
  hero_description: z.string().min(2).max(1200).optional(),
  owner_role: z.string().min(2).max(120).optional(),
  owner_bio: z.string().min(2).max(1000).optional(),
  footer_address: z.string().max(255).optional(),
  footer_note: z.string().max(255).optional(),
});

apiRouter.put('/admin/settings', requireAdmin, async (req, res) => {
  try {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data profil usaha atau QRIS DANA tidak valid.' });
      return;
    }
    const updated = await updateAdminAppSettings(parsed.data);
    res.json({ settings: updated });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Gagal memperbarui profil usaha.' });
  }
});

apiRouter.post(
  '/admin/settings/qris-image',
  requireAdmin,
  qrisImageUpload.single('qrisImage'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Berkas gambar QRIS DANA wajib diunggah.' });
        return;
      }
      const imageUrl = `/api/uploads/qris/${req.file.filename}`;
      const updated = await updateAdminAppSettings({ qris_image_url: imageUrl });
      res.json({ settings: updated, imageUrl });
    } catch (err) {
      console.error('Upload QRIS error:', err);
      res.status(500).json({ error: 'Gagal mengunggah gambar QRIS DANA.' });
    }
  }
);

apiRouter.post(
  '/admin/settings/owner-photo',
  requireAdmin,
  ownerPhotoUpload.single('ownerPhoto'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Berkas foto pemilik usaha wajib diunggah.' });
        return;
      }
      const imageUrl = `/api/uploads/owner/${req.file.filename}`;
      const updated = await updateAdminAppSettings({ owner_photo_url: imageUrl });
      res.json({ settings: updated, imageUrl });
    } catch (err) {
      console.error('Upload owner photo error:', err);
      res.status(500).json({ error: 'Gagal mengunggah foto pemilik usaha.' });
    }
  }
);

const passengerAgePriceSchema = z.object({
  dewasa: z.number().int().min(0),
  anak: z.number().int().min(0),
  bayi: z.number().int().min(0),
});

const passengerTariffsSchema = z.object({
  Ekonomi: passengerAgePriceSchema,
  'Ekonomi Duduk': passengerAgePriceSchema,
  'Ekonomi Tidur': passengerAgePriceSchema,
  'Kelas 3 / Cabin': passengerAgePriceSchema,
  'Kelas 3 (Sea View)': passengerAgePriceSchema,
  'Kelas 2': passengerAgePriceSchema,
  'Kelas 2 (Sea View)': passengerAgePriceSchema,
  'Kelas 1': passengerAgePriceSchema,
  VIP: passengerAgePriceSchema,
});

const vehicleTariffItemSchema = z.object({
  golongan: z.string().min(1).max(16),
  label: z.string().min(1).max(120),
  price_kosong: z.number().int().min(0).nullable(),
  price_isi: z.number().int().min(0).nullable(),
  is_nego: z.boolean().optional(),
});

const scheduleSchema = z.object({
  id: z.number().int().positive().optional(),
  origin_port: z.string().min(2).max(80),
  destination_port: z.string().min(2).max(80),
  ship_name: z.string().min(2).max(120),
  operator_name: z.string().min(2).max(120),
  departure_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  departure_time: z.string().min(4).max(16),
  arrival_estimate: z.string().min(2).max(64),
  price_ekonomi: z.number().int().min(1000).optional(),
  price_bisnis: z.number().int().min(1000).optional(),
  price_vip: z.number().int().min(1000).optional(),
  passenger_tariffs: passengerTariffsSchema.optional(),
  vehicle_tariffs: z.array(vehicleTariffItemSchema).min(1).optional(),
  route_discount_amount: z.number().int().min(0),
  route_discount_label: z.string().max(120).nullable().optional(),
  seats_available: z.number().int().min(0).max(2000),
  source_provider: z.string().max(64).optional(),
  is_active: z.number().int().min(0).max(1).optional(),
});

apiRouter.post('/admin/schedules', requireAdmin, async (req, res) => {
  try {
    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data jadwal dan tarif kapal tidak valid.' });
      return;
    }
    const pTariffs = parsed.data.passenger_tariffs;
    const priceEkonomi = pTariffs?.Ekonomi.dewasa ?? parsed.data.price_ekonomi;
    const priceBisnis = pTariffs?.['Kelas 2'].dewasa ?? parsed.data.price_bisnis;
    const priceVip = pTariffs?.VIP.dewasa ?? parsed.data.price_vip;

    if (!priceEkonomi || !priceBisnis || !priceVip) {
      res.status(400).json({ error: 'Tarif kelas penumpang (Ekonomi, Kelas 2, VIP) wajib diisi.' });
      return;
    }

    const saved = await createOrUpdateSchedule({
      ...parsed.data,
      price_ekonomi: priceEkonomi,
      price_bisnis: priceBisnis,
      price_vip: priceVip,
      passenger_tariffs: pTariffs,
      vehicle_tariffs: parsed.data.vehicle_tariffs,
      route_discount_label: parsed.data.route_discount_label || null,
      source_provider: parsed.data.source_provider || 'manual',
      is_active: parsed.data.is_active ?? 1,
    });
    res.json({ schedule: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan jadwal kapal.';
    res.status(400).json({ error: message });
  }
});

apiRouter.delete('/admin/schedules/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID jadwal tidak valid.' });
      return;
    }
    await deleteSchedule(id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete schedule error:', err);
    res.status(500).json({ error: 'Gagal menonaktifkan jadwal.' });
  }
});

apiRouter.post('/admin/schedules/sync', requireAdmin, async (_req, res) => {
  try {
    const report = await runScheduledSourceMonitor();
    res.json(report);
  } catch (err) {
    console.error('Sync monitor error:', err);
    res.status(500).json({ error: 'Gagal menjalankan pemantauan jadwal DLU/Darmawisata.' });
  }
});

apiRouter.post('/admin/bookings/:id/confirm-payment', requireAdmin, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const existing = await getBookingById(bookingId);
    if (!existing) {
      res.status(404).json({ error: 'Pemesanan tidak ditemukan.' });
      return;
    }
    const ref =
      typeof req.body?.paymentReference === 'string' ? req.body.paymentReference : undefined;
    const result = await verifyQrisDanaPayment(existing.booking_code, { paymentReference: ref });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.';
    res.status(400).json({ error: message });
  }
});

apiRouter.post(
  '/admin/bookings/:id/eticket',
  requireAdmin,
  eticketUpload.single('eticketFile'),
  async (req, res) => {
    try {
      const bookingId = Number(req.params.id);
      const resellerBookingCode =
        typeof req.body?.resellerBookingCode === 'string'
          ? req.body.resellerBookingCode.trim()
          : '';
      const seatCabinNumber =
        typeof req.body?.seatCabinNumber === 'string' ? req.body.seatCabinNumber.trim() : '';

      if (!Number.isInteger(bookingId) || bookingId <= 0) {
        res.status(400).json({ error: 'ID pemesanan tidak valid.' });
        return;
      }
      if (!resellerBookingCode || !seatCabinNumber) {
        res.status(400).json({
          error: 'Kode Booking Reseller dan Nomor Kursi/Kabin wajib diisi.',
        });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Berkas E-Tiket (PDF, PNG, atau JPG) wajib diunggah.' });
        return;
      }

      const booking = await issueResellerEticket({
        bookingId,
        resellerBookingCode,
        seatCabinNumber,
        storedFileName: req.file.filename,
        originalFileName: req.file.originalname,
      });

      res.json({ booking });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal mengunggah E-Tiket reseller.';
      res.status(400).json({ error: message });
    }
  }
);

apiRouter.get('/admin/bookings/:id/eticket-preview', requireAdmin, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const booking = await getBookingById(bookingId);
    if (!booking || !booking.eticket_file_path) {
      res.status(404).json({ error: 'Berkas E-Tiket tidak ditemukan.' });
      return;
    }
    const safePath = resolveSafeUploadPath(ETICKET_UPLOAD_DIR, booking.eticket_file_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Berkas E-Tiket tidak ditemukan di disk.' });
      return;
    }
    res.download(safePath, booking.eticket_original_name || booking.eticket_file_path);
  } catch (err) {
    console.error('Admin preview eticket error:', err);
    res.status(500).json({ error: 'Gagal membuka berkas E-Tiket.' });
  }
});

apiRouter.get('/admin/bookings/:id/payment-proof', requireAdmin, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      res.status(400).json({ error: 'ID pemesanan tidak valid.' });
      return;
    }
    const booking = await getBookingById(bookingId);
    if (!booking || !booking.payment_proof_path) {
      res.status(404).json({ error: 'Bukti bayar belum diunggah untuk pemesanan ini.' });
      return;
    }
    const safePath = resolveSafeUploadPath(PAYMENT_PROOF_UPLOAD_DIR, booking.payment_proof_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Berkas bukti bayar tidak ditemukan di server.' });
      return;
    }
    if (req.query.download === '1') {
      res.download(safePath, booking.payment_proof_name || booking.payment_proof_path);
      return;
    }
    res.sendFile(safePath);
  } catch (err) {
    console.error('Admin preview payment proof error:', err);
    res.status(500).json({ error: 'Gagal membuka bukti bayar.' });
  }
});

const cashEntrySchema = z.object({
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entry_type: z.enum(['income', 'expense']),
  category: z.string().min(2).max(80),
  description: z.string().min(2).max(255),
  amount: z.number().int().positive(),
  related_booking_code: z.string().max(32).nullable().optional(),
  payment_channel: z.string().max(64).optional(),
});

apiRouter.post('/admin/cashbook', requireAdmin, async (req, res) => {
  try {
    const parsed = cashEntrySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data transaksi kas usaha tidak valid.' });
      return;
    }
    const entry = await addCashLedgerEntry(parsed.data);
    const cashSummary = await getCashSummary();
    res.status(201).json({ entry, cashSummary });
  } catch (err) {
    console.error('Cashbook add error:', err);
    res.status(500).json({ error: 'Gagal mencatat transaksi kas.' });
  }
});

apiRouter.delete('/admin/cashbook/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID transaksi kas tidak valid.' });
      return;
    }
    await deleteCashLedgerEntry(id);
    const cashSummary = await getCashSummary();
    res.json({ ok: true, cashSummary });
  } catch (err) {
    console.error('Cashbook delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus catatan kas.' });
  }
});

apiRouter.get('/admin/export-joomla-package', requireAdmin, (_req, res) => {
  try {
    const zipBuffer = buildJoomlaInstallPackageZip();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="pkg_donggalabahari_joomla.zip"');
    res.send(zipBuffer);
  } catch (err) {
    console.error('Export Joomla package error:', err);
    res.status(500).json({ error: 'Gagal membuat arsip paket Joomla.' });
  }
});

// Error handler for Multer / JSON parsing
apiRouter.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    res.status(400).json({ error: err.message || 'Permintaan tidak dapat diproses.' });
  }
);

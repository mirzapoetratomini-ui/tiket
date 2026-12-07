import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Copy,
  CreditCard,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShieldAlert,
  Smartphone,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Booking,
  BookingConfirmation,
  BookingSelectionRequest,
  PASSENGER_CLASSES,
  RouteSchedule,
  TicketClass,
} from '../types/index.ts';
import { buildAdminWhatsappUrl, formatDateId, formatRupiah } from '../utils/format.ts';

interface BookingSectionProps {
  settings: AppSettings;
  schedules: RouteSchedule[];
  qrisQrDataUrl: string;
  selectedRouteId: number | null;
  selectionRequest?: BookingSelectionRequest | null;
  onSelectRouteId: (id: number) => void;
  onGoToChecker: (bookingCode: string, whatsapp: string) => void;
}

export function BookingSection({
  settings,
  schedules,
  qrisQrDataUrl,
  selectedRouteId,
  selectionRequest,
  onSelectRouteId,
  onGoToChecker,
}: BookingSectionProps) {
  const [originFilter, setOriginFilter] = useState<string>('Semua');
  const [bookingMode, setBookingMode] = useState<'passenger' | 'vehicle' | 'both'>('passenger');
  const [showOfficialPoster, setShowOfficialPoster] = useState<boolean>(false);
  const [ticketClass, setTicketClass] = useState<TicketClass>('Ekonomi');
  const [dewasaCount, setDewasaCount] = useState<number>(1);
  const [anakCount, setAnakCount] = useState<number>(0);
  const [bayiCount, setBayiCount] = useState<number>(0);

  const [includeVehicle, setIncludeVehicle] = useState<boolean>(false);
  const [vehicleGolongan, setVehicleGolongan] = useState<string>('II.A');
  const [vehicleLoadType, setVehicleLoadType] = useState<'Kosong' | 'Isi'>('Kosong');
  const [vehiclePlateNumber, setVehiclePlateNumber] = useState<string>('');

  const [passengerName, setPassengerName] = useState('');
  const [passengerIdentityNo, setPassengerIdentityNo] = useState('');
  const [passengerWhatsapp, setPassengerWhatsapp] = useState('');
  const [passengerEmail, setPassengerEmail] = useState('');
  const [passengerNotes, setPassengerNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [checkoutQrUrl, setCheckoutQrUrl] = useState<string>(qrisQrDataUrl);
  const [paymentChannel, setPaymentChannel] = useState<'QRIS DANA' | 'Transfer Nomor DANA'>(
    'QRIS DANA'
  );
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [paymentProofPreviewUrl, setPaymentProofPreviewUrl] = useState<string | null>(null);
  const [copiedDanaNumber, setCopiedDanaNumber] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  useEffect(() => {
    return () => {
      if (paymentProofPreviewUrl) {
        URL.revokeObjectURL(paymentProofPreviewUrl);
      }
    };
  }, [paymentProofPreviewUrl]);

  const origins = useMemo(() => {
    const list = Array.from(new Set(schedules.map((s) => s.origin_port)));
    return ['Semua', ...list];
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    if (originFilter === 'Semua') return schedules;
    return schedules.filter((s) => s.origin_port === originFilter);
  }, [schedules, originFilter]);

  const selectedRoute = useMemo(() => {
    const found = schedules.find((s) => s.id === selectedRouteId);
    return found || filteredSchedules[0] || schedules[0] || null;
  }, [schedules, filteredSchedules, selectedRouteId]);

  useEffect(() => {
    if (selectedRoute && selectedRoute.id !== selectedRouteId) {
      onSelectRouteId(selectedRoute.id);
    }
  }, [selectedRoute, selectedRouteId, onSelectRouteId]);

  useEffect(() => {
    if (!selectionRequest) return;
    setActiveBooking(null);
    setConfirmation(null);
    setErrorMsg(null);
    setOriginFilter('Semua');

    if (selectionRequest.ticketClass) {
      setTicketClass(selectionRequest.ticketClass);
    }
    if (selectionRequest.vehicleGolongan) {
      setVehicleGolongan(selectionRequest.vehicleGolongan);
    }
    if (selectionRequest.vehicleLoadType) {
      setVehicleLoadType(selectionRequest.vehicleLoadType);
    }

    if (selectionRequest.bookingMode === 'vehicle') {
      setBookingMode('vehicle');
      setIncludeVehicle(true);
      setDewasaCount(0);
      setAnakCount(0);
      setBayiCount(0);
    } else if (selectionRequest.bookingMode === 'both') {
      setBookingMode('both');
      setIncludeVehicle(true);
      setDewasaCount((c) => (c === 0 ? 1 : c));
    } else if (selectionRequest.bookingMode === 'passenger') {
      setBookingMode('passenger');
      setIncludeVehicle(false);
      setDewasaCount((c) => (c === 0 ? 1 : c));
    }
  }, [selectionRequest]);

  const selectedVehicle = useMemo(() => {
    if (!selectedRoute || !includeVehicle) return null;
    return (
      selectedRoute.vehicle_tariffs?.find((v) => v.golongan === vehicleGolongan) ||
      selectedRoute.vehicle_tariffs?.[0] ||
      null
    );
  }, [selectedRoute, includeVehicle, vehicleGolongan]);

  // Reset muatan ke 'Kosong' jika golongan kendaraan tidak memiliki tarif 'Isi' (misal Motor II.A / II.B)
  useEffect(() => {
    if (selectedVehicle && selectedVehicle.price_isi === null && vehicleLoadType === 'Isi') {
      setVehicleLoadType('Kosong');
    }
  }, [selectedVehicle, vehicleLoadType]);

  // Pemanggilan Tarif 9 Kelas x (Dewasa/Anak/Bayi) + Kendaraan Gol. II.A - VII + Diskon Rute (Tanpa Kode Promo)
  const pricing = useMemo(() => {
    if (!selectedRoute) {
      return {
        dewasaUnit: 0,
        anakUnit: 0,
        bayiUnit: 0,
        passengerSubtotal: 0,
        vehiclePrice: 0,
        vehicleIsNego: false,
        subtotal: 0,
        discountPerPax: 0,
        totalDiscount: 0,
        total: 0,
        totalPassengers: 0,
      };
    }

    const tier = selectedRoute.passenger_tariffs?.[ticketClass] || {
      dewasa: selectedRoute.price_ekonomi,
      anak: Math.round((selectedRoute.price_ekonomi * 0.76) / 5000) * 5000,
      bayi: Math.round((selectedRoute.price_ekonomi * 0.11) / 5000) * 5000,
    };

    const totalPassengers = dewasaCount + anakCount + bayiCount;
    const passengerSubtotal =
      dewasaCount * tier.dewasa + anakCount * tier.anak + bayiCount * tier.bayi;

    const discountPerPax = Math.min(tier.dewasa, Math.max(0, selectedRoute.route_discount_amount));
    const totalDiscount = discountPerPax * (dewasaCount + anakCount);

    let vehiclePrice = 0;
    let vehicleIsNego = false;
    if (includeVehicle && selectedVehicle) {
      if (
        selectedVehicle.is_nego ||
        (selectedVehicle.price_kosong === null && selectedVehicle.price_isi === null)
      ) {
        vehicleIsNego = true;
      } else if (vehicleLoadType === 'Isi' && selectedVehicle.price_isi !== null) {
        vehiclePrice = selectedVehicle.price_isi;
      } else {
        vehiclePrice = selectedVehicle.price_kosong ?? 0;
      }
    }

    const subtotal = passengerSubtotal + vehiclePrice;
    const total = Math.max(0, subtotal - totalDiscount);

    return {
      dewasaUnit: tier.dewasa,
      anakUnit: tier.anak,
      bayiUnit: tier.bayi,
      passengerSubtotal,
      vehiclePrice,
      vehicleIsNego,
      subtotal,
      discountPerPax,
      totalDiscount,
      total,
      totalPassengers,
    };
  }, [
    selectedRoute,
    ticketClass,
    dewasaCount,
    anakCount,
    bayiCount,
    includeVehicle,
    selectedVehicle,
    vehicleLoadType,
  ]);

  const paxSummaryText = useMemo(() => {
    const parts = [
      dewasaCount > 0 ? `${dewasaCount} Dewasa` : null,
      anakCount > 0 ? `${anakCount} Anak` : null,
      bayiCount > 0 ? `${bayiCount} Bayi` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'Tidak ada penumpang (Khusus Kendaraan)';
  }, [dewasaCount, anakCount, bayiCount]);

  function handleSelectBookingMode(mode: 'passenger' | 'vehicle' | 'both') {
    setBookingMode(mode);
    setErrorMsg(null);
    if (mode === 'passenger') {
      setIncludeVehicle(false);
      if (dewasaCount + anakCount + bayiCount === 0) {
        setDewasaCount(1);
      }
    } else if (mode === 'vehicle') {
      setIncludeVehicle(true);
      setDewasaCount(0);
      setAnakCount(0);
      setBayiCount(0);
    } else {
      setIncludeVehicle(true);
      if (dewasaCount + anakCount + bayiCount === 0) {
        setDewasaCount(1);
      }
    }
  }

  async function handleCreateBooking(e: FormEvent) {
    e.preventDefault();
    if (!selectedRoute) return;
    if (pricing.totalPassengers === 0 && !includeVehicle) {
      setErrorMsg('Pilih minimal 1 penumpang atau aktifkan tiket kendaraan.');
      return;
    }
    if (pricing.vehicleIsNego) {
      setErrorMsg(
        'Tarif Alat Berat (Gol. VII) berstatus NEGO. Gunakan tombol WhatsApp Admin di bawah untuk penawaran resmi.'
      );
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/public/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routeId: selectedRoute.id,
          ticketClass,
          dewasaCount,
          anakCount,
          bayiCount,
          includeVehicle,
          vehicleGolongan: includeVehicle && selectedVehicle ? selectedVehicle.golongan : null,
          vehicleLoadType: includeVehicle && selectedVehicle ? vehicleLoadType : null,
          vehiclePlateNumber: includeVehicle ? vehiclePlateNumber.trim() || null : null,
          passengerName,
          passengerIdentityNo,
          passengerWhatsapp,
          passengerEmail,
          passengerNotes: passengerNotes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat pemesanan.');
      }
      setActiveBooking(data.booking);
      setCheckoutQrUrl(data.qris?.imageUrl || data.qris?.qrDataUrl || qrisQrDataUrl);
      setConfirmation(null);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat memesan.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSelectPaymentProof(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (paymentProofPreviewUrl) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
      setPaymentProofPreviewUrl(null);
    }
    setPaymentProofFile(file);
    setErrorMsg(null);
    if (file && file.type.startsWith('image/')) {
      setPaymentProofPreviewUrl(URL.createObjectURL(file));
    }
  }

  function handleClearPaymentProof() {
    if (paymentProofPreviewUrl) {
      URL.revokeObjectURL(paymentProofPreviewUrl);
    }
    setPaymentProofFile(null);
    setPaymentProofPreviewUrl(null);
  }

  async function handleVerifyQrisPayment() {
    if (!activeBooking) return;
    if (!paymentProofFile) {
      setErrorMsg(
        'Mohon upload bukti bayar (foto/screenshot transfer QRIS atau nomor telepon DANA) terlebih dahulu.'
      );
      return;
    }

    setErrorMsg(null);
    setVerifying(true);
    try {
      const formData = new FormData();
      formData.append('paymentChannel', paymentChannel);
      if (paymentRefInput.trim()) {
        formData.append('paymentReference', paymentRefInput.trim());
      }
      formData.append('paymentProof', paymentProofFile);

      const res = await fetch(
        `/api/public/bookings/${encodeURIComponent(activeBooking.booking_code)}/verify-qris`,
        {
          method: 'POST',
          body: formData,
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim bukti bayar & verifikasi pembayaran.');
      }
      setActiveBooking(data.booking);
      setConfirmation(data.confirmation);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Verifikasi pembayaran gagal.');
    } finally {
      setVerifying(false);
    }
  }

  function handleResetBooking() {
    setActiveBooking(null);
    setConfirmation(null);
    setPaymentRefInput('');
    setPaymentChannel('QRIS DANA');
    handleClearPaymentProof();
    setErrorMsg(null);
  }

  function handleCopyCode(code: string) {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  function handleCopyDanaNumber(phone: string) {
    navigator.clipboard?.writeText(phone).catch(() => undefined);
    setCopiedDanaNumber(true);
    setTimeout(() => setCopiedDanaNumber(false), 1800);
  }

  if (schedules.length === 0) {
    return (
      <section className="px-4 py-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            Jadwal Pelayaran Belum Tersedia
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Silakan hubungi Admin {settings.owner_name} di WhatsApp{' '}
            {settings.admin_whatsapp_display}.
          </p>
        </div>
      </section>
    );
  }

  const formatBookingPax = (b: Booking) => {
    const parts = [
      b.dewasa_count > 0 ? `${b.dewasa_count} Dewasa` : null,
      b.anak_count > 0 ? `${b.anak_count} Anak` : null,
      b.bayi_count > 0 ? `${b.bayi_count} Bayi` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : `${b.passenger_count} orang`;
  };

  return (
    <section id="booking-section" className="px-4 py-4">
      <div className="mb-3 flex flex-col gap-2.5">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-950">
            Pemesanan Tiket Penumpang & Kendaraan
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Pilih rute, jenis tiket (9 kelas penumpang & 12 golongan kendaraan), lalu bayar via
            QRIS atau transfer DANA.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowOfficialPoster((v) => !v)}
          className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          {showOfficialPoster ? 'Tutup Tabel Tarif Resmi DLU' : 'Lihat Tabel Tarif Resmi DLU'}
        </button>
      </div>

      {showOfficialPoster && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-950">
                Daftar Tarif Tiket Penumpang & Kendaraan KM. Dharma Kencana V (Update 01 Oktober 2026)
              </h3>
              <p className="text-xs text-slate-600">
                PT. Dharma Lautan Utama — Rute Donggala - Surabaya & Donggala - Balikpapan
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOfficialPoster(false)}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              Sembunyikan
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <img
              src="/assets/aistudio/931942518_10228735740778003_6415094793774513179_n_d23696d2.jpg"
              alt="Daftar Tarif Tiket Penumpang dan Kendaraan KM. Dharma Kencana V"
              referrerPolicy="no-referrer"
              className="mx-auto max-h-[640px] w-auto object-contain"
            />
          </div>
        </div>
      )}

      {activeBooking ? (
        <div className="space-y-4">
          {/* Payment / Confirmation Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            {confirmation && activeBooking.payment_status === 'paid' ? (
              <div>
                  <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-950">
                      Pembayaran ({activeBooking.payment_method}) Terverifikasi
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Bukti bayar telah diterima dan pemasukan tercatat ke kas usaha{' '}
                      {settings.app_name}.
                    </p>
                  </div>
                </div>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Kode Pemesanan Anda</p>
                      <p className="font-mono mt-0.5 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                        {activeBooking.booking_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeBooking.booking_code)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <Copy className="h-4 w-4" />
                      <span>{copiedCode ? 'Tersalin' : 'Salin Kode'}</span>
                    </button>
                  </div>
                  {activeBooking.payment_proof_name && (
                    <p className="mt-2 text-xs font-medium text-emerald-800">
                      Bukti bayar terlampir: {activeBooking.payment_proof_name}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-slate-600">
                    Status E-Tiket:{' '}
                    <strong className="text-slate-900">Menunggu Penerbitan Reseller</strong>.
                    Konfirmasi pemesanan dikirim tanpa lampiran E-Tiket penuh otomatis; dokumen
                    E-Tiket resmi dapat diunduh setelah diterbitkan oleh tim reseller.
                  </p>
                </div>

                <div className="mt-5 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Konfirmasi Pemesanan ke WhatsApp & Email Pelanggan
                  </p>

                  <div className="flex flex-col gap-2.5">
                    <a
                      href={confirmation.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Kirim Konfirmasi ke WhatsApp</span>
                    </a>

                    <a
                      href={`mailto:${encodeURIComponent(activeBooking.passenger_email)}?subject=${encodeURIComponent(confirmation.emailSubject)}&body=${encodeURIComponent(confirmation.emailBody)}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                    >
                      <Mail className="h-4 w-4" />
                      <span>Buka Draft Email Konfirmasi</span>
                    </a>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-semibold text-slate-700">
                      Ringkasan Pesan Konfirmasi ({activeBooking.passenger_email})
                    </p>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-600">
                      {confirmation.whatsappMessage}
                    </pre>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2.5 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() =>
                      onGoToChecker(activeBooking.booking_code, activeBooking.passenger_whatsapp)
                    }
                    className="min-h-[44px] rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
                  >
                    Pantau Status & Unduh E-Tiket
                  </button>
                  <button
                    type="button"
                    onClick={handleResetBooking}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Buat Pemesanan Baru
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-medium text-sky-800">
                      Pembayaran via QRIS atau Nomor Telepon DANA
                    </p>
                    <h3 className="font-display mt-0.5 text-lg font-bold text-slate-950">
                      Selesaikan Pembayaran Tiket
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Kode Pemesanan</p>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {activeBooking.booking_code}
                    </p>
                  </div>
                </div>

                {/* Pilihan Metode Bayar: QRIS vs Nomor Telepon */}
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPaymentChannel('QRIS DANA')}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      paymentChannel === 'QRIS DANA'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <QrCode className="h-4 w-4 text-sky-700" />
                    <span>Bayar via QRIS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentChannel('Transfer Nomor DANA')}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      paymentChannel === 'Transfer Nomor DANA'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 text-sky-700" />
                    <span>Nomor Telepon ({settings.qris_dana_number})</span>
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Atas: Detail QRIS atau Nomor Telepon */}
                  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4">
                    {paymentChannel === 'QRIS DANA' ? (
                      <>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <QrCode className="h-4 w-4 text-sky-700" />
                          <span>Scan QRIS DANA</span>
                        </div>
                        <img
                          src={settings.qris_image_url || checkoutQrUrl}
                          alt="QRIS DANA"
                          referrerPolicy="no-referrer"
                          className="mt-3 h-48 w-48 rounded-lg border border-slate-200 bg-white object-contain p-2"
                        />
                        <p className="mt-2.5 text-center text-xs font-semibold text-slate-900">
                          {settings.qris_merchant_name}
                        </p>
                        <p className="font-mono mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          NMID: {settings.qris_nmid}
                        </p>
                      </>
                    ) : (
                      <div className="flex w-full flex-col items-center py-2 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                          <Smartphone className="h-6 w-6" />
                        </div>
                        <p className="mt-3 text-xs font-semibold text-slate-700">
                          Transfer ke Nomor Telepon / DANA
                        </p>
                        <p className="font-mono mt-1.5 text-xl font-bold tracking-tight text-slate-950 tabular-nums">
                          {settings.qris_dana_number}
                        </p>
                        <p className="mt-1 text-xs font-medium text-slate-700">
                          a/n {settings.qris_merchant_name}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopyDanaNumber(settings.qris_dana_number)}
                          className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>{copiedDanaNumber ? 'Nomor Tersalin' : 'Salin Nomor DANA'}</span>
                        </button>
                        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                          Kirim transfer DANA / e-Wallet / m-Banking ke nomor di atas, lalu unggah
                          bukti transfer di bawah.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Bawah: Nominal + Upload Bukti Bayar + Konfirmasi */}
                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs text-slate-500">Total yang Harus Dibayar</p>
                      <p className="font-mono mt-1 text-2xl font-bold text-slate-950 tabular-nums">
                        {formatRupiah(activeBooking.total_amount)}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {paymentChannel === 'QRIS DANA'
                          ? 'Scan QRIS di samping via DANA, m-Banking, atau e-Wallet sesuai nominal persis.'
                          : `Transfer ke nomor DANA ${settings.qris_dana_number} sesuai nominal persis.`}
                      </p>
                    </div>

                    {/* Upload Bukti Bayar */}
                    <div>
                      <label
                        htmlFor="payment-proof-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Upload Bukti Bayar (Wajib — Screenshot QRIS / Transfer Nomor DANA)
                      </label>
                      {!paymentProofFile ? (
                        <label
                          htmlFor="payment-proof-input"
                          className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-center transition-colors hover:border-sky-600 hover:bg-sky-50/40"
                        >
                          <Upload className="h-5 w-5 text-sky-700" />
                          <span className="mt-1.5 text-xs font-semibold text-slate-800">
                            Pilih Foto / Screenshot / PDF Bukti Bayar
                          </span>
                          <span className="mt-0.5 text-[11px] text-slate-500">
                            Format: JPG, PNG, WEBP, atau PDF (Maks 6 MB)
                          </span>
                          <input
                            id="payment-proof-input"
                            type="file"
                            accept="image/png,image/jpeg,image/webp,.pdf"
                            onChange={handleSelectPaymentProof}
                            className="sr-only"
                          />
                        </label>
                      ) : (
                        <div className="mt-1.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-emerald-950">
                                {paymentProofFile.name}
                              </p>
                              <p className="text-[11px] text-emerald-700">
                                {(paymentProofFile.size / 1024).toFixed(0)} KB · Siap dikirim
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={handleClearPaymentProof}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-white"
                              aria-label="Hapus bukti bayar"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          {paymentProofPreviewUrl && (
                            <img
                              src={paymentProofPreviewUrl}
                              alt="Pratinjau bukti bayar"
                              className="mt-2.5 max-h-40 w-full rounded-lg border border-slate-200 bg-white object-contain"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="qris-ref-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Nomor Referensi / ID Transaksi (Opsional)
                      </label>
                      <input
                        id="qris-ref-input"
                        type="text"
                        value={paymentRefInput}
                        onChange={(e) => setPaymentRefInput(e.target.value)}
                        placeholder="Contoh: DANA-20261206-8821"
                        className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
                      />
                    </div>

                    {errorMsg && (
                      <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className="flex flex-col gap-2.5">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={handleVerifyQrisPayment}
                        className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-60"
                      >
                        <CreditCard className="h-4 w-4" />
                        <span>
                          {verifying ? 'Mengirim Bukti Bayar...' : 'Kirim Bukti Bayar & Selesaikan'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleResetBooking}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Summary Card */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-4">
            <h4 className="font-display text-base font-bold text-slate-950">
              Ringkasan Pemesanan
            </h4>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Rute</dt>
                <dd className="text-right font-semibold text-slate-900">
                  {activeBooking.origin_port} → {activeBooking.destination_port}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Kapal & Jadwal</dt>
                <dd className="text-right text-slate-900">
                  {activeBooking.ship_name} · {formatDateId(activeBooking.departure_date)}{' '}
                  <span className="font-mono">{activeBooking.departure_time}</span>
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Kelas & Penumpang</dt>
                <dd className="text-right text-slate-900 tabular-nums">
                  {activeBooking.passenger_count > 0
                    ? `${activeBooking.ticket_class} (${formatBookingPax(activeBooking)})`
                    : 'Tidak ada penumpang'}
                </dd>
              </div>
              {activeBooking.vehicle_golongan && (
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Tiket Kendaraan</dt>
                  <dd className="text-right text-slate-900">
                    Gol. {activeBooking.vehicle_golongan} ({activeBooking.vehicle_load_type || 'Kosong'})
                    <div className="text-xs text-slate-500">
                      {activeBooking.vehicle_label}
                      {activeBooking.vehicle_plate_number
                        ? ` · ${activeBooking.vehicle_plate_number}`
                        : ''}
                    </div>
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Pemesan</dt>
                <dd className="text-right text-slate-900">
                  {activeBooking.passenger_name} · {activeBooking.passenger_whatsapp}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {formatRupiah(activeBooking.subtotal_amount)}
                </dd>
              </div>
              {activeBooking.total_discount > 0 && (
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-amber-700">Diskon Langsung Rute</dt>
                  <dd className="font-mono font-medium text-amber-700 tabular-nums">
                    - {formatRupiah(activeBooking.total_discount)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 pt-1">
                <dt className="font-semibold text-slate-950">Total Pembayaran</dt>
                <dd className="font-mono text-lg font-bold text-sky-800 tabular-nums">
                  {formatRupiah(activeBooking.total_amount)}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Form Column */}
          <form
            onSubmit={handleCreateBooking}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4"
          >
            {/* Step 1: Origin filter & Route select (ringkas tanpa harga) */}
            <div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  1. Pilih Pelabuhan Asal & Rute Keberangkatan
                </label>
                <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 no-scrollbar">
                  {origins.map((orig) => (
                    <button
                      key={orig}
                      type="button"
                      onClick={() => setOriginFilter(orig)}
                      className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        originFilter === orig
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {orig}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2">
                {filteredSchedules.map((route) => {
                  const isSelected = selectedRoute?.id === route.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => onSelectRouteId(route.id)}
                      className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-sky-700 bg-sky-50/80 ring-1 ring-sky-700'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-slate-950">
                          {route.origin_port} → {route.destination_port}
                        </span>
                        <span className="font-mono text-xs font-semibold text-sky-800 tabular-nums">
                          {route.departure_time}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {route.ship_name} · {formatDateId(route.departure_date)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Kategori Tiket (Ringkas) */}
            <div className="border-t border-slate-200 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                2. Kategori Tiket
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectBookingMode('passenger')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    bookingMode === 'passenger'
                      ? 'border-sky-700 bg-sky-50/90 text-sky-950 ring-1 ring-sky-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                  <span>Penumpang</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectBookingMode('vehicle')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    bookingMode === 'vehicle'
                      ? 'border-sky-700 bg-sky-50/90 text-sky-950 ring-1 ring-sky-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Car className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                  <span>Kendaraan</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectBookingMode('both')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    bookingMode === 'both'
                      ? 'border-sky-700 bg-sky-50/90 text-sky-950 ring-1 ring-sky-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                  <Car className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                  <span className="truncate">Keduanya</span>
                </button>
              </div>
            </div>

            {/* Step 3: 9 Passenger Classes & Age Tiers (Harga muncul di jenis tiket) */}
            {bookingMode !== 'vehicle' && (
              <>
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      3. Pilih Jenis Tiket Penumpang (Harga sesuai Rute)
                    </label>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {selectedRoute?.seats_available || 0} kursi tersedia
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {PASSENGER_CLASSES.map((cls) => {
                      const tier = selectedRoute?.passenger_tariffs?.[cls];
                      const dewasaPrice = tier?.dewasa ?? selectedRoute?.price_ekonomi ?? 0;
                      const anakPrice = tier?.anak ?? 0;
                      const bayiPrice = tier?.bayi ?? 0;
                      const active = ticketClass === cls;
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => setTicketClass(cls)}
                          className={`flex min-h-[64px] flex-col items-start justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-sky-700 bg-sky-50/90 text-sky-950 ring-1 ring-sky-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span className="text-xs font-bold leading-tight">{cls}</span>
                          <div className="mt-1 w-full">
                            <span className="font-mono block text-xs font-bold text-sky-800 tabular-nums">
                              {formatRupiah(dewasaPrice)}
                            </span>
                            <span className="font-mono block text-[10px] text-slate-500 tabular-nums">
                              Ank {formatRupiah(anakPrice)} · Byi {formatRupiah(bayiPrice)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <label className="block text-xs font-semibold text-slate-700">
                    4. Jumlah Penumpang ({ticketClass})
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 gap-2">
                    {/* Dewasa */}
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">Dewasa</p>
                        <p className="font-mono text-[11px] font-medium text-sky-800 tabular-nums">
                          {formatRupiah(pricing.dewasaUnit)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          aria-label="Kurangi Dewasa"
                          onClick={() => setDewasaCount((c) => Math.max(0, c - 1))}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-mono min-w-[2rem] text-center text-base font-bold text-slate-950 tabular-nums">
                          {dewasaCount}
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah Dewasa"
                          onClick={() => setDewasaCount((c) => Math.min(20, c + 1))}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Anak */}
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">Anak</p>
                        <p className="font-mono text-[11px] font-medium text-sky-800 tabular-nums">
                          {formatRupiah(pricing.anakUnit)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          aria-label="Kurangi Anak"
                          onClick={() => setAnakCount((c) => Math.max(0, c - 1))}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-mono min-w-[2rem] text-center text-base font-bold text-slate-950 tabular-nums">
                          {anakCount}
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah Anak"
                          onClick={() => setAnakCount((c) => Math.min(20, c + 1))}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Bayi */}
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">Bayi</p>
                        <p className="font-mono text-[11px] font-medium text-sky-800 tabular-nums">
                          {formatRupiah(pricing.bayiUnit)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          aria-label="Kurangi Bayi"
                          onClick={() => setBayiCount((c) => Math.max(0, c - 1))}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-mono min-w-[2rem] text-center text-base font-bold text-slate-950 tabular-nums">
                          {bayiCount}
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah Bayi"
                          onClick={() => setBayiCount((c) => Math.min(20, c + 1))}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Tiket Kendaraan (Golongan II.A - VII) */}
            {includeVehicle && selectedRoute && (
              <div className="border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Car className="h-4 w-4 text-sky-700" />
                    <span className="text-xs font-semibold text-slate-700">
                      {bookingMode === 'vehicle' ? '3.' : '5.'} Pilih Jenis Tiket Kendaraan
                      (Golongan II.A – VII)
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">Klik tarif Kosong / Isi</span>
                </div>

                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-[11px] text-slate-700">
                      <tr>
                        <th className="px-3 py-2.5 font-bold">Jenis Tiket Kendaraan</th>
                        <th className="px-2.5 py-2.5 font-bold text-center">Gol</th>
                        <th className="px-2.5 py-2.5 font-bold text-right">Kosong</th>
                        <th className="px-2.5 py-2.5 font-bold text-right">Isi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {(selectedRoute.vehicle_tariffs || []).map((v) => {
                        const isRowSelected = vehicleGolongan === v.golongan;
                        return (
                          <tr
                            key={v.golongan}
                            onClick={() => {
                              setVehicleGolongan(v.golongan);
                              if (v.price_isi === null) setVehicleLoadType('Kosong');
                            }}
                            className={`cursor-pointer transition-colors ${
                              isRowSelected ? 'bg-sky-50/90' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-3 py-2 font-medium text-slate-900">
                              <span className="block leading-snug">{v.label}</span>
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono font-bold text-slate-800 whitespace-nowrap">
                              {v.golongan}
                            </td>
                            <td className="px-2 py-1.5 text-right whitespace-nowrap">
                              {v.is_nego ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVehicleGolongan(v.golongan);
                                    setVehicleLoadType('Kosong');
                                  }}
                                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-bold ${
                                    isRowSelected
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                                  }`}
                                >
                                  NEGO
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVehicleGolongan(v.golongan);
                                    setVehicleLoadType('Kosong');
                                  }}
                                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                                    isRowSelected && vehicleLoadType === 'Kosong'
                                      ? 'bg-sky-700 text-white'
                                      : 'bg-slate-100 text-slate-900 hover:bg-sky-100'
                                  }`}
                                >
                                  {formatRupiah(v.price_kosong ?? 0)}
                                </button>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-right whitespace-nowrap">
                              {v.is_nego ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVehicleGolongan(v.golongan);
                                    setVehicleLoadType('Isi');
                                  }}
                                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-bold ${
                                    isRowSelected
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                                  }`}
                                >
                                  NEGO
                                </button>
                              ) : v.price_isi !== null ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVehicleGolongan(v.golongan);
                                    setVehicleLoadType('Isi');
                                  }}
                                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                                    isRowSelected && vehicleLoadType === 'Isi'
                                      ? 'bg-sky-700 text-white'
                                      : 'bg-slate-100 text-slate-900 hover:bg-sky-100'
                                  }`}
                                >
                                  {formatRupiah(v.price_isi)}
                                </button>
                              ) : (
                                <span className="inline-block px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
                                  -
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {selectedVehicle && !selectedVehicle.is_nego && (
                  <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div>
                      <p className="text-xs font-semibold text-slate-700">
                        Kendaraan Dipilih: Gol. {selectedVehicle.golongan}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">{selectedVehicle.label}</p>
                      <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                        <button
                          type="button"
                          onClick={() => setVehicleLoadType('Kosong')}
                          className={`min-h-[38px] rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                            vehicleLoadType === 'Kosong'
                              ? 'bg-sky-700 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Kosong
                        </button>
                        <button
                          type="button"
                          disabled={selectedVehicle.price_isi === null}
                          onClick={() => setVehicleLoadType('Isi')}
                          className={`min-h-[38px] rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                            selectedVehicle.price_isi === null
                              ? 'cursor-not-allowed text-slate-300'
                              : vehicleLoadType === 'Isi'
                              ? 'bg-sky-700 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {selectedVehicle.price_isi === null ? 'Isi (-)' : 'Isi Muatan'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="vehicle-plate"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Nomor Polisi / Plat Kendaraan (Opsional)
                      </label>
                      <input
                        id="vehicle-plate"
                        type="text"
                        value={vehiclePlateNumber}
                        onChange={(e) => setVehiclePlateNumber(e.target.value.toUpperCase())}
                        placeholder="Contoh: DN 1234 AB"
                        className="font-mono mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-sky-700 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {pricing.vehicleIsNego && (
                  <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <p className="font-semibold">
                      Golongan VII (Alat Berat) — Tarif Negosiasi (NEGO)
                    </p>
                    <p className="mt-1 leading-relaxed text-amber-900">
                      Pengiriman alat berat dihitung berdasarkan dimensi dan tonase muatan.
                      Silakan hubungi Admin {settings.owner_name} langsung via WhatsApp untuk
                      konfirmasi tarif & pemesanan.
                    </p>
                    <a
                      href={buildAdminWhatsappUrl(
                        settings.admin_whatsapp,
                        `Halo Admin ${settings.owner_name}, saya ingin menanyakan tarif NEGO Alat Berat (Gol. VII) untuk rute ${selectedRoute.origin_port} -> ${selectedRoute.destination_port} (${selectedRoute.ship_name}, ${formatDateId(selectedRoute.departure_date)}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Tanya Tarif NEGO ke WhatsApp ({settings.admin_whatsapp_display})</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Step 5: Passenger Data (NO Promo Code input field) */}
            <div className="space-y-3 border-t border-slate-200 pt-5">
              <p className="text-xs font-semibold text-slate-700">
                {bookingMode === 'vehicle' ? '4.' : bookingMode === 'both' ? '6.' : '5.'} Data
                Pemesan Utama (untuk Konfirmasi WhatsApp & Email)
              </p>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label htmlFor="pax-name" className="block text-xs font-medium text-slate-600">
                    Nama Lengkap Sesuai KTP
                  </label>
                  <input
                    id="pax-name"
                    type="text"
                    required
                    value={passengerName}
                    onChange={(e) => setPassengerName(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzan"
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="pax-nik" className="block text-xs font-medium text-slate-600">
                    NIK / Nomor Identitas
                  </label>
                  <input
                    id="pax-nik"
                    type="text"
                    required
                    value={passengerIdentityNo}
                    onChange={(e) => setPassengerIdentityNo(e.target.value)}
                    placeholder="16 digit NIK KTP"
                    className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="pax-wa" className="block text-xs font-medium text-slate-600">
                    Nomor WhatsApp Aktif
                  </label>
                  <input
                    id="pax-wa"
                    type="tel"
                    required
                    value={passengerWhatsapp}
                    onChange={(e) => setPassengerWhatsapp(e.target.value)}
                    placeholder="0852xxxxxxxx"
                    className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="pax-email" className="block text-xs font-medium text-slate-600">
                    Email Konfirmasi
                  </label>
                  <input
                    id="pax-email"
                    type="email"
                    required
                    value={passengerEmail}
                    onChange={(e) => setPassengerEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pax-notes" className="block text-xs font-medium text-slate-600">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  id="pax-notes"
                  type="text"
                  value={passengerNotes}
                  onChange={(e) => setPassengerNotes(e.target.value)}
                  placeholder="Contoh: Dekat tangga / muatan barang pecah belah"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedRoute || pricing.vehicleIsNego}
              className="w-full min-h-[48px] rounded-xl bg-sky-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-60"
            >
              {pricing.vehicleIsNego
                ? 'Hubungi Admin via WhatsApp untuk Tarif NEGO'
                : submitting
                ? 'Menyiapkan Checkout QRIS DANA...'
                : 'Lanjut ke Pembayaran QRIS DANA'}
            </button>
          </form>

          {/* Auto Fare & Schedule Preview Card */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-sky-800">Rincian Tarif & Jadwal Otomatis</p>
            {selectedRoute && (
              <>
                <h3 className="font-display mt-1 text-lg font-bold text-slate-950">
                  {selectedRoute.origin_port} → {selectedRoute.destination_port}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {selectedRoute.ship_name} · {selectedRoute.operator_name}
                </p>

                <dl className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Berangkat</dt>
                    <dd className="text-right font-medium text-slate-900 tabular-nums">
                      {formatDateId(selectedRoute.departure_date)} · {selectedRoute.departure_time}{' '}
                      WITA
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Estimasi Tiba</dt>
                    <dd className="text-right text-slate-700">{selectedRoute.arrival_estimate}</dd>
                  </div>
                  {bookingMode !== 'vehicle' && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Jenis Tiket / Kelas</dt>
                      <dd className="text-right">
                        <span className="block font-semibold text-slate-900">{ticketClass}</span>
                        <span className="font-mono block text-[11px] text-slate-500 tabular-nums">
                          Dws {formatRupiah(pricing.dewasaUnit)} · Ank{' '}
                          {formatRupiah(pricing.anakUnit)} · Byi {formatRupiah(pricing.bayiUnit)}
                        </span>
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Rincian Penumpang</dt>
                    <dd className="text-right text-slate-900 tabular-nums">{paxSummaryText}</dd>
                  </div>
                  {pricing.passengerSubtotal > 0 && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Subtotal Penumpang</dt>
                      <dd className="font-mono text-slate-900 tabular-nums">
                        {formatRupiah(pricing.passengerSubtotal)}
                      </dd>
                    </div>
                  )}

                  {includeVehicle && selectedVehicle && (
                    <div className="flex justify-between gap-4 border-t border-slate-100 pt-2">
                      <dt className="text-slate-500">
                        Kendaraan Gol. {selectedVehicle.golongan} (
                        {selectedVehicle.is_nego ? 'NEGO' : vehicleLoadType})
                      </dt>
                      <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                        {pricing.vehicleIsNego ? 'NEGO' : formatRupiah(pricing.vehiclePrice)}
                      </dd>
                    </div>
                  )}

                  {pricing.totalDiscount > 0 && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-amber-700">
                        {selectedRoute.route_discount_label || 'Diskon Langsung Rute'}
                      </dt>
                      <dd className="font-mono font-semibold text-amber-700 tabular-nums">
                        - {formatRupiah(pricing.totalDiscount)}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm font-semibold text-slate-900">
                      Total Bayar QRIS DANA
                    </span>
                    <span className="font-mono text-2xl font-bold text-sky-800 tabular-nums">
                      {pricing.vehicleIsNego ? 'NEGO' : formatRupiah(pricing.total)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    Setelah pembayaran QRIS DANA diverifikasi, Anda menerima Konfirmasi Pemesanan &
                    Kode Pemesanan via WhatsApp/Email. E-Tiket resmi diterbitkan terpisah melalui
                    sistem reseller dan diunduh di menu Cek Tiket.
                  </p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

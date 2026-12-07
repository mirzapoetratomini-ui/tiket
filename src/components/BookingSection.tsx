import { FormEvent, useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import {
  AppSettings,
  Booking,
  BookingConfirmation,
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
  onSelectRouteId: (id: number) => void;
  onGoToChecker: (bookingCode: string, whatsapp: string) => void;
}

export function BookingSection({
  settings,
  schedules,
  qrisQrDataUrl,
  selectedRouteId,
  onSelectRouteId,
  onGoToChecker,
}: BookingSectionProps) {
  const [originFilter, setOriginFilter] = useState<string>('Semua');
  const [ticketClass, setTicketClass] = useState<TicketClass>('Ekonomi');
  const [dewasaCount, setDewasaCount] = useState<number>(1);
  const [anakCount, setAnakCount] = useState<number>(0);
  const [bayiCount, setBayiCount] = useState<number>(0);

  const [includeVehicle, setIncludeVehicle] = useState<boolean>(false);
  const [vehicleGolongan, setVehicleGolongan] = useState<string>('III.A');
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
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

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
    return parts.length > 0 ? parts.join(', ') : 'Tidak ada penumpang';
  }, [dewasaCount, anakCount, bayiCount]);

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

  async function handleVerifyQrisPayment() {
    if (!activeBooking) return;
    setErrorMsg(null);
    setVerifying(true);
    try {
      const res = await fetch(
        `/api/public/bookings/${encodeURIComponent(activeBooking.booking_code)}/verify-qris`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paymentReference: paymentRefInput.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memverifikasi pembayaran QRIS DANA.');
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
    setErrorMsg(null);
  }

  function handleCopyCode(code: string) {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  if (schedules.length === 0) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            Jadwal Pelayaran Belum Tersedia
          </p>
          <p className="mt-1 text-sm text-slate-600">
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
    <section id="booking-section" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            Pemesanan Tiket Penumpang & Kendaraan
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pilih rute, salah satu dari 9 kelas penumpang (Dewasa/Anak/Bayi), serta tiket kendaraan
            Golongan II.A sampai VII secara otomatis.
          </p>
        </div>
      </div>

      {activeBooking ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: QRIS DANA or Verified Confirmation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
            {confirmation && activeBooking.payment_status === 'paid' ? (
              <div>
                <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-950">
                      Pembayaran QRIS DANA Terverifikasi
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Pemasukan telah tercatat otomatis ke kas usaha {settings.app_name}.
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

                  <div className="flex flex-col gap-2.5 sm:flex-row">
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

                <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-4">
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
                    <p className="text-xs font-medium text-sky-800">Checkout QRIS DANA Resmi</p>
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

                <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <QrCode className="h-4 w-4 text-sky-700" />
                      <span>QRIS DANA</span>
                    </div>
                    <img
                      src={settings.qris_image_url || checkoutQrUrl}
                      alt="QRIS DANA Donggala Bahari Express"
                      referrerPolicy="no-referrer"
                      className="mt-3 h-48 w-48 rounded-lg border border-slate-200 bg-white object-contain p-2"
                    />
                    <p className="mt-2.5 text-center text-xs font-semibold text-slate-900">
                      {settings.qris_merchant_name}
                    </p>
                    <p className="font-mono mt-0.5 text-[11px] text-slate-500 tabular-nums">
                      NMID: {settings.qris_nmid} · DANA {settings.qris_dana_number}
                    </p>
                  </div>

                  <div className="space-y-4 sm:col-span-7">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs text-slate-500">Total yang Harus Dibayar</p>
                      <p className="font-mono mt-1 text-2xl font-bold text-slate-950 tabular-nums">
                        {formatRupiah(activeBooking.total_amount)}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Scan QRIS di atas melalui aplikasi DANA, m-Banking, atau e-Wallet apa saja
                        sesuai nominal persis.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="qris-ref-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Nomor Referensi / ID Transaksi DANA (Opsional)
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

                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={handleVerifyQrisPayment}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-60"
                      >
                        <CreditCard className="h-4 w-4" />
                        <span>
                          {verifying ? 'Memverifikasi...' : 'Verifikasi & Catat Pembayaran'}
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

          {/* Right: Summary */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Form Column */}
          <form
            onSubmit={handleCreateBooking}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7"
          >
            {/* Step 1: Origin filter & Route select */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  1. Pilih Pelabuhan Asal & Rute Keberangkatan
                </label>
                <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                  {origins.map((orig) => (
                    <button
                      key={orig}
                      type="button"
                      onClick={() => setOriginFilter(orig)}
                      className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {filteredSchedules.map((route) => {
                  const isSelected = selectedRoute?.id === route.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => onSelectRouteId(route.id)}
                      className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'border-sky-700 bg-sky-50/70'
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
                      <p className="mt-1 text-xs text-slate-600">
                        {route.ship_name} · {formatDateId(route.departure_date)}
                      </p>
                      <div className="mt-2 flex w-full items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          Ekonomi {formatRupiah(route.price_ekonomi)}
                        </span>
                        {route.route_discount_amount > 0 && (
                          <span className="font-medium text-amber-700 tabular-nums">
                            Diskon {formatRupiah(route.route_discount_amount)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: 9 Passenger Classes */}
            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  2. Pilih Kelas Penumpang (9 Kategori DLU)
                </label>
                <span className="text-xs text-slate-500 tabular-nums">
                  Tersedia {selectedRoute?.seats_available || 0} kursi
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PASSENGER_CLASSES.map((cls) => {
                  const classPrice =
                    selectedRoute?.passenger_tariffs?.[cls]?.dewasa ??
                    selectedRoute?.price_ekonomi ??
                    0;
                  const active = ticketClass === cls;
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setTicketClass(cls)}
                      className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-sky-700 bg-sky-50/80 text-sky-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">{cls}</span>
                      <span className="font-mono mt-0.5 text-[11px] font-medium text-sky-800 tabular-nums">
                        {formatRupiah(classPrice)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Age Tiers (Dewasa / Anak / Bayi) */}
            <div className="border-t border-slate-200 pt-5">
              <label className="block text-xs font-semibold text-slate-700">
                3. Jumlah Penumpang Berdasarkan Usia ({ticketClass})
              </label>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {/* Dewasa */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-col sm:items-stretch sm:gap-2">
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
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-col sm:items-stretch sm:gap-2">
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
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-col sm:items-stretch sm:gap-2">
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

            {/* Step 4: Tiket Kendaraan (Golongan II.A - VII) */}
            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Car className="h-4 w-4 text-sky-700" />
                  <span className="text-xs font-semibold text-slate-700">
                    4. Tiket Kendaraan (Opsional — Golongan II.A s/d VII)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIncludeVehicle((v) => !v)}
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    includeVehicle
                      ? 'border-sky-700 bg-sky-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {includeVehicle ? 'Kendaraan Disertakan' : '+ Tambah Kendaraan'}
                </button>
              </div>

              {includeVehicle && selectedRoute && (
                <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div>
                    <label
                      htmlFor="vehicle-gol-select"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Pilih Golongan & Jenis Kendaraan
                    </label>
                    <select
                      id="vehicle-gol-select"
                      value={vehicleGolongan}
                      onChange={(e) => setVehicleGolongan(e.target.value)}
                      className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-sky-700 focus:outline-none"
                    >
                      {(selectedRoute.vehicle_tariffs || []).map((v) => {
                        const priceText = v.is_nego
                          ? 'NEGO'
                          : v.price_isi !== null
                          ? `Kosong ${formatRupiah(v.price_kosong ?? 0)} / Isi ${formatRupiah(v.price_isi)}`
                          : `${formatRupiah(v.price_kosong ?? 0)}`;
                        return (
                          <option key={v.golongan} value={v.golongan}>
                            Gol. {v.golongan} — {v.label} ({priceText})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {selectedVehicle && !selectedVehicle.is_nego && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Kondisi Muatan Kendaraan
                        </label>
                        <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setVehicleLoadType('Kosong')}
                            className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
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
                            className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                              selectedVehicle.price_isi === null
                                ? 'cursor-not-allowed text-slate-300'
                                : vehicleLoadType === 'Isi'
                                ? 'bg-sky-700 text-white'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {selectedVehicle.price_isi === null ? 'Isi (N/A)' : 'Isi Muatan'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="vehicle-plate"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Nomor Polisi / Plat Kendaraan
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
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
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
            </div>

            {/* Step 5: Passenger Data (NO Promo Code input field) */}
            <div className="space-y-3 border-t border-slate-200 pt-5">
              <p className="text-xs font-semibold text-slate-700">
                5. Data Pemesan Utama (untuk Konfirmasi WhatsApp & Email)
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

          {/* Auto Fare & Schedule Preview Column */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 lg:self-start">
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
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Kelas Penumpang</dt>
                    <dd className="text-right font-semibold text-slate-900">{ticketClass}</dd>
                  </div>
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

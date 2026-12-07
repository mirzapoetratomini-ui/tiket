import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Download, MessageCircle, Search } from 'lucide-react';
import { AppSettings, Booking, BookingConfirmation } from '../types/index.ts';
import { buildAdminWhatsappUrl, formatDateId, formatRupiah } from '../utils/format.ts';

interface TicketCheckerProps {
  settings: AppSettings;
  initialCode?: string;
  initialWhatsapp?: string;
}

export function TicketChecker({
  settings,
  initialCode = '',
  initialWhatsapp = '',
}: TicketCheckerProps) {
  const [code, setCode] = useState(initialCode);
  const [whatsapp, setWhatsapp] = useState(initialWhatsapp);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    booking: Booking;
    confirmation: BookingConfirmation | null;
    downloadUrl: string | null;
  } | null>(null);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
    if (initialWhatsapp) setWhatsapp(initialWhatsapp);
  }, [initialCode, initialWhatsapp]);

  async function handleLookup(e?: FormEvent) {
    if (e) e.preventDefault();
    if (!code.trim() || !whatsapp.trim()) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const params = new URLSearchParams({
        code: code.trim(),
        whatsapp: whatsapp.trim(),
      });
      const res = await fetch(`/api/public/bookings/lookup?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Data pemesanan tidak ditemukan.');
      }
      setResult(data);
    } catch (err: unknown) {
      setResult(null);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memeriksa status tiket.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="px-4 py-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="font-display text-lg font-bold tracking-tight text-slate-950">
          Cek Status & Unduh E-Tiket
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Masukkan Kode Pemesanan dan Nomor WhatsApp untuk memantau proses penerbitan serta
          mengunduh berkas E-Tiket resmi.
        </p>

        <form onSubmit={handleLookup} className="mt-4 grid grid-cols-1 gap-3">
          <div>
            <label htmlFor="lookup-code" className="block text-xs font-semibold text-slate-700">
              Kode Pemesanan
            </label>
            <input
              id="lookup-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Contoh: DBE-2612-001"
              className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lookup-wa" className="block text-xs font-semibold text-slate-700">
              Nomor WhatsApp Pemesan
            </label>
            <input
              id="lookup-wa"
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="0852xxxxxxxx"
              className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? 'Mencari...' : 'Periksa Tiket'}</span>
          </button>
        </form>

        <p className="mt-3 text-xs text-slate-500">
          Contoh uji coba: Kode <span className="font-mono font-semibold">DBE-2612-001</span> ·
          WhatsApp <span className="font-mono font-semibold">085241008812</span>
        </p>

        {errorMsg && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-5 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {result.booking.booking_code}
                </p>
                <p className="text-sm text-slate-600">
                  {result.booking.passenger_name} · {result.booking.origin_port} →{' '}
                  {result.booking.destination_port}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">
                  Status Pembayaran ({result.booking.payment_method || 'QRIS DANA'})
                </p>
                <p
                  className={`text-sm font-bold ${
                    result.booking.payment_status === 'paid'
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {result.booking.payment_status === 'paid'
                    ? 'Lunas Terverifikasi'
                    : 'Menunggu Pembayaran'}
                </p>
                {result.booking.payment_proof_name && (
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Bukti: {result.booking.payment_proof_name}
                  </p>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <dt className="text-slate-500">Kapal</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {result.booking.ship_name}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Berangkat</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatDateId(result.booking.departure_date)} · {result.booking.departure_time}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Kelas & Penumpang</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {result.booking.passenger_count > 0
                    ? `${result.booking.ticket_class} (${[
                        result.booking.dewasa_count > 0
                          ? `${result.booking.dewasa_count} Dws`
                          : null,
                        result.booking.anak_count > 0 ? `${result.booking.anak_count} Ank` : null,
                        result.booking.bayi_count > 0 ? `${result.booking.bayi_count} Byi` : null,
                      ]
                        .filter(Boolean)
                        .join(', ') || `${result.booking.passenger_count} pax`})`
                    : 'Tanpa Penumpang'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Total Bayar</dt>
                <dd className="font-mono mt-0.5 font-bold text-slate-900 tabular-nums">
                  {formatRupiah(result.booking.total_amount)}
                </dd>
              </div>
              {result.booking.vehicle_golongan && (
                <div className="col-span-2 border-t border-slate-200 pt-2.5">
                  <dt className="text-slate-500">Tiket Kendaraan</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    Gol. {result.booking.vehicle_golongan} — {result.booking.vehicle_label} (
                    {result.booking.vehicle_load_type || 'Kosong'}
                    {result.booking.vehicle_plate_number
                      ? ` · Nopol ${result.booking.vehicle_plate_number}`
                      : ''}
                    ) ·{' '}
                    <span className="font-mono text-sky-800">
                      {formatRupiah(result.booking.vehicle_price)}
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            {/* Reseller E-Ticket Status */}
            {result.booking.reseller_status === 'issued' && result.downloadUrl ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div className="flex-1">
                    <h3 className="font-display text-base font-bold text-emerald-950">
                      E-Tiket Resmi Reseller Sudah Terbit
                    </h3>
                    <p className="mt-1 text-xs text-emerald-900">
                      Kode Booking Reseller:{' '}
                      <strong className="font-mono">{result.booking.reseller_booking_code}</strong>{' '}
                      · Nomor Kursi / Kabin:{' '}
                      <strong className="font-mono">{result.booking.seat_cabin_number}</strong>
                    </p>
                    <a
                      href={result.downloadUrl}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        Unduh E-Tiket ({result.booking.eticket_original_name || 'Berkas Resmi'})
                      </span>
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Antrean Penerbitan E-Tiket Reseller
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Konfirmasi pemesanan Anda sudah tercatat. Admin {settings.owner_name} sedang
                      memproses kode booking resmi dan nomor kursi/kabin melalui aplikasi reseller
                      terpisah.
                    </p>
                    <a
                      href={buildAdminWhatsappUrl(
                        settings.admin_whatsapp,
                        `Halo Admin ${settings.owner_name}, saya ingin menanyakan progres E-Tiket untuk kode pemesanan ${result.booking.booking_code}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-600" />
                      <span>Hubungi Admin ({settings.admin_whatsapp_display})</span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

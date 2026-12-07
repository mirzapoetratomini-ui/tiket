import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import {
  BookingSelectionOptions,
  PASSENGER_CLASSES,
  RouteSchedule,
  SyncLog,
} from '../types/index.ts';
import { formatDateId, formatDateTimeId, formatRupiah } from '../utils/format.ts';

interface ScheduleBoardProps {
  schedules: RouteSchedule[];
  latestSync: SyncLog | null;
  onChooseRoute: (routeId: number, options?: BookingSelectionOptions) => void;
}

export function ScheduleBoard({ schedules, latestSync, onChooseRoute }: ScheduleBoardProps) {
  const [selectedOrigin, setSelectedOrigin] = useState<string>('Semua');
  const [expandedRouteId, setExpandedRouteId] = useState<number | null>(
    () => schedules[0]?.id ?? null
  );
  const [showOfficialPoster, setShowOfficialPoster] = useState<boolean>(false);

  const origins = useMemo(() => {
    const unique = Array.from(new Set(schedules.map((s) => s.origin_port)));
    return ['Semua', ...unique];
  }, [schedules]);

  const filtered = useMemo(() => {
    if (selectedOrigin === 'Semua') return schedules;
    return schedules.filter((s) => s.origin_port === selectedOrigin);
  }, [schedules, selectedOrigin]);

  return (
    <section className="px-4 py-4">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-950">
            Jadwal & Tarif Penumpang / Kendaraan
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Tarif resmi 9 kelas penumpang & 12 golongan kendaraan untuk rute Sulawesi Tengah.
          </p>
          {latestSync && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Update: {formatDateTimeId(latestSync.synced_at)} · {latestSync.source_name}
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowOfficialPoster((v) => !v)}
          className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          {showOfficialPoster ? 'Tutup Poster Tarif DLU' : 'Lihat Poster Tarif Resmi DLU'}
        </button>

        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 no-scrollbar">
          {origins.map((origin) => (
            <button
              key={origin}
              type="button"
              onClick={() => setSelectedOrigin(origin)}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedOrigin === origin
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {origin}
            </button>
          ))}
        </div>
      </div>

      {showOfficialPoster && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-950">
                Daftar Tarif Resmi PT. Dharma Lautan Utama — KM. Dharma Kencana V
              </h3>
              <p className="text-xs text-slate-600">
                Update Per Tgl 01 Oktober 2026 · Donggala - Surabaya & Donggala - Balikpapan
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
              className="mx-auto max-h-[680px] w-auto object-contain"
            />
          </div>
        </div>
      )}

      {/* Corridor Photography Spotlight */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="relative h-32 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
          <img
            src="/src/assets/images/harbor_pantoloan_palu_1796614730391.jpg"
            alt="Pelabuhan Donggala dan Pantoloan Sulawesi Tengah"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <p className="font-display text-xs font-bold text-white">Pelabuhan Asal</p>
            <p className="text-[10px] text-slate-200">Donggala · Pantoloan · Wani</p>
          </div>
        </div>

        <div className="relative h-32 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
          <img
            src="/src/assets/images/harbor_borneo_crossing_1796614731272.jpg"
            alt="Pelabuhan tujuan Kalimantan dan Jawa"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <p className="font-display text-xs font-bold text-white">Tujuan Utama</p>
            <p className="text-[10px] text-slate-200">Balikpapan · Surabaya · Tarakan</p>
          </div>
        </div>
      </div>

      {/* Schedule List */}
      <div className="mt-4 grid grid-cols-1 gap-3">
        {filtered.map((item) => {
          const isExpanded = expandedRouteId === item.id;
          const pt = item.passenger_tariffs;
          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-950">
                      {item.origin_port} → {item.destination_port}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      {item.ship_name} · {item.operator_name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-bold text-sky-800 tabular-nums">
                      {item.departure_time} WITA
                    </p>
                    <p className="text-xs text-slate-500">{formatDateId(item.departure_date)}</p>
                  </div>
                </div>

                {/* Snapshot Key Classes */}
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <p className="text-slate-500">Eko Duduk</p>
                    <p className="font-mono mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(pt?.['Ekonomi Duduk']?.dewasa ?? item.price_ekonomi)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Eko Tidur</p>
                    <p className="font-mono mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(pt?.['Ekonomi Tidur']?.dewasa ?? item.price_ekonomi)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Kelas 3 / Cabin</p>
                    <p className="font-mono mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(pt?.['Kelas 3 / Cabin']?.dewasa ?? item.price_bisnis)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">VIP</p>
                    <p className="font-mono mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(pt?.VIP?.dewasa ?? item.price_vip)}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setExpandedRouteId(isExpanded ? null : item.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800 hover:underline"
                  >
                    <span>
                      {isExpanded
                        ? 'Tutup Rincian 9 Kelas & Kendaraan'
                        : 'Lihat Tarif Lengkap (9 Kelas & 12 Golongan Kendaraan)'}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
                    <div>
                      <p className="mb-2 text-xs font-bold text-slate-900">
                        Tarif Penumpang (9 Kelas × Dewasa / Anak / Bayi)
                      </p>
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-2.5 py-2 font-semibold">Kelas</th>
                              <th className="px-2 py-2 font-semibold text-right">Dewasa</th>
                              <th className="px-2 py-2 font-semibold text-right">Anak</th>
                              <th className="px-2 py-2 font-semibold text-right">Bayi</th>
                              <th className="px-2 py-2 font-semibold text-right">Pesan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {PASSENGER_CLASSES.map((cls) => {
                              const row = pt?.[cls];
                              if (!row) return null;
                              return (
                                <tr key={cls} className="hover:bg-slate-50">
                                  <td className="px-2.5 py-1.5 font-medium text-slate-800">{cls}</td>
                                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-900">
                                    {formatRupiah(row.dewasa)}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-700">
                                    {formatRupiah(row.anak)}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-600">
                                    {formatRupiah(row.bayi)}
                                  </td>
                                  <td className="px-2 py-1.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onChooseRoute(item.id, {
                                          bookingMode: 'passenger',
                                          ticketClass: cls,
                                        })
                                      }
                                      className="rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                                    >
                                      Pilih
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-bold text-slate-900">
                        Tarif Kendaraan (Golongan II.A – VII)
                      </p>
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-2 py-2 font-semibold">Gol</th>
                              <th className="px-2 py-2 font-semibold">Jenis Kendaraan</th>
                              <th className="px-2 py-2 font-semibold text-right">Kosong</th>
                              <th className="px-2 py-2 font-semibold text-right">Isi</th>
                              <th className="px-2 py-2 font-semibold text-right">Pesan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(item.vehicle_tariffs || []).map((v) => (
                              <tr key={v.golongan} className="hover:bg-slate-50">
                                <td className="px-2 py-1.5 font-mono font-semibold text-slate-900">
                                  {v.golongan}
                                </td>
                                <td className="px-2 py-1.5 text-slate-800">{v.label}</td>
                                <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-900">
                                  {v.is_nego
                                    ? 'NEGO'
                                    : v.price_kosong !== null
                                    ? formatRupiah(v.price_kosong)
                                    : '-'}
                                </td>
                                <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-700">
                                  {v.is_nego
                                    ? 'NEGO'
                                    : v.price_isi !== null
                                    ? formatRupiah(v.price_isi)
                                    : '-'}
                                </td>
                                <td className="px-2 py-1.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onChooseRoute(item.id, {
                                        bookingMode: 'vehicle',
                                        vehicleGolongan: v.golongan,
                                        vehicleLoadType: 'Kosong',
                                      })
                                    }
                                    className="rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                                  >
                                    Pilih
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="text-xs text-slate-600">
                  {item.route_discount_amount > 0 ? (
                    <span className="font-semibold text-amber-700 tabular-nums">
                      Diskon langsung {formatRupiah(item.route_discount_amount)}/orang
                    </span>
                  ) : (
                    <span>{item.arrival_estimate}</span>
                  )}
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="tabular-nums">{item.seats_available} kursi</span>
                </div>

                <button
                  type="button"
                  onClick={() => onChooseRoute(item.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap shrink-0"
                >
                  <span>Pesan Penumpang / Kendaraan</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

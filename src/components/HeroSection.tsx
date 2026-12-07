import { ArrowRight, Ship } from 'lucide-react';
import { AppSettings } from '../types/index.ts';
import { buildAdminWhatsappUrl } from '../utils/format.ts';

interface HeroSectionProps {
  settings: AppSettings;
  activeRoutesCount: number;
  onStartBooking: () => void;
  onViewSchedules: () => void;
}

export function HeroSection({
  settings,
  activeRoutesCount,
  onStartBooking,
  onViewSchedules,
}: HeroSectionProps) {
  const waUrl = buildAdminWhatsappUrl(
    settings.admin_whatsapp,
    `Halo Admin ${settings.app_name} (${settings.owner_name}), saya ingin bertanya jadwal & pemesanan tiket kapal.`
  );

  return (
    <section className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy Column */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-medium text-sky-800">
                {settings.operational_region}
              </p>

              <h1
                className="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl lg:text-[44px] lg:leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                Tiket Kapal Laut Resmi dari Donggala, Pantoloan & Wani
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {settings.tagline}. Cek tarif Ekonomi, Bisnis, dan VIP lengkap dengan diskon
                langsung per rute tanpa kode promo, bayar instan via QRIS DANA, lalu pantau
                penerbitan E-Tiket resmi Anda.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartBooking}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 whitespace-nowrap shrink-0"
                >
                  <span>Pesan Tiket Sekarang</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onViewSchedules}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Lihat Semua Jadwal
                </button>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-600">
              <span>Pengelola: {settings.owner_name}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-sky-700 hover:underline"
              >
                WhatsApp Admin {settings.admin_whatsapp_display}
              </a>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums">{activeRoutesCount} jadwal aktif</span>
            </div>
          </div>

          {/* Right Maritime Photography Column */}
          <div className="lg:col-span-6">
            <div className="relative h-56 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 sm:h-72 lg:h-full lg:min-h-[320px]">
              <img
                src="/src/assets/images/hero_donggala_ferry_1796614730236.jpg"
                alt="Kapal penumpang melintasi perairan pesisir Donggala Sulawesi Tengah"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-200">
                  <Ship className="h-3.5 w-3.5" />
                  <span>Koridor Sulawesi Tengah — Kalimantan & Sulawesi</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-white">
                  {settings.promo_banner_text}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Operational Port Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-200 pt-6 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs text-slate-500">Pelabuhan Asal 01</p>
            <p className="font-display mt-0.5 text-sm font-bold text-slate-900">
              Pelabuhan Donggala
            </p>
            <p className="mt-1 text-xs text-slate-600">Balikpapan · Samarinda · Parepare</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs text-slate-500">Pelabuhan Asal 02</p>
            <p className="font-display mt-0.5 text-sm font-bold text-slate-900">
              Pantoloan / Palu
            </p>
            <p className="mt-1 text-xs text-slate-600">Balikpapan · Tarakan · Samarinda</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs text-slate-500">Pelabuhan Asal 03</p>
            <p className="font-display mt-0.5 text-sm font-bold text-slate-900">
              Pelabuhan Wani
            </p>
            <p className="mt-1 text-xs text-slate-600">Tolitoli · Balikpapan · Pesisir</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs text-slate-500">Pembayaran Instan</p>
            <p className="font-display mt-0.5 text-sm font-bold text-slate-900">
              QRIS DANA Terverifikasi
            </p>
            <p className="mt-1 text-xs text-slate-600">Konfirmasi WA & Email otomatis</p>
          </div>
        </div>
      </div>
    </section>
  );
}

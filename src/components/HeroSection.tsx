import { CalendarClock, FileSearch, MessageCircle, Ship } from 'lucide-react';
import { AppSettings } from '../types/index.ts';
import { buildAdminWhatsappUrl } from '../utils/format.ts';

interface HeroSectionProps {
  settings: AppSettings;
  activeRoutesCount: number;
  onStartBooking: () => void;
  onViewSchedules: () => void;
  onGoToCheckerTab: () => void;
}

export function HeroSection({
  settings,
  activeRoutesCount,
  onStartBooking,
  onViewSchedules,
  onGoToCheckerTab,
}: HeroSectionProps) {
  const waUrl = buildAdminWhatsappUrl(
    settings.admin_whatsapp,
    `Halo Admin ${settings.app_name} (${settings.owner_name}), saya ingin bertanya jadwal & pemesanan tiket kapal.`
  );

  return (
    <section className="px-4 pt-3 pb-2">
      {/* Compact Mobile App Hero Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="relative h-44 bg-slate-900">
          <img
            src="/src/assets/images/hero_donggala_ferry_1796614730236.jpg"
            alt="Kapal penumpang melintasi perairan pesisir Donggala Sulawesi Tengah"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/10" />
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <p className="text-[11px] font-medium text-sky-200">{settings.operational_region}</p>
            <h1
              className="font-display mt-1 text-lg font-extrabold leading-snug tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              {settings.hero_title}
            </h1>
          </div>
        </div>

        <div className="p-4">
          <p className="text-xs leading-relaxed text-slate-600">{settings.hero_description}</p>

          <p className="mt-2.5 text-[11px] font-medium text-slate-500 tabular-nums">
            <span>{settings.promo_banner_text}</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-sky-800 font-semibold">{activeRoutesCount} rute aktif</span>
          </p>

          <button
            type="button"
            onClick={onStartBooking}
            className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 active:scale-[0.99]"
          >
            <Ship className="h-4 w-4" />
            <span>Pesan Tiket Sekarang</span>
          </button>
        </div>
      </div>

      {/* Mobile App 4-Tile Quick Shortcuts */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={onStartBooking}
          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 text-center transition-colors hover:bg-sky-50 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Ship className="h-4 w-4" />
          </span>
          <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">Pesan</span>
        </button>

        <button
          type="button"
          onClick={onViewSchedules}
          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 text-center transition-colors hover:bg-sky-50 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <CalendarClock className="h-4 w-4" />
          </span>
          <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">Jadwal</span>
        </button>

        <button
          type="button"
          onClick={onGoToCheckerTab}
          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 text-center transition-colors hover:bg-sky-50 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <FileSearch className="h-4 w-4" />
          </span>
          <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">
            Cek Tiket
          </span>
        </button>

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 text-center transition-colors hover:bg-emerald-50 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <MessageCircle className="h-4 w-4" />
          </span>
          <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">
            Chat WA
          </span>
        </a>
      </div>

      {/* Horizontal Swipeable Corridor Strip */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        <div className="min-w-[155px] shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-[10px] font-medium text-slate-500">Pelabuhan 01</p>
          <p className="font-display text-xs font-bold text-slate-950">Donggala</p>
          <p className="mt-0.5 text-[11px] text-slate-600">Surabaya · Balikpapan</p>
        </div>
        <div className="min-w-[155px] shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-[10px] font-medium text-slate-500">Pelabuhan 02</p>
          <p className="font-display text-xs font-bold text-slate-950">Pantoloan / Palu</p>
          <p className="mt-0.5 text-[11px] text-slate-600">Balikpapan · Tarakan</p>
        </div>
        <div className="min-w-[155px] shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-[10px] font-medium text-slate-500">Pelabuhan 03</p>
          <p className="font-display text-xs font-bold text-slate-950">Pelabuhan Wani</p>
          <p className="mt-0.5 text-[11px] text-slate-600">Tolitoli · Balikpapan</p>
        </div>
        <div className="min-w-[165px] shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-[10px] font-medium text-slate-500">Pembayaran Resmi</p>
          <p className="font-display text-xs font-bold text-slate-950">QRIS & DANA</p>
          <p className="mt-0.5 text-[11px] text-slate-600">Upload bukti langsung</p>
        </div>
      </div>
    </section>
  );
}

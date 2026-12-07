import { Anchor, CalendarClock, FileSearch, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { AppSettings, AppViewTab } from '../types/index.ts';

interface NavbarProps {
  settings: AppSettings;
  activeTab: AppViewTab;
  onSelectTab: (tab: AppViewTab) => void;
}

const NAV_ITEMS: Array<{ id: AppViewTab; label: string; mobileLabel: string }> = [
  { id: 'booking', label: 'Pesan Tiket', mobileLabel: 'Pesan' },
  { id: 'schedules', label: 'Jadwal & Tarif', mobileLabel: 'Jadwal' },
  { id: 'checker', label: 'Cek Tiket', mobileLabel: 'Cek Tiket' },
  { id: 'poster', label: 'Poster Promo', mobileLabel: 'Poster' },
  { id: 'admin', label: 'Panel Admin', mobileLabel: 'Admin' },
];

export function Navbar({ settings, activeTab, onSelectTab }: NavbarProps) {
  return (
    <>
      {/* Desktop Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onSelectTab('booking')}
            className="font-display text-left text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
          >
            {settings.app_name}
          </button>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'border-sky-700 text-slate-950 font-semibold'
                      : 'border-transparent hover:text-slate-950'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('booking')}
              className="min-h-[40px] rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
            >
              Pesan Sekarang
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb Navigation (<= 15% mobile viewport height combined with top bar) */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const Icon =
              item.id === 'booking'
                ? Anchor
                : item.id === 'schedules'
                ? CalendarClock
                : item.id === 'checker'
                ? FileSearch
                : item.id === 'poster'
                ? ImageIcon
                : ShieldCheck;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'text-sky-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={isActive ? 2.4 : 1.8} />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

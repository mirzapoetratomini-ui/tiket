import { Anchor, CalendarClock, FileSearch, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { AppSettings, AppViewTab } from '../types/index.ts';

interface NavbarProps {
  settings: AppSettings;
  activeTab: AppViewTab;
  onSelectTab: (tab: AppViewTab) => void;
}

const NAV_ITEMS: Array<{ id: AppViewTab; label: string }> = [
  { id: 'booking', label: 'Pesan' },
  { id: 'schedules', label: 'Jadwal' },
  { id: 'checker', label: 'Cek Tiket' },
  { id: 'poster', label: 'Poster' },
  { id: 'admin', label: 'Admin' },
];

export function Navbar({ settings, activeTab, onSelectTab }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-4 px-4">
        <button
          type="button"
          onClick={() => onSelectTab('booking')}
          className="font-display max-w-[230px] truncate text-left text-base font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        >
          {settings.app_name}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab(activeTab === 'booking' ? 'checker' : 'booking')}
          className="min-h-[38px] rounded-xl bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        >
          {activeTab === 'booking' ? 'Cek Tiket' : 'Pesan Tiket'}
        </button>
      </div>
    </header>
  );
}

export function BottomTabBar({
  activeTab,
  onSelectTab,
}: {
  activeTab: AppViewTab;
  onSelectTab: (tab: AppViewTab) => void;
}) {
  return (
    <nav
      aria-label="Navigasi aplikasi seluler"
      className="sticky bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
    >
      <div className="grid h-[60px] grid-cols-5 items-center px-1">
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
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
                isActive ? 'text-sky-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 h-0.5 w-6 rounded-full bg-sky-700"
                />
              )}
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.4 : 1.8} />
              <span
                className={`text-[10px] tracking-tight whitespace-nowrap ${
                  isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

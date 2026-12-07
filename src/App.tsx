import { useCallback, useEffect, useState } from 'react';
import {
  AppSettings,
  AppViewTab,
  BookingSelectionOptions,
  BookingSelectionRequest,
  RouteSchedule,
  SyncLog,
} from './types/index.ts';
import { BottomTabBar, Navbar } from './components/Navbar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { BookingSection } from './components/BookingSection.tsx';
import { ScheduleBoard } from './components/ScheduleBoard.tsx';
import { TicketChecker } from './components/TicketChecker.tsx';
import { PosterGenerator } from './components/PosterGenerator.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';
import { OwnerProfileSection } from './components/OwnerProfileSection.tsx';
import { buildAdminWhatsappUrl } from './utils/format.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppViewTab>('booking');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [schedules, setSchedules] = useState<RouteSchedule[]>([]);
  const [qrisQrDataUrl, setQrisQrDataUrl] = useState<string>('');
  const [latestSync, setLatestSync] = useState<SyncLog | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [bookingSelection, setBookingSelection] = useState<BookingSelectionRequest | null>(null);

  const [checkerPrefill, setCheckerPrefill] = useState<{ code: string; whatsapp: string }>({
    code: '',
    whatsapp: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat aplikasi.');
      setSettings(data.settings);
      setSchedules(data.schedules || []);
      setQrisQrDataUrl(data.qrisQrDataUrl || '');
      setLatestSync(data.latestSync || null);
      if (data.schedules?.length > 0) {
        setSelectedRouteId((prev) => prev ?? data.schedules[0].id);
      }
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (settings?.app_name) {
      document.title = settings.tagline
        ? `${settings.app_name} — ${settings.tagline}`
        : settings.app_name;
    }
  }, [settings]);

  function handleSelectTab(tab: AppViewTab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleChooseRoute(routeId: number, options?: BookingSelectionOptions) {
    setSelectedRouteId(routeId);
    if (options) {
      setBookingSelection({
        nonce: Date.now(),
        routeId,
        ...options,
      });
    }
    setActiveTab('booking');
    window.setTimeout(() => {
      document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  function handleGoToChecker(code: string, whatsapp: string) {
    setCheckerPrefill({ code, whatsapp });
    setActiveTab('checker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-200/75">
        <div className="mx-auto flex min-h-screen w-full max-w-[460px] items-center justify-center bg-slate-50 px-4 sm:border-x sm:border-slate-300/80">
          <p className="text-sm font-medium text-slate-600">Memuat aplikasi tiket kapal...</p>
        </div>
      </div>
    );
  }

  if (loadError || !settings) {
    return (
      <div className="min-h-screen bg-slate-200/75">
        <div className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center sm:border-x sm:border-slate-300/80">
          <p className="font-display text-base font-bold text-slate-900">
            Koneksi Server Terputus
          </p>
          <p className="text-sm text-slate-600">{loadError || 'Data awal tidak tersedia.'}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadBootstrap();
            }}
            className="min-h-[44px] rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200/75">
      {/* Unified Mobile Application Viewport Shell */}
      <div className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col bg-slate-50 sm:border-x sm:border-slate-300/80 sm:shadow-2xl">
        <Navbar settings={settings} activeTab={activeTab} onSelectTab={handleSelectTab} />

        <main className="flex-1 pb-4">
          {activeTab === 'booking' && (
            <>
              <HeroSection
                settings={settings}
                activeRoutesCount={schedules.length}
                onStartBooking={() => {
                  document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                onViewSchedules={() => handleSelectTab('schedules')}
                onGoToCheckerTab={() => handleSelectTab('checker')}
              />
              <BookingSection
                settings={settings}
                schedules={schedules}
                qrisQrDataUrl={qrisQrDataUrl}
                selectedRouteId={selectedRouteId}
                selectionRequest={bookingSelection}
                onSelectRouteId={setSelectedRouteId}
                onGoToChecker={handleGoToChecker}
              />
              <OwnerProfileSection settings={settings} />
            </>
          )}

          {activeTab === 'schedules' && (
            <ScheduleBoard
              schedules={schedules}
              latestSync={latestSync}
              onChooseRoute={handleChooseRoute}
            />
          )}

          {activeTab === 'checker' && (
            <TicketChecker
              settings={settings}
              initialCode={checkerPrefill.code}
              initialWhatsapp={checkerPrefill.whatsapp}
            />
          )}

          {activeTab === 'poster' && (
            <PosterGenerator settings={settings} schedules={schedules} />
          )}

          {activeTab === 'admin' && <AdminPanel onDataChanged={loadBootstrap} />}

          {/* Compact Mobile App Footer */}
          <footer className="mt-2 px-4 pt-2 pb-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
              <p className="font-display font-bold text-slate-950">{settings.app_name}</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {settings.operational_region} · Pengelola: {settings.owner_name}
              </p>
              {settings.footer_address && (
                <p className="mt-1 text-[11px] text-slate-500">Alamat: {settings.footer_address}</p>
              )}
              {settings.footer_note && (
                <p className="mt-0.5 text-[11px] text-slate-500">{settings.footer_note}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-2.5 text-[11px]">
                <a
                  href={buildAdminWhatsappUrl(
                    settings.admin_whatsapp,
                    `Halo Admin ${settings.app_name}, saya butuh bantuan pemesanan tiket kapal.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-sky-700 hover:underline"
                >
                  WA: {settings.admin_whatsapp_display}
                </a>
                <button
                  type="button"
                  onClick={() => handleSelectTab('checker')}
                  className="font-medium text-slate-600 hover:text-slate-950 hover:underline"
                >
                  Cek Tiket
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('admin')}
                  className="font-medium text-slate-600 hover:text-slate-950 hover:underline"
                >
                  Portal Pengelola
                </button>
              </div>
            </div>
          </footer>
        </main>

        <BottomTabBar activeTab={activeTab} onSelectTab={handleSelectTab} />
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { AppSettings, AppViewTab, RouteSchedule, SyncLog } from './types/index.ts';
import { Navbar } from './components/Navbar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { BookingSection } from './components/BookingSection.tsx';
import { ScheduleBoard } from './components/ScheduleBoard.tsx';
import { TicketChecker } from './components/TicketChecker.tsx';
import { PosterGenerator } from './components/PosterGenerator.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';
import { buildAdminWhatsappUrl } from './utils/format.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppViewTab>('booking');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [schedules, setSchedules] = useState<RouteSchedule[]>([]);
  const [qrisQrDataUrl, setQrisQrDataUrl] = useState<string>('');
  const [latestSync, setLatestSync] = useState<SyncLog | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);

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

  function handleSelectTab(tab: AppViewTab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleChooseRoute(routeId: number) {
    setSelectedRouteId(routeId);
    setActiveTab('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleGoToChecker(code: string, whatsapp: string) {
    setCheckerPrefill({ code, whatsapp });
    setActiveTab('checker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="text-sm font-medium text-slate-600">
          Memuat Donggala Bahari Express...
        </p>
      </div>
    );
  }

  if (loadError || !settings) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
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
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8">
      <Navbar settings={settings} activeTab={activeTab} onSelectTab={handleSelectTab} />

      <main>
        {activeTab === 'booking' && (
          <>
            <HeroSection
              settings={settings}
              activeRoutesCount={schedules.length}
              onStartBooking={() => {
                document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
              onViewSchedules={() => handleSelectTab('schedules')}
            />
            <BookingSection
              settings={settings}
              schedules={schedules}
              qrisQrDataUrl={qrisQrDataUrl}
              selectedRouteId={selectedRouteId}
              onSelectRouteId={setSelectedRouteId}
              onGoToChecker={handleGoToChecker}
            />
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
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-display font-bold text-slate-900">{settings.app_name}</p>
            <p className="mt-0.5">
              {settings.operational_region} · Pengelola: {settings.owner_name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={buildAdminWhatsappUrl(
                settings.admin_whatsapp,
                `Halo Admin ${settings.app_name}, saya butuh bantuan pemesanan tiket kapal.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-sky-700 hover:underline"
            >
              WhatsApp Admin: {settings.admin_whatsapp_display}
            </a>
            <button
              type="button"
              onClick={() => handleSelectTab('checker')}
              className="hover:text-slate-950 hover:underline"
            >
              Cek Tiket
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('admin')}
              className="hover:text-slate-950 hover:underline"
            >
              Portal Pengelola
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

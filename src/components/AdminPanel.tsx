import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileUp,
  ImageUp,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Ticket,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  Booking,
  CashLedgerEntry,
  CashSummary,
  ExtractedScheduleDraft,
  RouteSchedule,
  SyncLog,
} from '../types/index.ts';
import { formatDateId, formatDateTimeId, formatRupiah } from '../utils/format.ts';

interface AdminPanelProps {
  onDataChanged: () => void;
}

type AdminSubTab = 'reseller' | 'cashbook' | 'schedules' | 'identity';

export function AdminPanel({ onDataChanged }: AdminPanelProps) {
  // Token disimpan eksklusif di memori React (bukan localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    needsFirstRunSetup: boolean;
    configuredViaEnv: boolean;
    databaseEngine: string;
  } | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [subTab, setSubTab] = useState<AdminSubTab>('reseller');
  const [loadingDash, setLoadingDash] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [schedules, setSchedules] = useState<RouteSchedule[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [cashLedger, setCashLedger] = useState<CashLedgerEntry[]>([]);
  const [cashSummary, setCashSummary] = useState<CashSummary | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [dbEngine, setDbEngine] = useState<string>('Local Store');

  // Reseller upload draft per booking ID
  const [resellerInputs, setResellerInputs] = useState<
    Record<number, { code: string; seat: string; file: File | null }>
  >({});
  const [uploadingBookingId, setUploadingBookingId] = useState<number | null>(null);

  // Cashbook form
  const [cashType, setCashType] = useState<'income' | 'expense'>('expense');
  const [cashCategory, setCashCategory] = useState('Setor Reseller Tiket');
  const [cashDesc, setCashDesc] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [cashDate, setCashDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cashChannel, setCashChannel] = useState('QRIS DANA');

  // Schedule manual add form
  const [newOrigin, setNewOrigin] = useState('Donggala');
  const [newDest, setNewDest] = useState('Balikpapan');
  const [newShip, setNewShip] = useState('');
  const [newOperator, setNewOperator] = useState('PT Dharma Lautan Utama');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newTime, setNewTime] = useState('14:00');
  const [newArrival, setNewArrival] = useState('16 Jam');
  const [newPriceEko, setNewPriceEko] = useState('315000');
  const [newPriceBis, setNewPriceBis] = useState('445000');
  const [newPriceVip, setNewPriceVip] = useState('620000');
  const [newDiscount, setNewDiscount] = useState('25000');
  const [newDiscountLabel, setNewDiscountLabel] = useState('Diskon Langsung Rute');
  const [newSeats, setNewSeats] = useState('100');

  // AI schedule extractor state
  const [extracting, setExtracting] = useState(false);
  const [extractedDrafts, setExtractedDrafts] = useState<ExtractedScheduleDraft[]>([]);
  const [syncingExternal, setSyncingExternal] = useState(false);

  // Locked Identity Settings form
  const [settingsForm, setSettingsForm] = useState<AppSettings | null>(null);

  const loadAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/status', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setAuthStatus(data);
      if (data.databaseEngine) setDbEngine(data.databaseEngine);
    } catch {
      setAuthStatus(null);
      setAuthError('Gagal memeriksa status autentikasi Admin. Coba muat ulang.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const fetchDashboard = useCallback(async (token: string) => {
    setLoadingDash(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        throw new Error('Sesi Admin berakhir. Silakan login kembali.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat dashboard Admin.');

      setSettings(data.settings);
      setSettingsForm(data.settings);
      setSchedules(data.schedules || []);
      setBookings(data.bookings || []);
      setCashLedger(data.cashLedger || []);
      setCashSummary(data.cashSummary || null);
      setSyncLogs(data.syncLogs || []);
      setDbEngine(data.databaseEngine || 'Local Store');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data Admin.');
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      fetchDashboard(adminToken);
    }
  }, [adminToken, fetchDashboard]);

  async function handleClaimFirstRunPin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (pinInput.trim().length < 4) {
      setAuthError('PIN Admin minimal 4 karakter.');
      return;
    }
    if (pinInput !== pinConfirm) {
      setAuthError('Konfirmasi PIN tidak cocok.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat PIN Admin.');
      setAdminToken(data.token);
      setPinInput('');
      setPinConfirm('');
      setAuthStatus((prev) => (prev ? { ...prev, needsFirstRunSetup: false } : prev));
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLoginPin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'PIN Admin salah.');
      setAdminToken(data.token);
      setPinInput('');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleConfirmBookingPayment(bookingId: number) {
    if (!adminToken) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/confirm-payment`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal konfirmasi pembayaran.');
      setNotice(`Pembayaran ${data.booking.booking_code} terverifikasi & tercatat di kas.`);
      await fetchDashboard(adminToken);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal konfirmasi pembayaran.');
    }
  }

  async function handleUploadEticket(e: FormEvent, bookingId: number) {
    e.preventDefault();
    if (!adminToken) return;
    const draft = resellerInputs[bookingId];
    if (!draft?.code || !draft?.seat || !draft?.file) {
      setErrorMsg('Isi Kode Booking Reseller, Nomor Kursi/Kabin, dan pilih file E-Tiket.');
      return;
    }

    setUploadingBookingId(bookingId);
    setErrorMsg(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append('resellerBookingCode', draft.code);
      formData.append('seatCabinNumber', draft.seat);
      formData.append('eticketFile', draft.file);

      const res = await fetch(`/api/admin/bookings/${bookingId}/eticket`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah E-Tiket reseller.');
      setNotice(`E-Tiket resmi untuk ${data.booking.booking_code} berhasil diterbitkan.`);
      await fetchDashboard(adminToken);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload E-Tiket gagal.');
    } finally {
      setUploadingBookingId(null);
    }
  }

  async function handleAddCashEntry(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/cashbook', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          entry_date: cashDate,
          entry_type: cashType,
          category: cashCategory,
          description: cashDesc,
          amount: Number(cashAmount),
          payment_channel: cashChannel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan transaksi kas.');
      setCashDesc('');
      setCashAmount('');
      setNotice('Catatan kas usaha berhasil ditambahkan.');
      await fetchDashboard(adminToken);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah transaksi kas.');
    }
  }

  async function handleDeleteCashEntry(id: number) {
    if (!adminToken) return;
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/cashbook/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) throw new Error('Gagal menghapus transaksi kas.');
      await fetchDashboard(adminToken);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus catatan.');
    }
  }

  async function handleTriggerSync() {
    if (!adminToken) return;
    setSyncingExternal(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/schedules/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pemantauan gagal.');
      setNotice(
        `Pemantauan DLU & Darmawisata selesai (${data.activeSchedulesCount} rute aktif).`
      );
      await fetchDashboard(adminToken);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memantau sumber jadwal.');
    } finally {
      setSyncingExternal(false);
    }
  }

  async function handleExtractScheduleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    setExtracting(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('scheduleImage', file);
      const res = await fetch('/api/admin/schedules/extract-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membaca gambar jadwal.');
      setExtractedDrafts(data.extracted || []);
      setNotice(
        `Berhasil mengekstrak ${(data.extracted || []).length} jadwal dari gambar. Silakan simpan ke database.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Ekstraksi gambar jadwal gagal.');
    } finally {
      setExtracting(false);
      e.target.value = '';
    }
  }

  async function handleSaveExtractedDraft(draft: ExtractedScheduleDraft, index: number) {
    if (!adminToken) return;
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/schedules', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...draft,
          seats_available: 100,
          source_provider: 'image_extractor',
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan jadwal hasil ekstraksi.');
      setExtractedDrafts((prev) => prev.filter((_, idx) => idx !== index));
      setNotice(`Jadwal ${draft.origin_port} -> ${draft.destination_port} disimpan.`);
      await fetchDashboard(adminToken);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan draft.');
    }
  }

  async function handleAddManualSchedule(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/schedules', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          origin_port: newOrigin,
          destination_port: newDest,
          ship_name: newShip,
          operator_name: newOperator,
          departure_date: newDate,
          departure_time: newTime,
          arrival_estimate: newArrival,
          price_ekonomi: Number(newPriceEko),
          price_bisnis: Number(newPriceBis),
          price_vip: Number(newPriceVip),
          route_discount_amount: Number(newDiscount) || 0,
          route_discount_label: newDiscountLabel || null,
          seats_available: Number(newSeats) || 100,
          source_provider: 'manual',
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah jadwal.');
      setNewShip('');
      setNotice('Jadwal & tarif kapal baru berhasil ditambahkan.');
      await fetchDashboard(adminToken);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    }
  }

  async function handleDeactivateSchedule(id: number) {
    if (!adminToken) return;
    try {
      await fetch(`/api/admin/schedules/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      await fetchDashboard(adminToken);
      onDataChanged();
    } catch {
      setErrorMsg('Gagal menonaktifkan jadwal.');
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!adminToken || !settingsForm) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan.');
      setSettings(data.settings);
      setSettingsForm(data.settings);
      setNotice('Identitas usaha & QRIS DANA berhasil diperbarui.');
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    }
  }

  async function handleUploadQrisImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('qrisImage', file);
      const res = await fetch('/api/admin/settings/qris-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah gambar QRIS DANA.');
      setSettings(data.settings);
      setSettingsForm(data.settings);
      setNotice('Gambar QRIS DANA resmi berhasil diperbarui.');
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload QRIS gagal.');
    } finally {
      e.target.value = '';
    }
  }

  // Gate: Admin PIN Login or First-Run Setup
  if (!adminToken) {
    return (
      <section className="mx-auto max-w-md px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                {authStatus?.needsFirstRunSetup
                  ? 'Aktivasi PIN Admin Pertama'
                  : 'Panel Pengelola Terkunci'}
              </h2>
              <p className="text-xs text-slate-600">
                Khusus Pengelola (Mohamad Rinaldi) · Penyimpanan: {dbEngine}
              </p>
            </div>
          </div>

          {statusLoading ? (
            <div className="mt-5 py-4 text-center text-xs text-slate-600">
              Memeriksa status akses Admin...
            </div>
          ) : !authStatus ? (
            <div className="mt-5 space-y-3">
              {authError && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{authError}</p>
              )}
              <button
                type="button"
                onClick={loadAuthStatus}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Muat Ulang Status Admin</span>
              </button>
            </div>
          ) : authStatus.needsFirstRunSetup ? (
            <form onSubmit={handleClaimFirstRunPin} className="mt-5 space-y-3.5">
              <p className="text-xs leading-relaxed text-slate-600">
                Belum ada PIN Admin yang terpasang. Buat PIN rahasia Anda sekarang untuk mengunci
                identitas usaha, antrean E-Tiket reseller, dan pembukuan kas.
              </p>
              <div>
                <label htmlFor="pin-claim" className="block text-xs font-semibold text-slate-700">
                  Buat PIN Admin Baru (Min. 4 karakter/angka)
                </label>
                <div className="relative mt-1">
                  <input
                    id="pin-claim"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Contoh: 123456"
                    className="font-mono w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 pr-11 text-sm focus:border-sky-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="pin-confirm"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Ulangi PIN Admin
                </label>
                <input
                  id="pin-confirm"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value)}
                  placeholder="Ketik ulang PIN yang sama"
                  className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>
              {authError && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{authError}</p>
              )}
              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                <span>{authLoading ? 'Menyimpan...' : 'Aktifkan & Masuk Panel Admin'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginPin} className="mt-5 space-y-3.5">
              <div>
                <label htmlFor="pin-login" className="block text-xs font-semibold text-slate-700">
                  Masukkan PIN Admin
                </label>
                <div className="relative mt-1">
                  <input
                    id="pin-login"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="••••••"
                    className="font-mono w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 pr-11 text-sm focus:border-sky-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {authError && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{authError}</p>
              )}
              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                <span>{authLoading ? 'Memverifikasi...' : 'Masuk Panel Admin'}</span>
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            Panel Administrasi {settings?.app_name || 'Donggala Bahari Express'}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Pengelola: {settings?.owner_name || 'Mohamad Rinaldi'} · Penyimpanan Aktif: {dbEngine}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              if (!adminToken) return;
              setErrorMsg(null);
              try {
                const res = await fetch('/api/admin/export-joomla-package', {
                  headers: { Authorization: `Bearer ${adminToken}` },
                });
                if (!res.ok) throw new Error('Gagal mengunduh paket Joomla.');
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'pkg_donggalabahari_joomla.zip';
                a.click();
                URL.revokeObjectURL(url);
                setNotice('Paket ekstensi Joomla (komponen + modul + MySQL) berhasil diunduh.');
              } catch (err: unknown) {
                setErrorMsg(err instanceof Error ? err.message : 'Unduhan paket Joomla gagal.');
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-sky-700 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <Download className="h-4 w-4" />
            <span>Unduh Paket Joomla (.zip)</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
        {(
          [
            { id: 'reseller', label: 'Antrean E-Tiket Reseller', icon: Ticket },
            { id: 'cashbook', label: 'Buku Kas Usaha', icon: BookOpen },
            { id: 'schedules', label: 'Jadwal & Scan Gambar AI', icon: RefreshCw },
            { id: 'identity', label: 'Identitas & QRIS DANA', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {loadingDash && !settings && (
        <p className="mt-6 text-sm text-slate-500">Memuat data administrasi...</p>
      )}

      {/* SUBTAB 1: ANTREAN E-TIKET RESELLER */}
      {subTab === 'reseller' && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-950">
              Antrean Input & Upload E-Tiket Reseller ({bookings.length} Pemesanan)
            </h3>
          </div>

          <div className="space-y-4">
            {bookings.map((b) => {
              const draft = resellerInputs[b.id] || {
                code: b.reseller_booking_code || '',
                seat: b.seat_cabin_number || '',
                file: null,
              };

              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                          {b.booking_code}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {b.passenger_name}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-xs text-slate-600">
                          {b.passenger_whatsapp}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {b.origin_port} → {b.destination_port} · {b.ship_name} ·{' '}
                        {formatDateId(b.departure_date)} {b.departure_time} ·{' '}
                        {b.passenger_count > 0
                          ? `${b.ticket_class} (${[
                              b.dewasa_count > 0 ? `${b.dewasa_count} Dws` : null,
                              b.anak_count > 0 ? `${b.anak_count} Ank` : null,
                              b.bayi_count > 0 ? `${b.bayi_count} Byi` : null,
                            ]
                              .filter(Boolean)
                              .join(', ') || `${b.passenger_count} pax`})`
                          : 'Khusus Kendaraan'}
                      </p>
                      {b.vehicle_golongan && (
                        <p className="mt-0.5 text-xs font-medium text-sky-900">
                          Kendaraan: Gol. {b.vehicle_golongan} ({b.vehicle_label}) ·{' '}
                          {b.vehicle_load_type || 'Kosong'}
                          {b.vehicle_plate_number ? ` · ${b.vehicle_plate_number}` : ''} ·{' '}
                          <span className="font-mono">{formatRupiah(b.vehicle_price)}</span>
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                        {formatRupiah(b.total_amount)}
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          b.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {b.payment_status === 'paid' ? 'QRIS DANA Lunas' : 'Belum Dibayar'}
                      </p>
                    </div>
                  </div>

                  {b.payment_status !== 'paid' ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-600">
                        Verifikasi pembayaran QRIS DANA terlebih dahulu sebelum menerbitkan E-Tiket
                        reseller.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleConfirmBookingPayment(b.id)}
                        className="min-h-[40px] rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Verifikasi Pembayaran Manual
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => handleUploadEticket(e, b.id)}
                      className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Kode Booking Reseller
                        </label>
                        <input
                          type="text"
                          required
                          value={draft.code}
                          onChange={(e) =>
                            setResellerInputs((prev) => ({
                              ...prev,
                              [b.id]: { ...draft, code: e.target.value.toUpperCase() },
                            }))
                          }
                          placeholder="Contoh: DLU-884920"
                          className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-700 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Nomor Kursi / Kabin
                        </label>
                        <input
                          type="text"
                          required
                          value={draft.seat}
                          onChange={(e) =>
                            setResellerInputs((prev) => ({
                              ...prev,
                              [b.id]: { ...draft, seat: e.target.value },
                            }))
                          }
                          placeholder="Deck 2 / Kabin B-14"
                          className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-700 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Upload E-Tiket (PDF, PNG, JPG)
                        </label>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg"
                          required={!b.eticket_file_path}
                          onChange={(e) =>
                            setResellerInputs((prev) => ({
                              ...prev,
                              [b.id]: { ...draft, file: e.target.files?.[0] || null },
                            }))
                          }
                          className="mt-1 block w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-700"
                        />
                      </div>

                      <div className="flex items-end sm:col-span-2">
                        <button
                          type="submit"
                          disabled={uploadingBookingId === b.id}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
                        >
                          <FileUp className="h-4 w-4" />
                          <span>
                            {uploadingBookingId === b.id
                              ? 'Mengunggah...'
                              : b.reseller_status === 'issued'
                              ? 'Perbarui'
                              : 'Terbitkan'}
                          </span>
                        </button>
                      </div>

                      {b.reseller_status === 'issued' && (
                        <p className="text-xs font-medium text-emerald-700 sm:col-span-12">
                          Terbit: {b.reseller_booking_code} · Kursi {b.seat_cabin_number} · Berkas:{' '}
                          {b.eticket_original_name}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 2: BUKU KAS USAHA */}
      {subTab === 'cashbook' && cashSummary && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Pemasukan</p>
              <p className="font-mono mt-1 text-lg font-bold text-emerald-700 tabular-nums sm:text-xl">
                {formatRupiah(cashSummary.totalIncome)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Pengeluaran</p>
              <p className="font-mono mt-1 text-lg font-bold text-rose-700 tabular-nums sm:text-xl">
                {formatRupiah(cashSummary.totalExpense)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Laba Bersih</p>
              <p className="font-mono mt-1 text-lg font-bold text-slate-950 tabular-nums sm:text-xl">
                {formatRupiah(cashSummary.netProfit)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Sisa Penagihan</p>
              <p className="font-mono mt-1 text-lg font-bold text-amber-700 tabular-nums sm:text-xl">
                {formatRupiah(cashSummary.pendingReceivables)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {cashSummary.unpaidBookingsCount} pesanan belum lunas
              </p>
            </div>
          </div>

          {/* Add Cash Entry Form */}
          <form
            onSubmit={handleAddCashEntry}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-12"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Jenis</label>
              <select
                value={cashType}
                onChange={(e) => setCashType(e.target.value as 'income' | 'expense')}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
              >
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Tanggal</label>
              <input
                type="date"
                required
                value={cashDate}
                onChange={(e) => setCashDate(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Kategori</label>
              <input
                type="text"
                required
                value={cashCategory}
                onChange={(e) => setCashCategory(e.target.value)}
                placeholder="Setor Reseller / Operasional"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">Keterangan</label>
              <input
                type="text"
                required
                value={cashDesc}
                onChange={(e) => setCashDesc(e.target.value)}
                placeholder="Keterangan transaksi"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Nominal (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                placeholder="150000"
                className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
              />
            </div>

            <div className="flex items-end sm:col-span-1">
              <button
                type="submit"
                aria-label="Tambah transaksi kas"
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-sky-700 text-white hover:bg-sky-800"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600">
                Kanal Pembayaran
              </label>
              <input
                type="text"
                value={cashChannel}
                onChange={(e) => setCashChannel(e.target.value)}
                className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs"
              />
            </div>
          </form>

          {/* Cash Ledger Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Jenis & Kategori</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 font-semibold">Kanal</th>
                  <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cashLedger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {entry.entry_date}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          entry.entry_type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {entry.entry_type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-slate-700">{entry.category}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{entry.description}</td>
                    <td className="px-4 py-3 text-slate-600">{entry.payment_channel}</td>
                    <td
                      className={`px-4 py-3 font-mono font-bold text-right tabular-nums whitespace-nowrap ${
                        entry.entry_type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {entry.entry_type === 'income' ? '+' : '-'} {formatRupiah(entry.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCashEntry(entry.id)}
                        aria-label="Hapus catatan kas"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 3: JADWAL, PEMANTAUAN DLU/DARMAWISATA, & SCAN GAMBAR JADWAL */}
      {subTab === 'schedules' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Monitor DLU & Darmawisata */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-base font-bold text-slate-950">
                Pemantauan Jadwal dlu.co.id & blog.darmawisataindonesia.co.id
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Sistem memantau sumber resmi secara terjadwal dengan parser aman dan fallback lokal
                otomatis.
              </p>
              <button
                type="button"
                disabled={syncingExternal}
                onClick={handleTriggerSync}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${syncingExternal ? 'animate-spin' : ''}`} />
                <span>
                  {syncingExternal ? 'Memantau Sumber...' : 'Jalankan Pemantauan Sekarang'}
                </span>
              </button>

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                {syncLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-900">{log.source_name}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>{formatDateTimeId(log.synced_at)}</span>
                    <p className="mt-0.5 text-slate-500">{log.summary_message}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Unggah Gambar Jadwal untuk Ekstraksi Data */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-base font-bold text-slate-950">
                Unggah Gambar Jadwal untuk Ekstraksi Data
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Unggah tangkapan layar atau poster jadwal kapal laut (PNG/JPG/WEBP) untuk diekstrak
                otomatis menjadi rute, jam berangkat, dan tarif kelas.
              </p>

              <label className="mt-4 flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-sky-400 bg-sky-50 px-4 py-3 text-xs font-semibold text-sky-900 hover:bg-sky-100">
                <ImageUp className="h-4 w-4" />
                <span>
                  {extracting ? 'Mengekstrak Data Jadwal...' : 'Pilih Gambar Jadwal Kapal'}
                </span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  disabled={extracting}
                  onChange={handleExtractScheduleImage}
                  className="sr-only"
                />
              </label>

              {extractedDrafts.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Hasil Ekstraksi Gambar ({extractedDrafts.length} rute):
                  </p>
                  {extractedDrafts.map((draft, idx) => (
                    <div
                      key={`${draft.ship_name}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-950">
                          {draft.origin_port} → {draft.destination_port} ({draft.ship_name})
                        </p>
                        <p className="font-mono text-slate-600 tabular-nums">
                          {draft.departure_date} {draft.departure_time} · Eko{' '}
                          {formatRupiah(draft.price_ekonomi)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSaveExtractedDraft(draft, idx)}
                        className="min-h-[36px] rounded-lg bg-sky-700 px-3 py-1.5 font-semibold text-white hover:bg-sky-800 whitespace-nowrap shrink-0"
                      >
                        Simpan Rute
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Manual Add Schedule */}
          <form
            onSubmit={handleAddManualSchedule}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h3 className="font-display text-base font-bold text-slate-950">
              Tambah Jadwal & Tarif Rute Baru (Diskon Langsung Per Rute)
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-600">Pelabuhan Asal</label>
                <input
                  type="text"
                  required
                  value={newOrigin}
                  onChange={(e) => setNewOrigin(e.target.value)}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Pelabuhan Tujuan
                </label>
                <input
                  type="text"
                  required
                  value={newDest}
                  onChange={(e) => setNewDest(e.target.value)}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Nama Kapal</label>
                <input
                  type="text"
                  required
                  value={newShip}
                  onChange={(e) => setNewShip(e.target.value)}
                  placeholder="KM Dharma Kencana V"
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Operator</label>
                <input
                  type="text"
                  required
                  value={newOperator}
                  onChange={(e) => setNewOperator(e.target.value)}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Tanggal Berangkat
                </label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Jam (WITA)</label>
                <input
                  type="text"
                  required
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Estimasi Tiba</label>
                <input
                  type="text"
                  required
                  value={newArrival}
                  onChange={(e) => setNewArrival(e.target.value)}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Kursi Tersedia</label>
                <input
                  type="number"
                  required
                  value={newSeats}
                  onChange={(e) => setNewSeats(e.target.value)}
                  className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Tarif Ekonomi</label>
                <input
                  type="number"
                  required
                  value={newPriceEko}
                  onChange={(e) => setNewPriceEko(e.target.value)}
                  className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Tarif Bisnis</label>
                <input
                  type="number"
                  required
                  value={newPriceBis}
                  onChange={(e) => setNewPriceBis(e.target.value)}
                  className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Tarif VIP</label>
                <input
                  type="number"
                  required
                  value={newPriceVip}
                  onChange={(e) => setNewPriceVip(e.target.value)}
                  className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Diskon Langsung Rute
                </label>
                <input
                  type="number"
                  value={newDiscount}
                  onChange={(e) => setNewDiscount(e.target.value)}
                  className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={newDiscountLabel}
                onChange={(e) => setNewDiscountLabel(e.target.value)}
                placeholder="Label Diskon Langsung Rute"
                className="w-full max-w-sm min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-sky-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-800"
              >
                Simpan Jadwal Baru
              </button>
            </div>
          </form>

          {/* Existing Schedules Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Rute & Kapal</th>
                  <th className="px-4 py-3 font-semibold">Keberangkatan</th>
                  <th className="px-4 py-3 font-semibold">Tarif (Eko / Bis / VIP)</th>
                  <th className="px-4 py-3 font-semibold">Diskon Rute</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules
                  .filter((s) => s.is_active === 1)
                  .map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-950">
                          {s.origin_port} → {s.destination_port}
                        </p>
                        <p className="text-slate-500">{s.ship_name}</p>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {s.departure_date} · {s.departure_time}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800">
                        {formatRupiah(s.price_ekonomi)} / {formatRupiah(s.price_bisnis)} /{' '}
                        {formatRupiah(s.price_vip)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-amber-700">
                        {formatRupiah(s.route_discount_amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeactivateSchedule(s.id)}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Nonaktifkan
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 4: IDENTITAS TERKUNCI & MERCHANT QRIS DANA */}
      {subTab === 'identity' && settingsForm && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="border-b border-slate-200 pb-4">
            <h3 className="font-display text-base font-bold text-slate-950">
              Identitas Aplikasi & Pengaturan Merchant QRIS DANA (Terkunci Khusus Admin)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Perubahan nama aplikasi, slogan, wilayah operasional, profil pemilik, dan QRIS DANA
              hanya dapat dilakukan dari sesi Admin yang terautentikasi.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Nama Aplikasi</label>
              <input
                type="text"
                required
                value={settingsForm.app_name}
                onChange={(e) => setSettingsForm({ ...settingsForm, app_name: e.target.value })}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Pemilik Usaha & Pengelola
              </label>
              <input
                type="text"
                required
                value={settingsForm.owner_name}
                onChange={(e) => setSettingsForm({ ...settingsForm, owner_name: e.target.value })}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Keterangan / Slogan Usaha
              </label>
              <input
                type="text"
                required
                value={settingsForm.tagline}
                onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Wilayah Operasional
              </label>
              <input
                type="text"
                required
                value={settingsForm.operational_region}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, operational_region: e.target.value })
                }
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                WhatsApp Admin (Format 62)
              </label>
              <input
                type="text"
                required
                value={settingsForm.admin_whatsapp}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, admin_whatsapp: e.target.value })
                }
                className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                WhatsApp Tampilan
              </label>
              <input
                type="text"
                required
                value={settingsForm.admin_whatsapp_display}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, admin_whatsapp_display: e.target.value })
                }
                className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nama Merchant QRIS DANA
              </label>
              <input
                type="text"
                required
                value={settingsForm.qris_merchant_name}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, qris_merchant_name: e.target.value })
                }
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nomor DANA / NMID
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={settingsForm.qris_dana_number}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, qris_dana_number: e.target.value })
                  }
                  placeholder="085299203889"
                  className="font-mono w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
                />
                <input
                  type="text"
                  required
                  value={settingsForm.qris_nmid}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, qris_nmid: e.target.value })
                  }
                  placeholder="NMID"
                  className="font-mono w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Unggah Gambar QRIS DANA Asli (Opsional — Menggantikan QR Bawaan)
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                  <ImageUp className="h-4 w-4" />
                  <span>Pilih Gambar QRIS DANA</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={handleUploadQrisImage}
                    className="sr-only"
                  />
                </label>
                {settingsForm.qris_image_url && (
                  <span className="text-xs text-emerald-700">
                    Gambar QRIS aktif: {settingsForm.qris_image_url}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 text-right">
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-sky-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Simpan Pengaturan Terkunci
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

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
  UserCheck,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Booking,
  CashLedgerEntry,
  CashSummary,
  PASSENGER_CLASSES,
  PassengerAgePrice,
  PassengerTariffMap,
  RouteSchedule,
  SyncLog,
  TicketClass,
  VehicleTariffItem,
} from '../types/index.ts';
import { formatDateId, formatDateTimeId, formatRupiah } from '../utils/format.ts';
import {
  DLU_DONGGALA_BALIKPAPAN_PASSENGERS,
  DLU_DONGGALA_BALIKPAPAN_VEHICLES,
  DLU_DONGGALA_SURABAYA_PASSENGERS,
  DLU_DONGGALA_SURABAYA_VEHICLES,
  clonePassengerTariffs,
  cloneVehicleTariffs,
} from '../utils/dluPresets.ts';

interface AdminPanelProps {
  onDataChanged: () => void;
}

type AdminSubTab = 'reseller' | 'cashbook' | 'schedules' | 'profile' | 'identity';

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
  const [loadingProofId, setLoadingProofId] = useState<number | null>(null);
  const [proofPreview, setProofPreview] = useState<{
    bookingCode: string;
    url: string;
    fileName: string;
    isPdf: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (proofPreview?.url) {
        URL.revokeObjectURL(proofPreview.url);
      }
    };
  }, [proofPreview]);

  // Cashbook form
  const [cashType, setCashType] = useState<'income' | 'expense'>('expense');
  const [cashCategory, setCashCategory] = useState('Setor Reseller Tiket');
  const [cashDesc, setCashDesc] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [cashDate, setCashDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cashChannel, setCashChannel] = useState('QRIS DANA');

  // Schedule manual add / edit form (9 kelas penumpang + 12 golongan kendaraan)
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [newOrigin, setNewOrigin] = useState('Donggala');
  const [newDest, setNewDest] = useState('Balikpapan');
  const [newShip, setNewShip] = useState('');
  const [newOperator, setNewOperator] = useState('PT Dharma Lautan Utama');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newTime, setNewTime] = useState('14:00');
  const [newArrival, setNewArrival] = useState('16 Jam');
  const [newDiscount, setNewDiscount] = useState('0');
  const [newDiscountLabel, setNewDiscountLabel] = useState('Diskon Langsung Rute');
  const [newSeats, setNewSeats] = useState('180');
  const [newPassengerTariffs, setNewPassengerTariffs] = useState<PassengerTariffMap>(() =>
    clonePassengerTariffs(DLU_DONGGALA_BALIKPAPAN_PASSENGERS)
  );
  const [newVehicleTariffs, setNewVehicleTariffs] = useState<VehicleTariffItem[]>(() =>
    cloneVehicleTariffs(DLU_DONGGALA_BALIKPAPAN_VEHICLES)
  );
  const [showVehicleTariffEditor, setShowVehicleTariffEditor] = useState(false);

  // Monitor source state
  const [syncingExternal, setSyncingExternal] = useState(false);

  // Locked Identity & Profile Settings form
  const [settingsForm, setSettingsForm] = useState<AppSettings | null>(null);
  const [uploadingOwnerPhoto, setUploadingOwnerPhoto] = useState(false);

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

  async function handleViewPaymentProof(b: Booking) {
    if (!adminToken || !b.payment_proof_path) return;
    setErrorMsg(null);
    setLoadingProofId(b.id);
    try {
      const res = await fetch(`/api/admin/bookings/${b.id}/payment-proof`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal memuat bukti bayar.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (proofPreview?.url) {
        URL.revokeObjectURL(proofPreview.url);
      }
      const fileName = b.payment_proof_name || b.payment_proof_path;
      const isPdf = blob.type === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
      setProofPreview({
        bookingCode: b.booking_code,
        url,
        fileName,
        isPdf,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka bukti bayar.');
    } finally {
      setLoadingProofId(null);
    }
  }

  function handleCloseProofPreview() {
    if (proofPreview?.url) {
      URL.revokeObjectURL(proofPreview.url);
    }
    setProofPreview(null);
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

  function handleApplyDluPreset(preset: 'balikpapan' | 'surabaya') {
    setNewOrigin('Donggala');
    setNewOperator('PT Dharma Lautan Utama');
    if (!newShip.trim()) setNewShip('KM Dharma Kencana V');
    if (preset === 'surabaya') {
      setNewDest('Surabaya');
      setNewArrival('42 Jam');
      setNewPassengerTariffs(clonePassengerTariffs(DLU_DONGGALA_SURABAYA_PASSENGERS));
      setNewVehicleTariffs(cloneVehicleTariffs(DLU_DONGGALA_SURABAYA_VEHICLES));
    } else {
      setNewDest('Balikpapan');
      setNewArrival('16 Jam');
      setNewPassengerTariffs(clonePassengerTariffs(DLU_DONGGALA_BALIKPAPAN_PASSENGERS));
      setNewVehicleTariffs(cloneVehicleTariffs(DLU_DONGGALA_BALIKPAPAN_VEHICLES));
    }
  }

  function handleUpdatePassengerTariff(
    cls: TicketClass,
    age: keyof PassengerAgePrice,
    rawVal: string
  ) {
    const parsed = Math.max(0, Math.floor(Number(rawVal) || 0));
    setNewPassengerTariffs((prev) => ({
      ...prev,
      [cls]: {
        ...prev[cls],
        [age]: parsed,
      },
    }));
  }

  function handleUpdateVehicleTariff(
    index: number,
    field: 'price_kosong' | 'price_isi',
    rawVal: string
  ) {
    setNewVehicleTariffs((prev) =>
      prev.map((item, i) => {
        if (i !== index || item.is_nego) return item;
        if (rawVal.trim() === '' && field === 'price_isi') {
          return { ...item, price_isi: null };
        }
        const parsed = Math.max(0, Math.floor(Number(rawVal) || 0));
        return { ...item, [field]: parsed };
      })
    );
  }

  function handleStartEditSchedule(s: RouteSchedule) {
    setEditingScheduleId(s.id);
    setNewOrigin(s.origin_port);
    setNewDest(s.destination_port);
    setNewShip(s.ship_name);
    setNewOperator(s.operator_name);
    setNewDate(s.departure_date);
    setNewTime(s.departure_time);
    setNewArrival(s.arrival_estimate);
    setNewDiscount(String(s.route_discount_amount ?? 0));
    setNewDiscountLabel(s.route_discount_label || 'Diskon Langsung Rute');
    setNewSeats(String(s.seats_available ?? 100));
    setNewPassengerTariffs(clonePassengerTariffs(s.passenger_tariffs));
    setNewVehicleTariffs(cloneVehicleTariffs(s.vehicle_tariffs));
    setNotice(`Mengedit tarif & jadwal: ${s.origin_port} → ${s.destination_port} (${s.ship_name})`);
    setErrorMsg(null);
    document.getElementById('admin-schedule-form')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleCancelEditSchedule() {
    setEditingScheduleId(null);
    setNewShip('');
    setNewDiscount('0');
    setNewPassengerTariffs(clonePassengerTariffs(DLU_DONGGALA_BALIKPAPAN_PASSENGERS));
    setNewVehicleTariffs(cloneVehicleTariffs(DLU_DONGGALA_BALIKPAPAN_VEHICLES));
    setErrorMsg(null);
    setNotice(null);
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
          id: editingScheduleId ?? undefined,
          origin_port: newOrigin,
          destination_port: newDest,
          ship_name: newShip,
          operator_name: newOperator,
          departure_date: newDate,
          departure_time: newTime,
          arrival_estimate: newArrival,
          price_ekonomi: newPassengerTariffs.Ekonomi.dewasa,
          price_bisnis: newPassengerTariffs['Kelas 2'].dewasa,
          price_vip: newPassengerTariffs.VIP.dewasa,
          passenger_tariffs: newPassengerTariffs,
          vehicle_tariffs: newVehicleTariffs,
          route_discount_amount: Number(newDiscount) || 0,
          route_discount_label: newDiscountLabel || null,
          seats_available: Number(newSeats) || 100,
          source_provider: 'manual',
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan jadwal.');
      const wasEditing = editingScheduleId !== null;
      setEditingScheduleId(null);
      setNewShip('');
      setNotice(
        wasEditing
          ? 'Jadwal & seluruh tarif kelas penumpang/kendaraan berhasil diperbarui.'
          : 'Jadwal & tarif 9 kelas penumpang serta 12 golongan kendaraan berhasil ditambahkan.'
      );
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

  function normalizeWa62(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('62')) return digits;
    return `62${digits}`;
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!adminToken || !settingsForm) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      const payload = {
        app_name: settingsForm.app_name,
        tagline: settingsForm.tagline,
        operational_region: settingsForm.operational_region,
        owner_name: settingsForm.owner_name,
        admin_whatsapp: normalizeWa62(settingsForm.admin_whatsapp) || settingsForm.admin_whatsapp,
        admin_whatsapp_display: settingsForm.admin_whatsapp_display,
        admin_email: settingsForm.admin_email,
        qris_merchant_name: settingsForm.qris_merchant_name,
        qris_nmid: settingsForm.qris_nmid,
        qris_dana_number: settingsForm.qris_dana_number,
        qris_payload_string: settingsForm.qris_payload_string,
        promo_banner_text: settingsForm.promo_banner_text,
        hero_title: settingsForm.hero_title,
        hero_description: settingsForm.hero_description,
        owner_role: settingsForm.owner_role,
        owner_bio: settingsForm.owner_bio,
        footer_address: settingsForm.footer_address,
        footer_note: settingsForm.footer_note,
      };
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan.');
      setSettings(data.settings);
      setSettingsForm(data.settings);
      setNotice('Profil usaha, tampilan halaman, footer & QRIS DANA berhasil diperbarui.');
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

  async function handleUploadOwnerPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    setErrorMsg(null);
    setNotice(null);
    setUploadingOwnerPhoto(true);
    try {
      const formData = new FormData();
      formData.append('ownerPhoto', file);
      const res = await fetch('/api/admin/settings/owner-photo', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah foto pemilik usaha.');
      setSettings(data.settings);
      setSettingsForm(data.settings);
      setNotice('Foto pemilik usaha / admin berhasil diperbarui.');
      onDataChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload foto pemilik usaha gagal.');
    } finally {
      setUploadingOwnerPhoto(false);
      e.target.value = '';
    }
  }

  // Gate: Admin PIN Login or First-Run Setup
  if (!adminToken) {
    return (
      <section className="px-4 py-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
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
                Khusus Pengelola Resmi · Penyimpanan: {dbEngine}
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
    <section className="px-4 py-4">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-950">
            Panel Admin {settings?.app_name || 'Aplikasi'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Pengelola: {settings?.owner_name || 'Admin'} · Penyimpanan: {dbEngine}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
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
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-sky-700 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Paket Joomla (.zip)</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation horizontal mobile tab bar */}
      <div className="mt-4 flex gap-1.5 overflow-x-auto rounded-xl bg-slate-100 p-1 no-scrollbar">
        {(
          [
            { id: 'reseller', label: 'Antrean E-Tiket Reseller', icon: Ticket },
            { id: 'cashbook', label: 'Buku Kas Usaha', icon: BookOpen },
            { id: 'schedules', label: 'Jadwal & Tarif Kapal', icon: RefreshCw },
            { id: 'profile', label: 'Profil Usaha & Admin', icon: UserCheck },
            { id: 'identity', label: 'Merchant QRIS DANA', icon: Settings },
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
          {proofPreview && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-slate-950">
                    Bukti Bayar — {proofPreview.bookingCode}
                  </p>
                  <p className="text-xs text-slate-600">{proofPreview.fileName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={proofPreview.url}
                    download={proofPreview.fileName}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCloseProofPreview}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    aria-label="Tutup pratinjau bukti bayar"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {proofPreview.isPdf ? (
                <iframe
                  src={proofPreview.url}
                  title={`Bukti bayar ${proofPreview.bookingCode}`}
                  className="h-[420px] w-full rounded-xl border border-slate-200 bg-white"
                />
              ) : (
                <img
                  src={proofPreview.url}
                  alt={`Bukti bayar ${proofPreview.bookingCode}`}
                  className="mx-auto max-h-[460px] rounded-xl border border-slate-200 bg-white object-contain"
                />
              )}
            </div>
          )}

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
                        {b.payment_status === 'paid'
                          ? `${b.payment_method || 'QRIS DANA'} Lunas`
                          : 'Belum Dibayar'}
                      </p>
                      {b.payment_reference && (
                        <p className="font-mono mt-0.5 text-[11px] text-slate-500">
                          Ref: {b.payment_reference}
                        </p>
                      )}
                      {b.payment_proof_path && (
                        <button
                          type="button"
                          disabled={loadingProofId === b.id}
                          onClick={() => handleViewPaymentProof(b)}
                          className="mt-1 inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-60"
                        >
                          <Eye className="h-3 w-3" />
                          <span>
                            {loadingProofId === b.id ? 'Memuat...' : 'Lihat Bukti Bayar'}
                          </span>
                        </button>
                      )}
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
                      className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3"
                    >
                      <div>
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

                      <div>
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

                      <div>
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

                      <button
                        type="submit"
                        disabled={uploadingBookingId === b.id}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
                      >
                        <FileUp className="h-4 w-4" />
                        <span>
                          {uploadingBookingId === b.id
                            ? 'Mengunggah...'
                            : b.reseller_status === 'issued'
                            ? 'Perbarui E-Tiket'
                            : 'Terbitkan E-Tiket'}
                        </span>
                      </button>

                      {b.reseller_status === 'issued' && (
                        <p className="text-xs font-medium text-emerald-700">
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
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] text-slate-500">Total Pemasukan</p>
              <p className="font-mono mt-1 text-base font-bold text-emerald-700 tabular-nums">
                {formatRupiah(cashSummary.totalIncome)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] text-slate-500">Total Pengeluaran</p>
              <p className="font-mono mt-1 text-base font-bold text-rose-700 tabular-nums">
                {formatRupiah(cashSummary.totalExpense)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] text-slate-500">Laba Bersih</p>
              <p className="font-mono mt-1 text-base font-bold text-slate-950 tabular-nums">
                {formatRupiah(cashSummary.netProfit)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] text-slate-500">Sisa Penagihan</p>
              <p className="font-mono mt-1 text-base font-bold text-amber-700 tabular-nums">
                {formatRupiah(cashSummary.pendingReceivables)}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                {cashSummary.unpaidBookingsCount} belum lunas
              </p>
            </div>
          </div>

          {/* Add Cash Entry Form */}
          <form
            onSubmit={handleAddCashEntry}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-700">Tanggal</label>
                <input
                  type="date"
                  required
                  value={cashDate}
                  onChange={(e) => setCashDate(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
            </div>

            <div>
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

            <div>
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

            <div className="grid grid-cols-2 gap-2.5">
              <div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-700">Kanal Bayar</label>
                <input
                  type="text"
                  value={cashChannel}
                  onChange={(e) => setCashChannel(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 text-xs font-semibold text-white hover:bg-sky-800"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan Catatan Kas</span>
            </button>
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

      {/* SUBTAB 3: JADWAL & PEMANTAUAN DLU/DARMAWISATA */}
      {subTab === 'schedules' && (
        <div className="mt-6 space-y-6">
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

          {/* Manual Add / Edit Schedule with Full 9 Passenger Classes & 12 Vehicle Categories */}
          <form
            id="admin-schedule-form"
            onSubmit={handleAddManualSchedule}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-950">
                  {editingScheduleId
                    ? `Edit Jadwal & Tarif Rute (#${editingScheduleId})`
                    : 'Tambah Jadwal & Tarif Rute Baru (9 Kelas Penumpang + Kendaraan)'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Atur harga berbeda untuk Ekonomi, Ekonomi Duduk, Ekonomi Tidur, Kelas 3 / Cabin,
                  Sea View, Kelas 2, Kelas 1, dan VIP (Dewasa / Anak / Bayi).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyDluPreset('balikpapan')}
                  className="min-h-[36px] rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Preset DLU Balikpapan
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyDluPreset('surabaya')}
                  className="min-h-[36px] rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Preset DLU Surabaya
                </button>
                {editingScheduleId && (
                  <button
                    type="button"
                    onClick={handleCancelEditSchedule}
                    className="min-h-[36px] rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="grid grid-cols-2 gap-2.5">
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
              </div>
              <div className="grid grid-cols-2 gap-2.5">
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
              </div>
              <div className="grid grid-cols-2 gap-2.5">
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
              </div>
              <div className="grid grid-cols-2 gap-2.5">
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
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Diskon Rute (Rp)
                  </label>
                  <input
                    type="number"
                    value={newDiscount}
                    onChange={(e) => setNewDiscount(e.target.value)}
                    className="font-mono mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Label Diskon Rute
                  </label>
                  <input
                    type="text"
                    value={newDiscountLabel}
                    onChange={(e) => setNewDiscountLabel(e.target.value)}
                    placeholder="Diskon Rute"
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 9 Passenger Class Tariffs Editor */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  Daftar Harga Tiket Penumpang per Jenis Kelas (9 Kelas × Dewasa / Anak / Bayi)
                </p>
                <span className="text-[11px] text-slate-500">Isi nominal dalam Rupiah</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Jenis Tiket Penumpang</th>
                      <th className="px-2.5 py-2.5 font-semibold">Tarif Dewasa (Rp)</th>
                      <th className="px-2.5 py-2.5 font-semibold">Tarif Anak (Rp)</th>
                      <th className="px-2.5 py-2.5 font-semibold">Tarif Bayi (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {PASSENGER_CLASSES.map((cls) => {
                      const row = newPassengerTariffs[cls];
                      return (
                        <tr key={cls}>
                          <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                            {cls}
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              min={1000}
                              required
                              aria-label={`${cls} Dewasa`}
                              value={row.dewasa}
                              onChange={(e) =>
                                handleUpdatePassengerTariff(cls, 'dewasa', e.target.value)
                              }
                              className="font-mono w-full min-w-[110px] min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs tabular-nums"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              min={0}
                              required
                              aria-label={`${cls} Anak`}
                              value={row.anak}
                              onChange={(e) =>
                                handleUpdatePassengerTariff(cls, 'anak', e.target.value)
                              }
                              className="font-mono w-full min-w-[110px] min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs tabular-nums"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              min={0}
                              required
                              aria-label={`${cls} Bayi`}
                              value={row.bayi}
                              onChange={(e) =>
                                handleUpdatePassengerTariff(cls, 'bayi', e.target.value)
                              }
                              className="font-mono w-full min-w-[110px] min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs tabular-nums"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 12 Vehicle Categories Editor */}
            <div className="border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  Tarif Tiket Kendaraan (Golongan II.A s/d VII — Kosong / Isi)
                </p>
                <button
                  type="button"
                  onClick={() => setShowVehicleTariffEditor((v) => !v)}
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  {showVehicleTariffEditor
                    ? 'Sembunyikan Editor Kendaraan'
                    : 'Ubah Tarif 12 Golongan Kendaraan'}
                </button>
              </div>

              {showVehicleTariffEditor && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Gol</th>
                        <th className="px-3 py-2 font-semibold">Jenis Kendaraan</th>
                        <th className="px-2.5 py-2 font-semibold">Tarif Kosong (Rp)</th>
                        <th className="px-2.5 py-2 font-semibold">Tarif Isi (Rp)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {newVehicleTariffs.map((v, idx) => (
                        <tr key={v.golongan}>
                          <td className="px-3 py-1.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                            {v.golongan}
                          </td>
                          <td className="px-3 py-1.5 text-slate-800">{v.label}</td>
                          <td className="px-2 py-1.5">
                            {v.is_nego ? (
                              <span className="font-mono text-xs font-semibold text-amber-700">
                                NEGO
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                value={v.price_kosong ?? ''}
                                onChange={(e) =>
                                  handleUpdateVehicleTariff(idx, 'price_kosong', e.target.value)
                                }
                                className="font-mono w-full min-w-[120px] min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs tabular-nums"
                              />
                            )}
                          </td>
                          <td className="px-2 py-1.5">
                            {v.is_nego ? (
                              <span className="font-mono text-xs font-semibold text-amber-700">
                                NEGO
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                placeholder="-"
                                value={v.price_isi ?? ''}
                                onChange={(e) =>
                                  handleUpdateVehicleTariff(idx, 'price_isi', e.target.value)
                                }
                                className="font-mono w-full min-w-[120px] min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs tabular-nums"
                              />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-3">
              {editingScheduleId && (
                <button
                  type="button"
                  onClick={handleCancelEditSchedule}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-sky-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-800"
              >
                {editingScheduleId ? 'Simpan Perubahan Jadwal & Tarif' : 'Simpan Jadwal Baru'}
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
                  <th className="px-4 py-3 font-semibold">
                    Tarif Penumpang (Eko Duduk / Eko Tidur / Kls 3 Cabin / VIP)
                  </th>
                  <th className="px-4 py-3 font-semibold">Diskon Rute</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules
                  .filter((s) => s.is_active === 1)
                  .map((s) => {
                    const pt = s.passenger_tariffs;
                    return (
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
                        <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-800">
                          <div>
                            Duduk {formatRupiah(pt?.['Ekonomi Duduk']?.dewasa ?? s.price_ekonomi)}{' '}
                            · Tidur {formatRupiah(pt?.['Ekonomi Tidur']?.dewasa ?? s.price_ekonomi)}
                          </div>
                          <div className="mt-0.5 text-slate-600">
                            Cabin 3{' '}
                            {formatRupiah(pt?.['Kelas 3 / Cabin']?.dewasa ?? s.price_bisnis)} · VIP{' '}
                            {formatRupiah(pt?.VIP?.dewasa ?? s.price_vip)}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-amber-700">
                          {formatRupiah(s.route_discount_amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleStartEditSchedule(s)}
                            className="mr-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50"
                          >
                            Edit Tarif
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeactivateSchedule(s.id)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Nonaktifkan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 4: PROFIL USAHA, HALAMAN UTAMA, FOTO PEMILIK & FOOTER */}
      {subTab === 'profile' && settingsForm && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-4 space-y-5 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h3 className="font-display text-base font-bold text-slate-950">
              Profil Usaha, Konten Halaman, Pemilik & Footer
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Ubah nama usaha, foto & profil pengusaha/admin, nomor WhatsApp, teks halaman atas,
              serta alamat & catatan footer.
            </p>
          </div>

          {/* Foto Pengusaha & Identitas Pemilik */}
          <div className="space-y-3.5">
            <p className="text-xs font-bold text-slate-900">
              Foto Pengusaha & Profil Admin (Tampil di Bawah Form Pemesanan)
            </p>
            <div className="flex items-center gap-3.5">
              <div className="shrink-0">
                {settingsForm.owner_photo_url ? (
                  <img
                    src={settingsForm.owner_photo_url}
                    alt={settingsForm.owner_name}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 rounded-2xl border border-slate-300 object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-2 text-center text-[11px] font-medium text-slate-500">
                    Belum ada foto
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <label className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-sky-700 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100">
                  <ImageUp className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {uploadingOwnerPhoto
                      ? 'Mengunggah Foto...'
                      : settingsForm.owner_photo_url
                        ? 'Ganti Foto Pengusaha'
                        : 'Unggah Foto Pengusaha'}
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    disabled={uploadingOwnerPhoto}
                    onChange={handleUploadOwnerPhoto}
                    className="sr-only"
                  />
                </label>
                <p className="text-[11px] text-slate-500">JPG, PNG, WEBP (maks. 4 MB).</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Usaha / Platform
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.app_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, app_name: e.target.value })}
                  placeholder="Contoh: Donggala Bahari Express"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Slogan Singkat Usaha
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Pemilik Usaha / Admin
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.owner_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, owner_name: e.target.value })}
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Jabatan / Peran Pemilik
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.owner_role}
                  onChange={(e) => setSettingsForm({ ...settingsForm, owner_role: e.target.value })}
                  placeholder="Contoh: Pemilik Usaha & Admin Resmi"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Penjelasan Singkat Pemilik Usaha (Tampil di Bawah Foto)
                </label>
                <textarea
                  rows={3}
                  required
                  value={settingsForm.owner_bio}
                  onChange={(e) => setSettingsForm({ ...settingsForm, owner_bio: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Kontak WhatsApp & Email Admin */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-bold text-slate-900">Kontak WhatsApp & Email Admin</p>
            <div className="grid grid-cols-1 gap-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    No. WA Tampilan
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.admin_whatsapp_display}
                    onChange={(e) => {
                      const val = e.target.value;
                      const normalized = normalizeWa62(val);
                      setSettingsForm({
                        ...settingsForm,
                        admin_whatsapp_display: val,
                        admin_whatsapp: normalized || settingsForm.admin_whatsapp,
                      });
                    }}
                    placeholder="085299203889"
                    className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    WA Tautan (62)
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.admin_whatsapp}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, admin_whatsapp: e.target.value })
                    }
                    placeholder="6285299203889"
                    className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Admin</label>
                <input
                  type="email"
                  required
                  value={settingsForm.admin_email}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, admin_email: e.target.value })
                  }
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Teks Bagian Atas Halaman Utama (Hero) */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-bold text-slate-900">Teks Bagian Atas Halaman Utama</p>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Label Wilayah di Atas Judul Utama
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.operational_region}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, operational_region: e.target.value })
                  }
                  placeholder="Kabupaten Donggala & Sulawesi Tengah (Donggala, Pantoloan/Palu, Wani)"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Judul Utama (Headline)
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.hero_title}
                  onChange={(e) => setSettingsForm({ ...settingsForm, hero_title: e.target.value })}
                  placeholder="Tiket Kapal Laut Resmi dari Donggala, Pantoloan & Wani"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Paragraf Deskripsi Utama
                </label>
                <textarea
                  rows={3}
                  required
                  value={settingsForm.hero_description}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, hero_description: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Teks Banner Promo Foto Kapal
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.promo_banner_text}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, promo_banner_text: e.target.value })
                  }
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Pengelolaan Footer */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-bold text-slate-900">Pengelolaan Footer Aplikasi</p>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Alamat Lengkap (Tampil di Footer & Profil)
                </label>
                <input
                  type="text"
                  value={settingsForm.footer_address}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, footer_address: e.target.value })
                  }
                  placeholder="Contoh: Jl. Pelabuhan Donggala No. 12, Kab. Donggala, Sulawesi Tengah"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Tambahan Footer
                </label>
                <input
                  type="text"
                  value={settingsForm.footer_note}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, footer_note: e.target.value })
                  }
                  placeholder="Contoh: Layanan Tiket Kapal Resmi Penumpang & Kendaraan Setiap Hari"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-xl bg-sky-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Simpan Profil Usaha & Tampilan
            </button>
          </div>
        </form>
      )}

      {/* SUBTAB 5: IDENTITAS TERKUNCI & MERCHANT QRIS DANA */}
      {subTab === 'identity' && settingsForm && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h3 className="font-display text-base font-bold text-slate-950">
              Merchant QRIS DANA & Identitas Terkunci
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Pengaturan akun penerima pembayaran QRIS & transfer nomor DANA.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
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

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nomor DANA</label>
                <input
                  type="text"
                  required
                  value={settingsForm.qris_dana_number}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, qris_dana_number: e.target.value })
                  }
                  placeholder="085299203889"
                  className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">NMID QRIS</label>
                <input
                  type="text"
                  required
                  value={settingsForm.qris_nmid}
                  onChange={(e) => setSettingsForm({ ...settingsForm, qris_nmid: e.target.value })}
                  placeholder="NMID"
                  className="font-mono mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Unggah Gambar QRIS DANA Asli (Opsional — Menggantikan QR Bawaan)
              </label>
              <div className="mt-1.5 space-y-2">
                <label className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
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
                  <p className="truncate text-xs text-emerald-700">
                    Gambar QRIS aktif: {settingsForm.qris_image_url}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-xl bg-sky-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Simpan Pengaturan QRIS DANA
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

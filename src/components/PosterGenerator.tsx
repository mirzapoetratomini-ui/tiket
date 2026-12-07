import { useEffect, useRef, useState } from 'react';
import { Download, MessageCircle, Printer } from 'lucide-react';
import { AppSettings, RouteSchedule } from '../types/index.ts';
import { buildAdminWhatsappUrl, formatDateId, formatRupiah } from '../utils/format.ts';

interface PosterGeneratorProps {
  settings: AppSettings;
  schedules: RouteSchedule[];
}

export function PosterGenerator({ settings, schedules }: PosterGeneratorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [posterTitle, setPosterTitle] = useState('BERANGKAT HARI INI & MINGGU INI');
  const [posterSubtitle, setPosterSubtitle] = useState(
    'Tiket Kapal Laut Resmi Sulawesi Tengah — Kalimantan & Sekitarnya'
  );
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    schedules.slice(0, 4).map((s) => s.id)
  );
  const [includeQrisBadge, setIncludeQrisBadge] = useState(true);

  useEffect(() => {
    if (selectedIds.length === 0 && schedules.length > 0) {
      setSelectedIds(schedules.slice(0, 4).map((s) => s.id));
    }
  }, [schedules, selectedIds.length]);

  const featuredRoutes = schedules.filter((s) => selectedIds.includes(s.id)).slice(0, 4);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0C4A6E');
    bgGrad.addColorStop(0.36, '#0F172A');
    bgGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric wave lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(W - 80, 120, 160 + i * 75, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Header brand
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(settings.app_name.toUpperCase(), 72, 95);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText(settings.operational_region, 72, 134);

    // Main Headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 58px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(posterTitle.slice(0, 32), 72, 224);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 26px "DM Sans", sans-serif';
    ctx.fillText(posterSubtitle.slice(0, 62), 72, 272);

    // Route Cards
    let y = 330;
    const cardHeight = 185;
    featuredRoutes.forEach((route) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(72, y, W - 144, cardHeight, 22);
      ctx.fill();

      // Route title
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${route.origin_port}  ->  ${route.destination_port}`, 106, y + 54);

      // Ship & schedule
      ctx.fillStyle = '#475569';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText(
        `${route.ship_name}  ·  ${formatDateId(route.departure_date)}  ·  ${route.departure_time} WITA`,
        106,
        y + 92
      );

      // Prices row
      ctx.fillStyle = '#0369A1';
      ctx.font = '700 23px "JetBrains Mono", monospace';
      ctx.fillText(
        `Ekonomi ${formatRupiah(route.price_ekonomi)}  |  Kabin/Kls 2 ${formatRupiah(route.price_bisnis)}  |  VIP ${formatRupiah(route.price_vip)}`,
        106,
        y + 136
      );

      ctx.fillStyle = route.route_discount_amount > 0 ? '#B45309' : '#475569';
      ctx.font = '700 19px "DM Sans", sans-serif';
      const noteText =
        route.route_discount_amount > 0
          ? `Diskon Langsung ${formatRupiah(route.route_discount_amount)}/orang · Tersedia 9 Kelas & Tiket Kendaraan`
          : `Tersedia 9 Kelas Penumpang (Dws/Ank/Byi) & Kendaraan Gol. II.A - VII`;
      ctx.fillText(noteText, 106, y + 168);

      y += cardHeight + 22;
    });

    // Footer Box
    const footerY = H - 220;
    ctx.fillStyle = '#0369A1';
    ctx.beginPath();
    ctx.roundRect(72, footerY, W - 144, 152, 22);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Pesan Resmi via WhatsApp: ${settings.admin_whatsapp_display}`, 108, footerY + 62);

    ctx.fillStyle = '#E0F2FE';
    ctx.font = '500 24px "DM Sans", sans-serif';
    const subFooter = includeQrisBadge
      ? `Pengelola: ${settings.owner_name}  ·  Pembayaran QRIS DANA (${settings.qris_dana_number})`
      : `Pengelola: ${settings.owner_name}  ·  Konfirmasi Otomatis WhatsApp & Email`;
    ctx.fillText(subFooter, 108, footerY + 112);
  }, [settings, posterTitle, posterSubtitle, featuredRoutes, includeQrisBadge]);

  function toggleRouteSelection(id: number) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `poster-promo-${settings.app_name.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function handlePrintPoster() {
    window.print();
  }

  const shareText = [
    `*${posterTitle} - ${settings.app_name}*`,
    posterSubtitle,
    '',
    ...featuredRoutes.map(
      (r) =>
        `• *${r.origin_port} -> ${r.destination_port}* (${r.ship_name}, ${formatDateId(r.departure_date)} ${r.departure_time} WITA)\n  Mulai Ekonomi ${formatRupiah(r.price_ekonomi)} s/d VIP ${formatRupiah(r.price_vip)} (9 Kelas + Kendaraan Gol. II.A - VII)${r.route_discount_amount > 0 ? ` · Diskon Rute ${formatRupiah(r.route_discount_amount)}` : ''}`
    ),
    '',
    `Pembayaran QRIS DANA resmi. Hubungi Admin ${settings.owner_name}: ${settings.admin_whatsapp_display}`,
  ].join('\n');

  const waShareUrl = buildAdminWhatsappUrl(settings.admin_whatsapp, shareText);

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
          Generator Poster Promosi Siap Cetak & WhatsApp
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Susun poster tarif & jadwal kapal laut resolusi tinggi (1080×1350px) untuk status
          WhatsApp, grup pelanggan, atau dicetak di loket.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div>
            <label htmlFor="poster-title" className="block text-xs font-semibold text-slate-700">
              Judul Poster
            </label>
            <input
              id="poster-title"
              type="text"
              value={posterTitle}
              onChange={(e) => setPosterTitle(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="poster-sub" className="block text-xs font-semibold text-slate-700">
              Subjudul Keterangan
            </label>
            <input
              id="poster-sub"
              type="text"
              value={posterSubtitle}
              onChange={(e) => setPosterSubtitle(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700">
              Pilih Rute yang Ditampilkan (Maks. 4 Rute)
            </p>
            <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {schedules.map((route) => {
                const checked = selectedIds.includes(route.id);
                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => toggleRouteSelection(route.id)}
                    className={`flex w-full min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      checked
                        ? 'border-sky-700 bg-sky-50 text-sky-950 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      {route.origin_port} → {route.destination_port} ({route.ship_name})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatRupiah(route.price_ekonomi)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeQrisBadge}
              onChange={(e) => setIncludeQrisBadge(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-700"
            />
            <span>Cantumkan info pembayaran QRIS DANA ({settings.qris_dana_number})</span>
          </label>

          <div className="flex flex-col gap-2.5 border-t border-slate-200 pt-4 sm:flex-row">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Poster PNG</span>
            </button>

            <a
              href={waShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Kirim ke WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handlePrintPoster}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        {/* Live Poster Preview */}
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-slate-100 p-4 sm:p-6 lg:col-span-7">
          <canvas
            ref={canvasRef}
            className="h-auto w-full max-w-[460px] rounded-xl border border-slate-300 bg-slate-900 shadow-sm"
          />
        </div>
      </div>
    </section>
  );
}

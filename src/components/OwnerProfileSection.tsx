import { MapPin, MessageCircle, ShieldCheck } from 'lucide-react';
import { AppSettings } from '../types/index.ts';
import { buildAdminWhatsappUrl } from '../utils/format.ts';

interface OwnerProfileSectionProps {
  settings: AppSettings;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function OwnerProfileSection({ settings }: OwnerProfileSectionProps) {
  const waUrl = buildAdminWhatsappUrl(
    settings.admin_whatsapp,
    `Halo ${settings.owner_name} (${settings.app_name}), saya ingin berkonsultasi atau menanyakan pemesanan tiket kapal.`
  );

  return (
    <section id="owner-profile-section" className="px-4 pb-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3.5">
          <div className="shrink-0">
            {settings.owner_photo_url ? (
              <img
                src={settings.owner_photo_url}
                alt={`Foto ${settings.owner_name}`}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="font-display flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 text-lg font-extrabold text-sky-800">
                {getInitials(settings.owner_name)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-800">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sky-700" />
              <span className="truncate">{settings.owner_role || 'Pemilik & Admin Resmi'}</span>
            </div>
            <h3 className="font-display mt-0.5 truncate text-base font-bold tracking-tight text-slate-950">
              {settings.owner_name}
            </h3>
            <p className="truncate text-xs text-slate-500">{settings.app_name}</p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">{settings.owner_bio}</p>

        {(settings.footer_address || settings.operational_region) && (
          <div className="mt-2.5 flex items-start gap-1.5 text-[11px] text-slate-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{settings.footer_address || settings.operational_region}</span>
          </div>
        )}

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3.5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99]"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Chat WhatsApp ({settings.admin_whatsapp_display})</span>
        </a>
      </div>
    </section>
  );
}

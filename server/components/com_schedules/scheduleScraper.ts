import { RowDataPacket } from 'mysql2/promise';
import { isMysqlConfigured } from '../../config/env.ts';
import {
  SyncLogRecord,
  mysqlExecute,
  mysqlQuery,
  readLocalStore,
  writeLocalStore,
} from '../../config/database.ts';
import { listActiveSchedules } from './scheduleRepository.ts';

const MONITOR_ALLOWLIST = [
  {
    name: 'PT Dharma Lautan Utama (dlu.co.id)',
    url: 'https://dlu.co.id/',
    hostname: 'dlu.co.id',
  },
  {
    name: 'Blog Darmawisata Indonesia',
    url: 'https://blog.darmawisataindonesia.co.id/',
    hostname: 'blog.darmawisataindonesia.co.id',
  },
];

function validateAllowlistedUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Hanya protokol HTTPS yang diizinkan.');
  }
  const allowed = MONITOR_ALLOWLIST.some((entry) => entry.hostname === parsed.hostname);
  if (!allowed) {
    throw new Error('Host tidak termasuk dalam daftar sumber jadwal resmi.');
  }
  return parsed;
}

function extractVesselMentions(html: string): string[] {
  const cleanText = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const matches = cleanText.match(/\bKM\.?\s+[A-Z][A-Za-z0-9\s]{2,28}/g) || [];
  const unique = Array.from(new Set(matches.map((m) => m.replace(/\s+/g, ' ').trim())));
  return unique.slice(0, 8);
}

async function saveSyncLog(entry: Omit<SyncLogRecord, 'id' | 'synced_at'>): Promise<SyncLogRecord> {
  const now = new Date().toISOString();
  if (isMysqlConfigured()) {
    const res = await mysqlExecute(
      `INSERT INTO sync_logs (source_name, source_url, status, parsed_count, summary_message)
       VALUES (?, ?, ?, ?, ?)`,
      [entry.source_name, entry.source_url, entry.status, entry.parsed_count, entry.summary_message]
    );
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM sync_logs WHERE id = ? LIMIT 1',
      [res.insertId]
    );
    return rows[0] as unknown as SyncLogRecord;
  }

  const store = readLocalStore();
  const nextId = ++store.counters.sync_logs;
  const record: SyncLogRecord = {
    ...entry,
    id: nextId,
    synced_at: now,
  };
  store.sync_logs.unshift(record);
  store.sync_logs = store.sync_logs.slice(0, 30);
  writeLocalStore(store);
  return record;
}

export async function listSyncLogs(): Promise<SyncLogRecord[]> {
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM sync_logs ORDER BY id DESC LIMIT 20'
    );
    return rows as unknown as SyncLogRecord[];
  }
  return readLocalStore().sync_logs;
}

export async function runScheduledSourceMonitor(): Promise<{
  results: SyncLogRecord[];
  activeSchedulesCount: number;
  detectedVessels: string[];
}> {
  const activeSchedules = await listActiveSchedules();
  const results: SyncLogRecord[] = [];
  const allDetectedVessels: string[] = [];

  for (const source of MONITOR_ALLOWLIST) {
    try {
      const safeUrl = validateAllowlistedUrl(source.url);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);

      const response = await fetch(safeUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'User-Agent': 'DonggalaBahariExpress-ScheduleMonitor/1.0',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        const log = await saveSyncLog({
          source_name: source.name,
          source_url: source.url,
          status: 'fallback',
          parsed_count: activeSchedules.length,
          summary_message: `Sumber merespons HTTP ${response.status}; mempertahankan ${activeSchedules.length} jadwal terverifikasi lokal.`,
        });
        results.push(log);
        continue;
      }

      const html = await response.text();
      const vessels = extractVesselMentions(html);
      allDetectedVessels.push(...vessels);

      const summary =
        vessels.length > 0
          ? `Terpantau aktif (${vessels.slice(0, 4).join(', ')}). ${activeSchedules.length} rute Donggala/Palu siap dipesan.`
          : `Koneksi sumber berhasil. Mempertahankan ${activeSchedules.length} tarif & jadwal rute Sulawesi Tengah.`;

      const log = await saveSyncLog({
        source_name: source.name,
        source_url: source.url,
        status: 'success',
        parsed_count: vessels.length || activeSchedules.length,
        summary_message: summary,
      });
      results.push(log);
    } catch {
      const log = await saveSyncLog({
        source_name: source.name,
        source_url: source.url,
        status: 'fallback',
        parsed_count: activeSchedules.length,
        summary_message: `Menggunakan cache jadwal & tarif lokal (${activeSchedules.length} rute aktif) saat sumber eksternal tidak dapat dijangkau.`,
      });
      results.push(log);
    }
  }

  return {
    results,
    activeSchedulesCount: activeSchedules.length,
    detectedVessels: Array.from(new Set(allDetectedVessels)),
  };
}

let schedulerStarted = false;

export function startScheduleMonitorCron(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // Jalankan pemantauan terjadwal setiap 6 jam
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  setInterval(() => {
    runScheduledSourceMonitor().catch((err) => {
      console.error('Schedule monitor cron error:', err);
    });
  }, SIX_HOURS_MS);
}

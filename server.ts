import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { ENV, ROOT_DIR, isMysqlConfigured } from './server/config/env.ts';
import { apiRouter } from './server/router.ts';
import { startScheduleMonitorCron } from './server/components/com_schedules/scheduleScraper.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api', apiRouter);

  if (ENV.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  startScheduleMonitorCron();

  app.listen(ENV.PORT, '0.0.0.0', () => {
    console.log(
      `Donggala Bahari Express berjalan di port ${ENV.PORT} (${
        isMysqlConfigured() ? 'Mode Database MySQL' : 'Mode Pratinjau Lokal'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Gagal memulai server:', err);
  process.exit(1);
});

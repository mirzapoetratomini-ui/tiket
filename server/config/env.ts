import fs from 'fs';
import path from 'path';

export const ROOT_DIR = process.cwd();
export const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const UPLOAD_ROOT_DIR = path.resolve(ROOT_DIR, 'uploads');
export const ETICKET_UPLOAD_DIR = path.resolve(UPLOAD_ROOT_DIR, 'etickets');
export const QRIS_UPLOAD_DIR = path.resolve(UPLOAD_ROOT_DIR, 'qris');
export const PAYMENT_PROOF_UPLOAD_DIR = path.resolve(UPLOAD_ROOT_DIR, 'payment_proofs');
export const OWNER_UPLOAD_DIR = path.resolve(UPLOAD_ROOT_DIR, 'owner');

for (const dir of [
  DATA_DIR,
  UPLOAD_ROOT_DIR,
  ETICKET_UPLOAD_DIR,
  QRIS_UPLOAD_DIR,
  PAYMENT_PROOF_UPLOAD_DIR,
  OWNER_UPLOAD_DIR,
]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const ENV = {
  PORT: Number(process.env.PORT || 3000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  ADMIN_PIN: (process.env.ADMIN_PIN || '').trim(),
  SESSION_SECRET: (process.env.SESSION_SECRET || '').trim(),
  MYSQL_HOST: (process.env.MYSQL_HOST || '').trim(),
  MYSQL_PORT: Number(process.env.MYSQL_PORT || 3306),
  MYSQL_USER: (process.env.MYSQL_USER || '').trim(),
  MYSQL_PASSWORD: process.env.MYSQL_PASSWORD || '',
  MYSQL_DATABASE: (process.env.MYSQL_DATABASE || '').trim(),
};

export const isMysqlConfigured = (): boolean => {
  return Boolean(ENV.MYSQL_HOST && ENV.MYSQL_DATABASE && ENV.MYSQL_USER);
};

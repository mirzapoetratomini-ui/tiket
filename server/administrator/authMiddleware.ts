import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { ENV, isMysqlConfigured } from '../config/env.ts';
import { mysqlExecute, mysqlQuery, readLocalStore, writeLocalStore } from '../config/database.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return ENV.SESSION_SECRET || EPHEMERAL_SESSION_SECRET;
}

function hashPinWithSalt(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 64).toString('hex');
}

function verifyPinHash(pin: string, expectedHash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(pin, salt, 64);
  const stored = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

export async function getAdminAuthStatus(): Promise<{
  needsFirstRunSetup: boolean;
  configuredViaEnv: boolean;
}> {
  if (ENV.ADMIN_PIN.length > 0) {
    return { needsFirstRunSetup: false, configuredViaEnv: true };
  }

  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT id, pin_hash FROM admin_credentials WHERE id = 1 LIMIT 1'
    );
    return {
      needsFirstRunSetup: rows.length === 0 || !rows[0].pin_hash,
      configuredViaEnv: false,
    };
  }

  const store = readLocalStore();
  return {
    needsFirstRunSetup: !store.admin_credentials?.pin_hash,
    configuredViaEnv: false,
  };
}

export async function claimFirstRunAdminPin(pin: string): Promise<string> {
  if (ENV.ADMIN_PIN.length > 0) {
    throw new Error('PIN Admin sudah dikunci melalui environment server.');
  }

  const cleanPin = pin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 24) {
    throw new Error('PIN Admin minimal 4 karakter dan maksimal 24 karakter.');
  }

  const status = await getAdminAuthStatus();
  if (!status.needsFirstRunSetup) {
    throw new Error('PIN Admin sudah pernah dibuat. Silakan login dengan PIN yang ada.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const pinHash = hashPinWithSalt(cleanPin, salt);

  if (isMysqlConfigured()) {
    await mysqlExecute(
      'INSERT INTO admin_credentials (id, pin_hash, pin_salt) VALUES (1, ?, ?) ON DUPLICATE KEY UPDATE pin_hash = VALUES(pin_hash), pin_salt = VALUES(pin_salt)',
      [pinHash, salt]
    );
  } else {
    const store = readLocalStore();
    store.admin_credentials = {
      id: 1,
      pin_hash: pinHash,
      pin_salt: salt,
      updated_at: new Date().toISOString(),
    };
    writeLocalStore(store);
  }

  return createAdminSessionToken();
}

export async function verifyAdminPinAndCreateToken(pin: string): Promise<string | null> {
  const cleanPin = pin.trim();
  if (!cleanPin) return null;

  if (ENV.ADMIN_PIN.length > 0) {
    const a = Buffer.from(cleanPin, 'utf-8');
    const b = Buffer.from(ENV.ADMIN_PIN, 'utf-8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return createAdminSessionToken();
  }

  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT pin_hash, pin_salt FROM admin_credentials WHERE id = 1 LIMIT 1'
    );
    if (rows.length === 0) return null;
    const valid = verifyPinHash(cleanPin, String(rows[0].pin_hash), String(rows[0].pin_salt));
    return valid ? createAdminSessionToken() : null;
  }

  const store = readLocalStore();
  if (!store.admin_credentials) return null;
  const valid = verifyPinHash(
    cleanPin,
    store.admin_credentials.pin_hash,
    store.admin_credentials.pin_salt
  );
  return valid ? createAdminSessionToken() : null;
}

export function createAdminSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
      jti: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses ditolak. Diperlukan login Admin.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifyAdminSessionToken(token)) {
    res.status(401).json({ error: 'Sesi Admin tidak valid atau telah berakhir.' });
    return;
  }
  next();
}

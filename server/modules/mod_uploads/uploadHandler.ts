import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import {
  ETICKET_UPLOAD_DIR,
  OWNER_UPLOAD_DIR,
  PAYMENT_PROOF_UPLOAD_DIR,
  QRIS_UPLOAD_DIR,
} from '../../config/env.ts';

const ETICKET_ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);
const ETICKET_ALLOWED_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']);

const IMAGE_ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const IMAGE_ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function safeExtension(originalName: string): string {
  return path.extname(originalName || '').toLowerCase();
}

export const eticketUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, ETICKET_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = safeExtension(file.originalname);
      const token = crypto.randomBytes(8).toString('hex');
      cb(null, `eticket_${Date.now()}_${token}${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = safeExtension(file.originalname);
    if (ETICKET_ALLOWED_MIMES.has(file.mimetype) && ETICKET_ALLOWED_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format E-Tiket harus PDF, PNG, atau JPG.'));
    }
  },
});

export const qrisImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, QRIS_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = safeExtension(file.originalname);
      const token = crypto.randomBytes(6).toString('hex');
      cb(null, `qris_dana_${Date.now()}_${token}${ext}`);
    },
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = safeExtension(file.originalname);
    if (IMAGE_ALLOWED_MIMES.has(file.mimetype) && IMAGE_ALLOWED_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Gambar QRIS harus PNG, JPG, atau WEBP.'));
    }
  },
});

export const paymentProofUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, PAYMENT_PROOF_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = safeExtension(file.originalname);
      const token = crypto.randomBytes(8).toString('hex');
      cb(null, `proof_${Date.now()}_${token}${ext}`);
    },
  }),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = safeExtension(file.originalname);
    if (ETICKET_ALLOWED_MIMES.has(file.mimetype) && ETICKET_ALLOWED_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Bukti bayar harus berupa gambar (PNG, JPG, WEBP) atau PDF.'));
    }
  },
});

export const ownerPhotoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, OWNER_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = safeExtension(file.originalname);
      const token = crypto.randomBytes(6).toString('hex');
      cb(null, `owner_${Date.now()}_${token}${ext}`);
    },
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = safeExtension(file.originalname);
    if (IMAGE_ALLOWED_MIMES.has(file.mimetype) && IMAGE_ALLOWED_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Foto pemilik usaha harus berupa gambar PNG, JPG, atau WEBP.'));
    }
  },
});

export function resolveSafeUploadPath(baseDir: string, storedFileName: string): string | null {
  const cleanName = path.basename(storedFileName);
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

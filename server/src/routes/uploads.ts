import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const ALLOWED_BUCKETS = new Set(['resumes', 'maternal-scans', 'tickets']);

function ensureBucketDir(bucket: string): string {
  const dir = path.join(config.uploadDir, bucket);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const bucket = String(req.params.bucket || '').toLowerCase();
    if (!ALLOWED_BUCKETS.has(bucket)) {
      return cb(new Error('Invalid upload bucket'), '');
    }
    cb(null, ensureBucketDir(bucket));
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const base = path
      .basename(file.originalname || 'file', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 60);
    const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    cb(null, `${base || 'upload'}_${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB max
  },
  fileFilter: (_req, file, cb) => {
    const allowedMime = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ];
    if (allowedMime.includes(file.mimetype) || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

// POST /api/uploads/:bucket - Upload a document/scan/attachment to local server storage
router.post(
  '/:bucket',
  authenticate,
  (req: AuthenticatedRequest, res: Response, next) => {
    const bucket = String(req.params.bucket || '').toLowerCase();
    if (!ALLOWED_BUCKETS.has(bucket)) {
      return res.status(400).json({ error: 'Invalid upload bucket. Allowed: resumes, maternal-scans, tickets' });
    }
    upload.single('file')(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'File upload failed' });
      }
      next();
    });
  },
  (req: Request, res: Response) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided in form field "file"' });
    }
    const bucket = String(req.params.bucket).toLowerCase();
    const publicUrl = `/uploads/${bucket}/${req.file.filename}`;
    res.status(201).json({
      publicUrl,
      path: `${bucket}/${req.file.filename}`,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
  }
);

export default router;


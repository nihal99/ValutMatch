import multer from "multer";
import path from "path";
import fs from "fs";
import os from "os";
import crypto from "crypto";
import { getProjectRoot } from "../utils/paths.js";

export const UPLOADS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "vaultmatch-uploads")
  : path.join(getProjectRoot(), "uploads");

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

try {
  ensureUploadsDir();
} catch {
  // Handled lazily on upload
}

const ALLOWED_MIMES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadsDir();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIMES[file.mimetype] || ".jpg";
    const uniqueName = `vm-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    cb(null, uniqueName);
  },
});

export const imageUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB strict max
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES[file.mimetype]) {
      cb(new Error("Invalid file type. Only JPEG, PNG, and WebP images are allowed."));
      return;
    }
    cb(null, true);
  },
});

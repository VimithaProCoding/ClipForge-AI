import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";

const ALLOWED_EXTENSIONS = new Set([".mp4", ".mov", ".mkv", ".webm"]);
// attacker kenek boru .mp4 kiyala rename karala upload karanna puluwan, ethakota mime type eka video/mp4 nathuwa application/octet-stream wenawa. e nisa mime type eka check karanna ona.
const ALLOWED_MIME_TYPES = new Set([
    "video/mp4",
    "video/quicktime",
    "video/x-matroska",
    "video/webm"
]);

const MAX_FILE_SIZE_BYTES = Number(env.MAX_UPLOAD_SIZE_MB || 200) * 1024 * 1024;

const uploadDir = path.resolve(env.UPLOAD_DIR || "storage/uploads");

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : ".mp4";
        // 1 000 000 = 1e6
        const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`;
        cb(null, uniqueName);
    }
});

function fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const isExtValid = ALLOWED_EXTENSIONS.has(ext);
    const isMimeValid = ALLOWED_MIME_TYPES.has(file.mimetype);

    if (!isExtValid || !isMimeValid) {
        const err = new Error("Only .mp4, .mov, .mkv, and .webm video files are allowed");
        err.statusCode = 400;
        return cb(err, false);
    }

    return cb(null, true);
}

const baseUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE_BYTES
    }
});

export function uploadVideo(req, res, next) {
  baseUpload.single("video")(req, res, (err) => {
    if (err) {
      return next(err);
    }

    // check file
    if (!req.file) {
      const missingErr = new Error("Video file is required (field name: 'video')");
      missingErr.statusCode = 400;
      return next(missingErr);
    }

    // file size check
    if (req.file.size === 0) {
      fs.unlink(req.file.path, () => {});
      const emptyErr = new Error("Uploaded video file is empty");
      emptyErr.statusCode = 400;
      return next(emptyErr);
    }

    return next();
  });
}
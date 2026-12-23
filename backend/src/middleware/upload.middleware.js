import multer from 'multer';
import ApiError from '../utils/ApiError.js';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const MAX_FILES_PER_MESSAGE = 4;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);

export const ALLOWED_FILE_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export const sanitizeFilename = (name = 'file') => {
  const base = String(name)
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();
  return (base || 'file').slice(0, 180);
};

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_FILE_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new ApiError(
        400,
        `Unsupported file type (${file.mimetype}). Allowed: PNG, JPG, GIF, WEBP, PDF, TXT, CSV, JSON, ZIP, DOC/DOCX, XLS/XLSX, PPT/PPTX.`
      )
    );
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_MESSAGE,
  },
  fileFilter,
});

export const uploadChatFilesMiddleware = (req, res, next) => {
  upload.array('files', MAX_FILES_PER_MESSAGE)(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Each file must be 5 MB or smaller.'));
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return next(new ApiError(400, `You can attach up to ${MAX_FILES_PER_MESSAGE} files at once.`));
      }
      return next(new ApiError(400, err.message));
    }
    return next(err);
  });
};

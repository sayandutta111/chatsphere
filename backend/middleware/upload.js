const multer = require("multer");
const path = require("path");
const { ensureUploadDirectory } = require("../services/storageService");

const uploadDirectory = ensureUploadDirectory();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDirectory),
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  },
});

const ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

function createMimeFilter(allowedTypes, message) {
  return (_req, file, cb) => {
    if (!allowedTypes.includes(file.mimetype)) {
      const error = new Error(message);
      error.statusCode = 400;
      return cb(error, false);
    }

    cb(null, true);
  };
}

const upload = multer({
  storage,
  fileFilter: createMimeFilter(
    ATTACHMENT_MIME_TYPES,
    "Only JPEG, PNG, WebP images and PDF files are allowed",
  ),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const avatarUpload = multer({
  storage,
  fileFilter: createMimeFilter(
    AVATAR_MIME_TYPES,
    "Avatar must be a JPEG, PNG, or WebP image",
  ),
  limits: { fileSize: 2 * 1024 * 1024 },
});

module.exports = upload;
module.exports.avatarUpload = avatarUpload;

const fs = require("fs");
const path = require("path");

const uploadDirectory = path.join(__dirname, "..", "uploads");

function ensureUploadDirectory() {
  if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
  }
  return uploadDirectory;
}

function getPublicUploadUrl(filename) {
  return `/uploads/${path.basename(filename)}`;
}

function removeLocalFile(filePath) {
  if (!filePath) return;
  fs.unlink(filePath, () => {});
}

function deleteUploadByUrl(url) {
  if (typeof url !== "string" || !url.startsWith("/uploads/")) {
    return;
  }

  const fileName = path.basename(url);
  if (!fileName || fileName === "." || fileName === "..") {
    return;
  }

  const targetPath = path.join(uploadDirectory, fileName);
  if (targetPath.startsWith(uploadDirectory)) {
    fs.unlink(targetPath, () => {});
  }
}

module.exports = {
  uploadDirectory,
  ensureUploadDirectory,
  getPublicUploadUrl,
  removeLocalFile,
  deleteUploadByUrl,
};

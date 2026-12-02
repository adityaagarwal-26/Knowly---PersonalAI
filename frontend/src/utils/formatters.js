export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

export function formatFileSize(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) {
    return "—";
  }

  const size = Number(bytes);
  if (size <= 0) return "0 B";

  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    Math.floor(Math.log(size) / Math.log(1024)),
    units.length - 1
  );
  const value = size / 1024 ** exponent;
  return `${value >= 10 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

export function parseBackendDate(dateString) {
  if (!dateString) return null;
  // SQLite CURRENT_TIMESTAMP returns "YYYY-MM-DD HH:MM:SS" in UTC
  const normalized =
    typeof dateString === "string" &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(dateString)
      ? dateString.replace(" ", "T") + "Z"
      : dateString;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(dateString) {
  const date = parseBackendDate(dateString);
  if (!date) return "Date unavailable";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function validateDocumentFile(file) {
  if (!file) {
    return "Please choose a file to upload.";
  }

  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return `Unsupported file type. Allowed formats: ${ALLOWED_EXTENSIONS.join(", ").toUpperCase()}.`;
  }

  if (file.size === 0) {
    return "The selected file is empty (0 bytes).";
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File "${file.name}" (${formatFileSize(file.size)}) exceeds the 10 MB upload limit.`;
  }

  return null;
}

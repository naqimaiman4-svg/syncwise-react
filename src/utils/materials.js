// Study materials: rules for which files students can attach to a task.

export const MAX_MATERIAL_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_MATERIALS_PER_TASK = 10;

const ALLOWED_EXTENSIONS = [
  "pdf", "png", "jpg", "jpeg", "webp",
  "txt", "md", "doc", "docx", "ppt", "pptx",
];

export const MATERIAL_ACCEPT = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");

export function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${Number((n / (1024 * 1024)).toFixed(1))} MB`;
}

// Returns an error message, or "" if the file can be uploaded.
export function validateMaterial(file, existingCount = 0) {
  if (!file) return "No file selected.";
  if (existingCount >= MAX_MATERIALS_PER_TASK) {
    return `A task can have up to ${MAX_MATERIALS_PER_TASK} files. Remove one first.`;
  }
  const ext = String(file.name || "").split(".").pop().toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return "That file type is not supported. Use PDF, images (PNG, JPG, WebP), text or Markdown notes, or Word/PowerPoint files.";
  }
  if (file.size > MAX_MATERIAL_BYTES) {
    return `That file is too large. The limit is ${formatSize(MAX_MATERIAL_BYTES)} per file.`;
  }
  if (file.size === 0) return "That file is empty.";
  return "";
}

// File names go into the storage path, so keep them simple and safe.
export function safeFileName(name) {
  const cleaned = String(name || "file")
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(-80);
  return cleaned || "file";
}

export function materialIcon(name = "") {
  const ext = name.split(".").pop().toLowerCase();
  if (ext === "pdf") return "📕";
  if (["png", "jpg", "jpeg", "webp"].includes(ext)) return "🖼️";
  if (["ppt", "pptx"].includes(ext)) return "📊";
  return "📝";
}

// Friendly message for a Firebase Storage error.
export function storageErrorMessage(err) {
  switch (err?.code) {
    case "storage/unauthorized":
    case "storage/unauthenticated":
      return "Storage blocked this. Check your Storage security rules, and that your Firebase project is on the Blaze plan.";
    case "storage/bucket-not-found":
    case "storage/no-default-bucket":
      return "Firebase Storage is not set up for this project yet. Open Storage in the Firebase console and click Get started.";
    case "storage/quota-exceeded":
      return "The Firebase Storage quota has been reached.";
    case "storage/retry-limit-exceeded":
    case "storage/network-request-failed":
      return "Network problem. Check your connection and try again.";
    case "storage/object-not-found":
      return "That file no longer exists in storage.";
    case "storage/canceled":
      return "Upload cancelled.";
    default:
      return "Something went wrong with the file. Please try again.";
  }
}

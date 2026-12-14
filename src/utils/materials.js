// Study materials: links (Google Drive, OneDrive, YouTube, websites...) attached to a task.
// Links are saved on the task in Firestore, so no Firebase Storage (and no billing) is needed.

export const MAX_MATERIALS_PER_TASK = 10;

export function newMaterialId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Adds https:// when the student leaves it out ("drive.google.com/...").
export function normalizeUrl(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  return /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`;
}

// Returns an error message, or "" if the link can be added.
export function validateMaterial(url, existingCount = 0) {
  if (existingCount >= MAX_MATERIALS_PER_TASK) {
    return `A task can have up to ${MAX_MATERIALS_PER_TASK} materials. Remove one first.`;
  }
  if (!url) return "Paste a link first.";
  try {
    const parsed = new URL(url);
    // Only web links: blocks javascript: and other unsafe schemes.
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "Use a web link that starts with https://";
    }
    if (!parsed.hostname.includes(".")) return "That does not look like a web link.";
  } catch {
    return "That does not look like a web link.";
  }
  return "";
}

// Name shown when the student does not type one: the site, e.g. "drive.google.com".
export function defaultMaterialName(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Link";
  }
}

export function materialIcon(url = "") {
  const u = url.toLowerCase();
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "🎬";
  if (u.includes("drive.google.com") || u.includes("docs.google.com")) return "📁";
  if (u.includes("onedrive") || u.includes("sharepoint.com")) return "📁";
  if (u.endsWith(".pdf")) return "📕";
  return "🔗";
}

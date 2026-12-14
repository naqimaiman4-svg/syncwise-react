// Study reminders: overdue tasks, tasks due soon, and the daily "what next" message.

export const DUE_SOON_HOURS = 24;

// Firestore Timestamp, Date or date string -> milliseconds (or null)
export function toMillis(value) {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value.toDate === "function") return value.toDate().getTime();
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

// Reminders are on unless the student switched them off (older profiles have no setting yet).
export function remindersEnabled(profile) {
  return profile?.settings?.notificationsEnabled !== false;
}

export function localDateKey(date) {
  const d = new Date(date);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

// Splits unfinished tasks into overdue and due within the next 24 hours, soonest first.
export function getReminders(tasks = [], nowMs) {
  const overdue = [];
  const dueSoon = [];
  for (const task of tasks) {
    if ((task.status || "Pending") === "Completed") continue;
    const dueMs = toMillis(task.dueDate);
    if (dueMs == null) continue;
    if (dueMs < nowMs) overdue.push({ ...task, dueMs });
    else if (dueMs - nowMs <= DUE_SOON_HOURS * 3600e3) dueSoon.push({ ...task, dueMs });
  }
  overdue.sort((a, b) => a.dueMs - b.dueMs);
  dueSoon.sort((a, b) => a.dueMs - b.dueMs);
  return { overdue, dueSoon };
}

export function buildReminderMessage({ overdue, dueSoon }, upNextTitle) {
  const parts = [];
  if (overdue.length) parts.push(`${overdue.length} overdue`);
  if (dueSoon.length) parts.push(`${dueSoon.length} due within 24 hours`);
  const head = parts.join(", ");
  const next = upNextTitle ? `Up next: ${upNextTitle}` : "";
  return [head, next].filter(Boolean).join(". ") || "Time to study!";
}

// Shows a browser notification without ever throwing. Returns true if it was shown.
// Android Chrome forbids `new Notification(...)` ("Illegal constructor") and only
// allows notifications through a service worker, so try that first when one exists.
export async function showNotification(title, options) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    return false;
  }
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall through to the page notification below.
  }
  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

// Every subject gets a stable colour so students can spot it at a glance.
// Class names are written out in full so Tailwind can detect them.
const SUBJECT_STYLES = [
  { chip: "bg-tangerine/15 text-[#a8420d]", dot: "bg-tangerine", bar: "bg-tangerine", tile: "bg-tangerine" },
  { chip: "bg-mint/15 text-[#0b6b58]", dot: "bg-mint", bar: "bg-mint", tile: "bg-mint" },
  { chip: "bg-sky/15 text-[#1d5fb0]", dot: "bg-sky", bar: "bg-sky", tile: "bg-sky" },
  { chip: "bg-bubblegum/15 text-[#b01f6c]", dot: "bg-bubblegum", bar: "bg-bubblegum", tile: "bg-bubblegum" },
  { chip: "bg-lemon/30 text-[#7a5b00]", dot: "bg-lemon", bar: "bg-lemon", tile: "bg-lemon" },
  { chip: "bg-grape/12 text-grape-deep", dot: "bg-grape", bar: "bg-grape", tile: "bg-grape" },
];

export function subjectStyle(name = "General") {
  // djb2 hash plus a final mix, so similar names still get different colours.
  let hash = 5381;
  for (const ch of String(name)) hash = ((hash * 33) ^ ch.charCodeAt(0)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 2246822519) >>> 0;
  hash = (hash ^ (hash >>> 13)) >>> 0;
  return SUBJECT_STYLES[hash % SUBJECT_STYLES.length];
}

// Priority colours: hot pink = High, lemon = Medium, mint = Low.
export const PRIORITY_STYLES = {
  High: { chip: "bg-bubblegum/15 text-[#b01f6c]", stripe: "bg-bubblegum", emoji: "🔥" },
  Medium: { chip: "bg-lemon/30 text-[#7a5b00]", stripe: "bg-lemon", emoji: "⚡" },
  Low: { chip: "bg-mint/15 text-[#0b6b58]", stripe: "bg-mint", emoji: "🌱" },
};

export function formatDue(dueDate) {
  if (!dueDate) return "No deadline";
  const d = typeof dueDate.toDate === "function" ? dueDate.toDate() : new Date(dueDate);
  if (Number.isNaN(d.getTime())) return String(dueDate);
  return d.toLocaleString("en-MY", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

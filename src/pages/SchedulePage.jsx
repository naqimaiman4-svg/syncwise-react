import { useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import { subjectStyle } from "../utils/subjectStyle";

// Weekly study timetable (FR5): recurring study sessions for each day of the week.
const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function toMinutes(hhmm) {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function sessionHours(session) {
  const start = toMinutes(session.startTime);
  const end = toMinutes(session.endTime);
  if (start == null || end == null || end <= start) return 0;
  return (end - start) / 60;
}

// JavaScript's getDay() starts on Sunday; the timetable starts on Monday.
function todayName(date = new Date()) {
  return WEEK_DAYS[(date.getDay() + 6) % 7];
}

const DEFAULT_FORM = { day: "Monday", startTime: "20:00", endTime: "22:00", subjectId: "", label: "" };

export default function SchedulePage({ userId, schedule = [], subjects = [], onNotify }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const subjectMap = useMemo(() => {
    const map = {};
    for (const s of subjects) map[s.id] = s.subjectName || s.id;
    return map;
  }, [subjects]);

  const byDay = useMemo(() => {
    const groups = Object.fromEntries(WEEK_DAYS.map((d) => [d, []]));
    for (const s of schedule) {
      if (groups[s.day]) groups[s.day].push(s);
    }
    for (const d of WEEK_DAYS) {
      groups[d].sort((a, b) => (toMinutes(a.startTime) ?? 0) - (toMinutes(b.startTime) ?? 0));
    }
    return groups;
  }, [schedule]);

  const weeklyHours = schedule.reduce((sum, s) => sum + sessionHours(s), 0);
  const today = todayName();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddSession = async (e) => {
    e.preventDefault();
    if (!userId) return;
    setErrorMsg("");

    const start = toMinutes(form.startTime);
    const end = toMinutes(form.endTime);
    if (start == null || end == null) {
      setErrorMsg("Enter a start time and an end time.");
      return;
    }
    if (end <= start) {
      setErrorMsg("The end time must be later than the start time.");
      return;
    }
    const clash = byDay[form.day].find((s) => {
      const sStart = toMinutes(s.startTime);
      const sEnd = toMinutes(s.endTime);
      return sStart != null && sEnd != null && start < sEnd && end > sStart;
    });
    if (clash) {
      setErrorMsg(
        `This overlaps another session on ${form.day} (${clash.startTime} - ${clash.endTime}).`
      );
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "users", userId, "schedule"), {
        day: form.day,
        startTime: form.startTime,
        endTime: form.endTime,
        subjectId: form.subjectId || "General",
        label: form.label.trim(),
        createdAt: serverTimestamp(),
      });
      setForm((prev) => ({ ...DEFAULT_FORM, day: prev.day }));
      if (onNotify) onNotify(`Added a study session on ${form.day}.`);
    } catch (err) {
      setErrorMsg(err.message || "Could not save the session.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (session) => {
    if (!userId || !session.id) return;
    const { id, ...data } = session;
    await deleteDoc(doc(db, "users", userId, "schedule", id));
    if (onNotify) {
      onNotify(`Removed the ${session.day} ${session.startTime} session.`, {
        actionLabel: "Undo",
        onAction: () => setDoc(doc(db, "users", userId, "schedule", id), data),
      });
    }
  };

  return (
    <div className="space-y-8">
      <section className="sw-card p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Add a study session</h2>
            <p className="text-ink-soft">
              Plan when you study each subject. Sessions repeat every week.
            </p>
          </div>
          <span className="sw-chip bg-white border-2 border-line text-sm">
            {weeklyHours.toFixed(1)} hrs planned per week
          </span>
        </div>

        <form onSubmit={handleAddSession} className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <select
            name="day"
            value={form.day}
            onChange={handleChange}
            aria-label="Day"
            className="sw-input"
          >
            {WEEK_DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="time"
            name="startTime"
            required
            value={form.startTime}
            onChange={handleChange}
            aria-label="Start time"
            className="sw-input"
          />
          <input
            type="time"
            name="endTime"
            required
            value={form.endTime}
            onChange={handleChange}
            aria-label="End time"
            className="sw-input"
          />
          <select
            name="subjectId"
            value={form.subjectId}
            onChange={handleChange}
            aria-label="Subject"
            className="sw-input"
          >
            <option value="">General subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.subjectName || s.id}
              </option>
            ))}
          </select>
          <input
            type="text"
            name="label"
            value={form.label}
            onChange={handleChange}
            placeholder="What to do (optional)"
            aria-label="Session note"
            className="sw-input"
          />
          <button type="submit" disabled={saving} className="sw-btn-primary px-4 py-2 text-sm">
            {saving ? "Saving..." : "+ Add session"}
          </button>
        </form>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-2xl bg-bubblegum/15 px-4 py-2.5 text-sm font-semibold text-[#b01f6c]"
          >
            {errorMsg}
          </p>
        )}
      </section>

      <section aria-labelledby="timetable-title" className="space-y-4">
        <h2 id="timetable-title" className="text-2xl font-bold">
          Weekly study timetable
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WEEK_DAYS.map((day) => {
            const sessions = byDay[day];
            const dayHours = sessions.reduce((sum, s) => sum + sessionHours(s), 0);
            const isToday = day === today;
            return (
              <div
                key={day}
                className={`sw-card p-4 space-y-3 ${isToday ? "ring-4 ring-lemon" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">
                    {day}
                    {isToday && <span className="ml-2 sw-chip bg-lemon text-ink text-xs">Today</span>}
                  </h3>
                  <span className="text-sm text-ink-soft">{dayHours.toFixed(1)} hrs</span>
                </div>

                {sessions.length === 0 ? (
                  <p className="text-sm text-ink-soft">No study sessions.</p>
                ) : (
                  <ul className="space-y-2">
                    {sessions.map((s) => {
                      const subjectLabel = subjectMap[s.subjectId] || s.subjectId || "General";
                      return (
                        <li key={s.id} className="rounded-2xl bg-paper p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">
                              {s.startTime} - {s.endTime}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDelete(s)}
                              aria-label={`Delete ${day} ${s.startTime} session`}
                              className="text-xs font-bold text-[#b01f6c] underline underline-offset-4 cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                          <span className={`sw-chip text-xs ${subjectStyle(subjectLabel).chip}`}>
                            {subjectLabel}
                          </span>
                          {s.label && <p className="text-sm text-ink-soft">{s.label}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

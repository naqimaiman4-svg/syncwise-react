import { useState } from "react";
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { subjectStyle } from "../utils/subjectStyle";

export default function GoalsPage({ userId, goals = [], onNotify }) {
  const [title, setTitle] = useState("");
  const [targetHours, setTargetHours] = useState("20");
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState("Active");
  const [milestoneText, setMilestoneText] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!userId || !title.trim()) return;
    setSaving(true);
    try {
      const cleanTitle = title.trim();
      const milestones = milestoneText
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean)
        .map((label, idx) => ({
          id: `${Date.now()}-${idx}`,
          label,
          done: false,
        }));

      await addDoc(collection(db, "users", userId, "goals"), {
        title: cleanTitle,
        targetHours: Math.max(1, Number(targetHours) || 10),
        targetDate: targetDate || "",
        status: status || "Active",
        progressHours: 0,
        milestones,
        createdAt: serverTimestamp(),
      });

      setTitle("");
      setTargetHours("20");
      setTargetDate("");
      setStatus("Active");
      setMilestoneText("");
      if (onNotify) onNotify(`Created goal "${cleanTitle}".`);
    } finally {
      setSaving(false);
    }
  };

  const handleLogHours = async (goal, deltaHours = 1) => {
    if (!userId || !goal.id) return;
    const current = Number(goal.progressHours) || 0;
    const next = Math.max(0, Number((current + deltaHours).toFixed(1)));
    await updateDoc(doc(db, "users", userId, "goals", goal.id), {
      progressHours: next,
    });
    if (onNotify) onNotify(`Logged +${deltaHours}h toward "${goal.title}".`);
  };

  const handleToggleStatus = async (goal) => {
    if (!userId || !goal.id) return;
    const nextStatus = goal.status === "Completed" ? "Active" : "Completed";
    await updateDoc(doc(db, "users", userId, "goals", goal.id), {
      status: nextStatus,
    });
    if (onNotify) onNotify(`Marked "${goal.title}" as ${nextStatus}.`);
  };

  const handleToggleMilestone = async (goal, milestoneId) => {
    if (!userId || !goal.id) return;
    const updated = (goal.milestones || []).map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    await updateDoc(doc(db, "users", userId, "goals", goal.id), {
      milestones: updated,
    });
  };

  return (
    <div className="space-y-8">
      <section className="sw-card p-6">
        <h2 className="text-2xl font-bold mb-4">Set a new goal</h2>
        <form onSubmit={handleCreateGoal} className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Goal title (e.g. Finish FYP Chapter 4)"
            aria-label="Goal title"
            className="sw-input md:col-span-2"
          />
          <input
            type="number"
            min="1"
            step="0.5"
            required
            value={targetHours}
            onChange={(e) => setTargetHours(e.target.value)}
            placeholder="Target hours"
            aria-label="Target hours"
            className="sw-input"
          />
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            aria-label="Target date"
            className="sw-input"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Goal status"
            className="sw-input"
          >
            <option value="Active">Active</option>
            <option value="Completed">Completed</option>
          </select>
          <button type="submit" disabled={saving} className="sw-btn-primary px-4 py-2 text-sm">
            {saving ? "Saving..." : "+ Add goal"}
          </button>
          <input
            type="text"
            value={milestoneText}
            onChange={(e) => setMilestoneText(e.target.value)}
            placeholder="Milestones, separated by commas (e.g. Outline, Draft, Review)"
            aria-label="Milestones"
            className="sw-input md:col-span-6"
          />
        </form>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {goals.length === 0 ? (
          <div className="sw-card p-8 text-center md:col-span-2">
            <p className="text-4xl" aria-hidden="true">🎯</p>
            <p className="mt-2 font-display text-xl font-semibold">No goals yet</p>
            <p className="text-ink-soft">
              Set your first goal above to start tracking target and logged hours.
            </p>
          </div>
        ) : (
          goals.map((goal) => {
            const target = Number(goal.targetHours) || 1;
            const current = Number(goal.progressHours) || 0;
            const pct = Math.min(100, Math.round((current / target) * 100));
            const goalStatus = goal.status || "Active";
            const isCompleted = goalStatus === "Completed";
            const color = subjectStyle(goal.title);

            return (
              <article
                key={goal.id}
                className={`sw-card p-5 space-y-4 ${isCompleted ? "opacity-80" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-semibold">{goal.title}</h3>
                      <span
                        className={`sw-chip text-xs ${
                          isCompleted
                            ? "bg-mint/15 text-[#0b6b58]"
                            : "bg-sky/15 text-[#1d5fb0]"
                        }`}
                      >
                        {goalStatus}
                      </span>
                    </div>
                    <p className="text-sm text-ink-soft mt-0.5">
                      {current.toFixed(1)} of {target.toFixed(1)} hrs
                      {goal.targetDate ? ` · Target: ${goal.targetDate}` : ""}
                    </p>
                  </div>
                  <p className="font-display text-3xl font-bold shrink-0">{pct}%</p>
                </div>

                <div
                  className="h-4 w-full rounded-full bg-paper overflow-hidden"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${goal.title} progress`}
                >
                  <div className={`h-full rounded-full transition-all ${color.bar}`} style={{ width: `${pct}%` }} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLogHours(goal, 1)}
                    className="sw-btn-secondary px-4 py-1.5 text-sm"
                  >
                    Log +1 hr
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(goal)}
                    className="sw-btn-secondary px-4 py-1.5 text-sm"
                  >
                    {isCompleted ? "Set Active" : "Mark Completed"}
                  </button>
                </div>

                {Array.isArray(goal.milestones) && goal.milestones.length > 0 && (
                  <ul className="space-y-2 pt-3 border-t-2 border-line">
                    {goal.milestones.map((m) => (
                      <li key={m.id}>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(m.done)}
                            onChange={() => handleToggleMilestone(goal, m.id)}
                            className="w-5 h-5 rounded-md accent-grape cursor-pointer"
                          />
                          <span className={m.done ? "line-through text-ink-soft" : "font-medium"}>
                            {m.label}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
import { useState } from "react";
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";

export default function GoalsPage({ userId, goals = [], onNotify }) {
  const [title, setTitle] = useState("");
  const [targetHours, setTargetHours] = useState("20");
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
        progressHours: 0,
        milestones,
        createdAt: serverTimestamp(),
      });

      setTitle("");
      setTargetHours("20");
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
    <div className="space-y-6">
      <section className="sw-card p-5">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Create Study Goal
        </h2>
        <form
          onSubmit={handleCreateGoal}
          className="grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Goal title (e.g. Finish FYP Chapter 4)"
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
            className="sw-input"
          />
          <button
            type="submit"
            disabled={saving}
            className="sw-btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            {saving ? "Saving..." : "+ Add Goal"}
          </button>
          <input
            type="text"
            value={milestoneText}
            onChange={(e) => setMilestoneText(e.target.value)}
            placeholder="Optional milestones separated by commas (e.g. Outline, Draft, Review)"
            className="sw-input md:col-span-4"
          />
        </form>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {goals.length === 0 ? (
          <div className="sw-card p-6 text-sm text-slate-500 md:col-span-2 text-center">
            No study goals yet. Create your first goal above to track target and progress hours.
          </div>
        ) : (
          goals.map((goal) => {
            const target = Number(goal.targetHours) || 1;
            const current = Number(goal.progressHours) || 0;
            const pct = Math.min(100, Math.round((current / target) * 100));

            return (
              <div key={goal.id} className="sw-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{goal.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {current.toFixed(1)} / {target.toFixed(1)} hrs ({pct}%)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLogHours(goal, 1)}
                    className="sw-btn-secondary px-3 py-1.5 text-xs shrink-0"
                  >
                    +1 hr
                  </button>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {Array.isArray(goal.milestones) && goal.milestones.length > 0 && (
                  <ul className="space-y-2 pt-1 border-t border-slate-100">
                    {goal.milestones.map((m) => (
                      <li key={m.id}>
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(m.done)}
                            onChange={() => handleToggleMilestone(goal, m.id)}
                            className="rounded border-slate-300"
                          />
                          <span className={m.done ? "line-through text-slate-400" : ""}>
                            {m.label}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
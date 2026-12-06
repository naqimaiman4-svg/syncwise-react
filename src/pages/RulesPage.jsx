import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import { DEFAULT_RULE_WEIGHTS } from "../engine/ruleEngine";

// Each rule gets its own colour so the sliders are easy to tell apart.
const RULE_STYLES = {
  deadline: { emoji: "⏰", tint: "bg-tangerine/15", accent: "[--c:var(--color-tangerine)]" },
  priority: { emoji: "🔥", tint: "bg-bubblegum/15", accent: "[--c:var(--color-bubblegum)]" },
  credit: { emoji: "📚", tint: "bg-sky/15", accent: "[--c:var(--color-sky)]" },
  prefTime: { emoji: "🌙", tint: "bg-mint/15", accent: "[--c:var(--color-mint)]" },
};

const WEIGHT_FIELDS = [
  {
    key: "deadline",
    label: "Deadline urgency",
    hint: "Prioritizes overdue and soon-due tasks.",
  },
  {
    key: "priority",
    label: "Task priority",
    hint: "Boosts High over Medium and Low priority tasks.",
  },
  {
    key: "credit",
    label: "Duration & subject credit",
    hint: "Accounts for longer tasks and higher-credit subjects.",
  },
  {
    key: "prefTime",
    label: "Preferred study time",
    hint: "Favors tasks matching the current time of day.",
  },
];

export default function RulesPage({ userId, profile, onNotify }) {
  const [weights, setWeights] = useState(DEFAULT_RULE_WEIGHTS);
  const [prefStudyTime, setPrefStudyTime] = useState("Evening");
  const [dailyMaxHours, setDailyMaxHours] = useState("6");
  const [saving, setSaving] = useState(false);

  // Sync form state when the profile snapshot changes. Done during render
  // (React's recommended pattern) instead of in an effect to avoid extra renders.
  const [syncedProfile, setSyncedProfile] = useState(undefined);
  if (profile !== syncedProfile) {
    setSyncedProfile(profile);
    const savedSettings = profile?.settings;
    if (savedSettings?.weights) {
      setWeights({
        deadline: Number(savedSettings.weights.deadline ?? DEFAULT_RULE_WEIGHTS.deadline),
        priority: Number(savedSettings.weights.priority ?? DEFAULT_RULE_WEIGHTS.priority),
        credit: Number(savedSettings.weights.credit ?? DEFAULT_RULE_WEIGHTS.credit),
        prefTime: Number(savedSettings.weights.prefTime ?? DEFAULT_RULE_WEIGHTS.prefTime),
      });
    }
    if (savedSettings?.prefStudyTime) {
      setPrefStudyTime(savedSettings.prefStudyTime);
    }
    if (savedSettings?.dailyMaxHours != null) {
      setDailyMaxHours(String(savedSettings.dailyMaxHours));
    }
  }

  const totalWeight =
    Number(weights.deadline) +
    Number(weights.priority) +
    Number(weights.credit) +
    Number(weights.prefTime);

  const handleWeightChange = (key, value) => {
    setWeights((prev) => ({ ...prev, [key]: Number(value) }));
  };

  const handleResetDefaults = () => {
    setWeights(DEFAULT_RULE_WEIGHTS);
    setPrefStudyTime("Evening");
    setDailyMaxHours("6");
  };

  const handleSaveRules = async (e) => {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, "users", userId),
        {
          settings: {
            ...(profile?.settings || {}),
            prefStudyTime,
            dailyMaxHours: Math.max(1, Number(dailyMaxHours) || 6),
            weights,
          },
        },
        { merge: true }
      );
      if (onNotify) onNotify("Rule-based engine settings saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveRules} className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">What matters most?</h2>
            <p className="text-ink-soft">
              Slide each rule up or down to change how SyncWise orders your tasks.
            </p>
          </div>
          <span className="sw-chip bg-white border-2 border-line text-sm">
            Total weight: {totalWeight} pts
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {WEIGHT_FIELDS.map((field) => {
            const style = RULE_STYLES[field.key];
            return (
              <div key={field.key} className={`rounded-3xl p-5 space-y-3 ${style.tint}`}>
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor={`rule-${field.key}`}
                    className="flex items-center gap-2 font-display text-lg font-semibold"
                  >
                    <span aria-hidden="true">{style.emoji}</span>
                    {field.label}
                  </label>
                  <span className="font-display text-2xl font-bold">{weights[field.key]}</span>
                </div>
                <input
                  id={`rule-${field.key}`}
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={weights[field.key]}
                  onChange={(e) => handleWeightChange(field.key, e.target.value)}
                  className={`sw-range ${style.accent}`}
                />
                <p className="text-sm text-ink-soft">{field.hint}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="sw-card p-6 space-y-5">
        <h2 className="text-2xl font-bold">Daily study limits</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prefStudyTime" className="sw-label">Preferred study period</label>
            <select
              id="prefStudyTime"
              value={prefStudyTime}
              onChange={(e) => setPrefStudyTime(e.target.value)}
              className="sw-input"
            >
              <option value="Morning">Morning (06:00 - 11:59)</option>
              <option value="Afternoon">Afternoon (12:00 - 16:59)</option>
              <option value="Evening">Evening (17:00 - 20:59)</option>
              <option value="Night">Night (21:00 - 05:59)</option>
            </select>
          </div>

          <div>
            <label htmlFor="dailyMaxHours" className="sw-label">Max study hours per day</label>
            <input
              id="dailyMaxHours"
              type="number"
              min="1"
              max="16"
              step="0.5"
              value={dailyMaxHours}
              onChange={(e) => setDailyMaxHours(e.target.value)}
              className="sw-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-1">
          <button type="button" onClick={handleResetDefaults} className="sw-btn-secondary px-5 py-2.5 text-sm">
            Reset to defaults
          </button>
          <button type="submit" disabled={saving} className="sw-btn-primary px-5 py-2.5 text-sm">
            {saving ? "Saving..." : "Save rules"}
          </button>
        </div>
      </section>
    </form>
  );
}

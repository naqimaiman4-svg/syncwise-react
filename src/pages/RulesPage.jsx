import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import { DEFAULT_RULE_WEIGHTS } from "../engine/ruleEngine";

const WEIGHT_FIELDS = [
  {
    key: "deadline",
    label: "Deadline Urgency Weight",
    hint: "Prioritizes overdue and soon-due tasks.",
  },
  {
    key: "priority",
    label: "Task Priority Weight",
    hint: "Boosts High over Medium and Low priority tasks.",
  },
  {
    key: "credit",
    label: "Duration & Subject Credit Weight",
    hint: "Accounts for longer tasks and higher-credit subjects.",
  },
  {
    key: "prefTime",
    label: "Preferred Study Time Match Weight",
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
    <form onSubmit={handleSaveRules} className="space-y-6">
      <section className="sw-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Rule Scoring Weights
            </h2>
            <p className="text-xs text-slate-500">
              Adjust how strongly each rule factor influences recommended task order.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
            Total Weight: {totalWeight} pts
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {WEIGHT_FIELDS.map((field) => (
            <div
              key={field.key}
              className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/40"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`rule-${field.key}`}
                  className="text-sm font-semibold text-slate-900"
                >
                  {field.label}
                </label>
                <span className="text-sm font-bold text-slate-900">
                  {weights[field.key]}
                </span>
              </div>
              <input
                id={`rule-${field.key}`}
                type="range"
                min="0"
                max="100"
                step="5"
                value={weights[field.key]}
                onChange={(e) => handleWeightChange(field.key, e.target.value)}
                className="w-full accent-slate-950 cursor-pointer"
              />
              <p className="text-xs text-slate-500">{field.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sw-card p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Daily Study Constraints
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Default Preferred Study Period
            </label>
            <select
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
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Daily Max Study Hours
            </label>
            <input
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

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="sw-btn-secondary px-4 py-2 text-xs"
          >
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving}
            className="sw-btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Rule Settings"}
          </button>
        </div>
      </section>
    </form>
  );
}
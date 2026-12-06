import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase/config";

export default function SettingsPage({
  user,
  profile,
  liveSync,
  onToggleLiveSync,
  onLogout,
  onNotify,
}) {
  const [fullName, setFullName] = useState("");
  const [programme, setProgramme] = useState("CDCS240");
  const [saving, setSaving] = useState(false);

  // Sync form fields when the profile/user changes (during render, not in an effect).
  const [synced, setSynced] = useState({ profile: undefined, user: undefined });
  if (synced.profile !== profile || synced.user !== user) {
    setSynced({ profile, user });
    setFullName(profile?.fullName || user?.displayName || "");
    setProgramme(profile?.programme || "CDCS240");
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user?.uid) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, "users", user.uid),
        {
          fullName: fullName.trim() || "Student",
          programme: programme.trim() || "CDCS240",
          email: user.email,
        },
        { merge: true }
      );
      if (onNotify) onNotify("Profile updated.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveProfile} className="sw-card p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Student Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="sw-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Programme
            </label>
            <input
              type="text"
              value={programme}
              onChange={(e) => setProgramme(e.target.value)}
              className="sw-input"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Account Email
          </label>
          <input
            type="email"
            disabled
            value={user?.email || ""}
            className="sw-input bg-slate-50 text-slate-500 cursor-not-allowed"
          />
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="sw-btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </form>

      <section className="sw-card p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Sync & Session Controls
        </h2>
        <p className="text-xs text-slate-600">
          Firestore document root:{" "}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
            users/{user?.uid}
          </code>
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onToggleLiveSync}
            className="sw-btn-secondary px-4 py-2 text-xs"
          >
            {liveSync ? "Pause Live Sync" : "Resume Live Sync"}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </section>
    </div>
  );
}
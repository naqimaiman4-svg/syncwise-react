import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import {
  buildReminderMessage,
  getReminders,
  remindersEnabled,
  showNotification,
} from "../utils/reminders";

export default function SettingsPage({
  user,
  profile,
  tasks = [],
  upNextTitle,
  liveSync,
  onToggleLiveSync,
  onLogout,
  onNotify,
}) {
  const [fullName, setFullName] = useState("");
  const [programme, setProgramme] = useState("CDCS240");
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );
  const remindersOn = remindersEnabled(profile);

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

  const handleToggleReminders = async () => {
    if (!user?.uid) return;
    const next = !remindersOn;
    if (next && permission === "default") {
      setPermission(await Notification.requestPermission());
    }
    // merge: true updates only this key inside settings
    await setDoc(
      doc(db, "users", user.uid),
      { settings: { notificationsEnabled: next } },
      { merge: true }
    );
    if (onNotify) onNotify(next ? "Study reminders turned on." : "Study reminders turned off.");
  };

  // Shows a reminder right away, without the once-a-day limit, so students
  // can check that notifications work on their device.
  const handleTestNotification = async () => {
    if (typeof Notification === "undefined") {
      if (onNotify) onNotify("This browser does not support notifications.");
      return;
    }
    let current = Notification.permission;
    if (current === "default") {
      current = await Notification.requestPermission();
      setPermission(current);
    }
    if (current !== "granted") {
      if (onNotify) {
        onNotify(
          "Notifications are blocked. Allow them in your browser's site settings (the icon left of the address bar)."
        );
      }
      return;
    }
    const reminders = getReminders(tasks, new Date().getTime());
    const shown = await showNotification("SyncWise study reminder", {
      body: buildReminderMessage(reminders, upNextTitle),
      tag: "syncwise-test-reminder",
    });
    if (onNotify) {
      onNotify(
        shown
          ? "Test notification sent."
          : "This browser could not show the notification. Reminders still show on your dashboard."
      );
    }
  };

  const permissionText = {
    granted: "Browser notifications are allowed. SyncWise shows one reminder a day when you open the app.",
    denied: "Browser notifications are blocked. Reminders still show on your dashboard. To get notifications, allow them in your browser's site settings.",
    default: "Browser notifications are not allowed yet. Turn reminders on and your browser will ask.",
    unsupported: "This browser does not support notifications. Reminders still show on your dashboard.",
  }[permission];

  return (
    <div className="space-y-8">
      <form onSubmit={handleSaveProfile} className="sw-card p-6 space-y-4">
        <h2 className="text-2xl font-bold">Your profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profileName" className="sw-label">Full name</label>
            <input
              id="profileName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="sw-input"
            />
          </div>

          <div>
            <label htmlFor="profileProgramme" className="sw-label">Programme</label>
            <input
              id="profileProgramme"
              type="text"
              value={programme}
              onChange={(e) => setProgramme(e.target.value)}
              className="sw-input"
            />
          </div>
        </div>

        <div>
          <label htmlFor="profileEmail" className="sw-label">Account email</label>
          <input
            id="profileEmail"
            type="email"
            disabled
            value={user?.email || ""}
            className="sw-input bg-paper text-ink-soft cursor-not-allowed"
          />
        </div>

        <div className="flex justify-end pt-1">
          <button type="submit" disabled={saving} className="sw-btn-primary px-5 py-2.5 text-sm">
            {saving ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>

      <section className="sw-card p-6 space-y-4">
        <h2 className="text-2xl font-bold">Study reminders</h2>
        <p className="text-ink-soft">
          Get reminded about overdue tasks and tasks due within 24 hours, plus a daily note on what to study next.
        </p>
        <label className="flex items-center gap-3 cursor-pointer w-fit">
          <input
            type="checkbox"
            checked={remindersOn}
            onChange={handleToggleReminders}
            className="w-5 h-5 rounded-md accent-grape cursor-pointer"
          />
          <span className="font-semibold">Remind me about my tasks</span>
        </label>
        <p className="text-sm text-ink-soft">{permissionText}</p>
        <button
          type="button"
          onClick={handleTestNotification}
          className="sw-btn-secondary px-5 py-2.5 text-sm"
        >
          🔔 Send test notification
        </button>
      </section>

      <section className="sw-card p-6 space-y-4">
        <h2 className="text-2xl font-bold">Sync & log out</h2>
        <p className="text-ink-soft">
          Your data lives in Firestore at{" "}
          <code className="rounded-lg bg-paper px-2 py-0.5 text-grape-deep font-semibold">
            users/{user?.uid}
          </code>
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="button" onClick={onToggleLiveSync} className="sw-btn-secondary px-5 py-2.5 text-sm">
            {liveSync ? "Pause live sync" : "Resume live sync"}
          </button>

          <button type="button" onClick={onLogout} className="sw-btn-danger px-5 py-2.5 text-sm">
            Log out
          </button>
        </div>
      </section>
    </div>
  );
}

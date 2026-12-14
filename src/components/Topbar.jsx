const VIEW_TITLES = {
  dashboard: { title: "SyncWise Dashboard", sub: "Here's what to tackle next." },
  goals: { title: "Goals & Milestones Overview", sub: "Set a target, log hours, tick off milestones." },
  tasks: { title: "Tasks & Subjects Manager", sub: "Everything on your plate, in one place." },
  schedule: { title: "Study Schedule", sub: "Your weekly study timetable." },
  analytics: { title: "Study Progress & Analytics", sub: "See where your study time is going." },
  rules: { title: "Rule-Based Engine Settings", sub: "Choose what matters most when SyncWise picks your next task." },
  settings: { title: "Account & Sync Preferences", sub: "Your profile, sync and log out." },
};

export default function Topbar({ activeView, liveSync, onOpenAddTask }) {
  const { title, sub } = VIEW_TITLES[activeView] || { title: "SyncWise", sub: "" };

  return (
    <header className="px-4 md:px-8 pt-6 md:pt-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl md:text-4xl font-bold text-ink">{title}</h1>
        <p className="mt-1 text-ink-soft">{sub}</p>
      </div>

      <div className="flex items-center gap-3">
        <span
          className={`sw-chip border-2 ${
            liveSync
              ? "bg-mint/15 text-[#0b6b58] border-mint/30"
              : "bg-white text-ink-soft border-line"
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              liveSync ? "bg-mint animate-pulse" : "bg-ink-soft/50"
            }`}
          />
          {liveSync ? "Live sync on" : "Sync paused"}
        </span>

        {onOpenAddTask && (
          <button
            type="button"
            onClick={onOpenAddTask}
            className="sw-btn-primary px-5 py-2.5 text-sm"
          >
            + Add task
          </button>
        )}
      </div>
    </header>
  );
}

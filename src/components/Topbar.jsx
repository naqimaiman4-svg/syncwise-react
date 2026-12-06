const VIEW_TITLES = {
  dashboard: "SyncWise Dashboard",
  goals: "Goals & Milestones Overview",
  tasks: "Tasks & Subjects Manager",
  analytics: "Study Progress & Analytics",
  rules: "Rule-Based Engine Settings",
  settings: "Account & Sync Preferences",
};

export default function Topbar({ activeView, liveSync, onOpenAddTask }) {
  const title = VIEW_TITLES[activeView] || "SyncWise";

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
      <h1 className="text-lg font-bold text-slate-900 truncate">{title}</h1>

      <div className="flex items-center gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
            liveSync
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-600 border-slate-200"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              liveSync ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
            }`}
          />
          {liveSync ? "Live Sync" : "Sync Paused"}
        </span>

        {onOpenAddTask && (
          <button
            type="button"
            onClick={onOpenAddTask}
            className="rounded-lg bg-slate-950 text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            + Add Task
          </button>
        )}
      </div>
    </header>
  );
}
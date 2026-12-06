const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "goals", label: "Goals & Milestones" },
  { id: "tasks", label: "Tasks & Subjects" },
  { id: "analytics", label: "Analytics" },
  { id: "rules", label: "Rule-Based Engine Settings" },
  { id: "settings", label: "Settings" },
];

export default function Sidebar({ activeView, onSelectView, user, profile }) {
  const displayName = profile?.fullName || user?.displayName || "Naqim Aiman";
  const subtitle = profile?.programme || "Semester 2026";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "NA";

  return (
    <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between min-h-screen">
      <div>
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <span className="w-7 h-7 rounded bg-slate-950 text-white font-bold text-sm flex items-center justify-center">
            S
          </span>
          <span className="font-bold text-base tracking-tight text-slate-900">
            SyncWise
          </span>
        </div>

        <nav className="p-3 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? "bg-slate-950 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full border border-slate-300 bg-slate-100 text-slate-800 font-semibold text-xs flex items-center justify-center shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">
            {displayName}
          </p>
          <p className="text-xs text-slate-500 truncate">{subtitle}</p>
        </div>
      </div>
    </aside>
  );
}
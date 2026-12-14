const NAV_ITEMS = [
  // `label` is the official page name; `short` is used in the phone tab bar.
  { id: "dashboard", label: "Dashboard", short: "Home", emoji: "🏠", tile: "bg-lemon" },
  { id: "goals", label: "Goals & Milestones", short: "Goals", emoji: "🎯", tile: "bg-bubblegum" },
  { id: "tasks", label: "Tasks & Subjects", short: "Tasks", emoji: "📚", tile: "bg-sky" },
  { id: "schedule", label: "Study Schedule", short: "Plan", emoji: "🗓️", tile: "bg-lemon" },
  { id: "analytics", label: "Analytics", short: "Stats", emoji: "📊", tile: "bg-mint" },
  { id: "rules", label: "Rule-Based Engine Settings", short: "Rules", emoji: "🎛️", tile: "bg-tangerine" },
  { id: "settings", label: "Settings", short: "Settings", emoji: "⚙️", tile: "bg-white" },
];

export default function Sidebar({ activeView, onSelectView, user, profile }) {
  const displayName = profile?.fullName || user?.displayName || "Student";
  const subtitle = profile?.programme || "Semester 2026";
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "S";

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-72 shrink-0 flex-col justify-between bg-grape text-white p-5 sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-3 px-2 pt-1 pb-8">
            <span
              aria-hidden="true"
              className="w-11 h-11 rounded-2xl bg-lemon text-ink font-display font-bold text-2xl flex items-center justify-center -rotate-6 shadow-[0_4px_0_rgba(0,0,0,0.18)]"
            >
              S
            </span>
            <span className="font-display font-bold text-2xl">SyncWise</span>
          </div>

          <nav className="space-y-1.5" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left font-semibold transition cursor-pointer ${
                    isActive
                      ? "bg-white text-ink shadow-[0_4px_0_rgba(0,0,0,0.18)]"
                      : "text-white/85 hover:bg-white/12"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg ${item.tile}`}
                  >
                    {item.emoji}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white/12 p-3">
          <div className="w-10 h-10 rounded-full bg-bubblegum text-white font-display font-bold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="font-semibold truncate">{displayName}</p>
            <p className="text-sm text-white/75 truncate">{subtitle}</p>
          </div>
        </div>
      </aside>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-grape text-white grid grid-cols-7 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold cursor-pointer ${
                isActive ? "bg-white text-ink" : "text-white/85"
              }`}
            >
              <span aria-hidden="true" className="text-xl leading-none">
                {item.emoji}
              </span>
              {item.short}
            </button>
          );
        })}
      </nav>
    </>
  );
}

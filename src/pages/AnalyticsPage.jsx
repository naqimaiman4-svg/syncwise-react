import { useMemo } from "react";

export default function AnalyticsPage({ tasks = [], goals = [], subjects = [] }) {
  const subjectMap = useMemo(() => {
    const map = {};
    for (const s of subjects) {
      map[s.id] = s.subjectName || s.id;
      if (s.subjectId) map[s.subjectId] = s.subjectName || s.subjectId;
    }
    return map;
  }, [subjects]);

  const stats = useMemo(() => {
    const completedTasks = tasks.filter((t) => t.status === "Completed");
    const pendingTasks = tasks.filter((t) => (t.status || "Pending") !== "Completed");

    const plannedHours = tasks.reduce(
      (sum, t) => sum + (Number(t.estDuration) || 0),
      0
    );
    const completedTaskHours = completedTasks.reduce(
      (sum, t) => sum + (Number(t.estDuration) || 0),
      0
    );
    const loggedGoalHours = goals.reduce(
      (sum, g) => sum + (Number(g.progressHours) || 0),
      0
    );

    const hoursBySubject = {};
    for (const t of tasks) {
      const label = subjectMap[t.subjectId] || t.subjectId || "General";
      hoursBySubject[label] =
        (hoursBySubject[label] || 0) + (Number(t.estDuration) || 0);
    }

    const subjectEntries = Object.entries(hoursBySubject).sort(
      (a, b) => b[1] - a[1]
    );
    const maxSubjectHours = Math.max(
      1,
      ...subjectEntries.map(([, hrs]) => hrs)
    );

    return {
      completedCount: completedTasks.length,
      pendingCount: pendingTasks.length,
      totalTasks: tasks.length,
      plannedHours,
      completedTaskHours,
      loggedGoalHours,
      completedTasks,
      subjectEntries,
      maxSubjectHours,
    };
  }, [tasks, goals, subjectMap]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sw-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completed Tasks
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.completedCount} / {stats.totalTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.pendingCount} pending in queue
          </p>
        </div>

        <div className="sw-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completed Task Est.
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.completedTaskHours.toFixed(1)} hrs
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Out of {stats.plannedHours.toFixed(1)} hrs total estimated
          </p>
        </div>

        <div className="sw-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Goal Hours Logged
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.loggedGoalHours.toFixed(1)} hrs
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {goals.length} active {goals.length === 1 ? "goal" : "goals"}
          </p>
        </div>

        <div className="sw-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completion Rate
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.totalTasks > 0
              ? Math.round((stats.completedCount / stats.totalTasks) * 100)
              : 0}
            %
          </p>
          <p className="mt-1 text-xs text-slate-500">Based on task status</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="sw-card p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Estimated Workload by Subject
          </h2>
          {stats.subjectEntries.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Add tasks with subjects to see workload distribution.
            </p>
          ) : (
            <div className="space-y-3.5">
              {stats.subjectEntries.map(([label, hrs]) => {
                const widthPct = Math.min(
                  100,
                  Math.round((hrs / stats.maxSubjectHours) * 100)
                );
                return (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-800">{label}</span>
                      <span className="text-slate-600">{hrs.toFixed(1)} hrs</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-slate-900 rounded-full transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="sw-card p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Completed Tasks History
          </h2>
          {stats.completedTasks.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No completed tasks yet. Mark a task as Completed in Tasks & Subjects.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {stats.completedTasks.map((task) => (
                <li
                  key={task.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{task.title}</p>
                    <p className="text-xs text-slate-500">
                      {subjectMap[task.subjectId] || task.subjectId || "General"}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700 shrink-0">
                    {Number(task.estDuration || 0).toFixed(1)} hrs
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
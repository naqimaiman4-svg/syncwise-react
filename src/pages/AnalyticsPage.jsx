import { useMemo } from "react";
import { subjectStyle } from "../utils/subjectStyle";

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

  const completionPct =
    stats.totalTasks > 0 ? Math.round((stats.completedCount / stats.totalTasks) * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-mint/15 p-5">
          <p className="font-semibold text-[#0b6b58]">Tasks done</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {stats.completedCount}
            <span className="text-xl font-semibold"> / {stats.totalTasks}</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">{stats.pendingCount} still to do</p>
        </div>

        <div className="rounded-[2rem] bg-sky/15 p-5">
          <p className="font-semibold text-[#1d5fb0]">Hours finished</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {stats.completedTaskHours.toFixed(1)}
            <span className="text-xl font-semibold"> hrs</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            of {stats.plannedHours.toFixed(1)} hrs planned
          </p>
        </div>

        <div className="rounded-3xl bg-tangerine/15 p-5">
          <p className="font-semibold text-[#a8420d]">Goal hours logged</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {stats.loggedGoalHours.toFixed(1)}
            <span className="text-xl font-semibold"> hrs</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            across {goals.length} {goals.length === 1 ? "goal" : "goals"}
          </p>
        </div>

        <div className="rounded-[2rem] bg-grape text-white p-5">
          <p className="font-semibold text-white/90">Completion rate</p>
          <p className="mt-1 font-display text-4xl font-bold">{completionPct}%</p>
          <p className="mt-1 text-sm text-white/80">of all your tasks</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="sw-card p-6 space-y-4">
          <h2 className="text-2xl font-bold">Workload by subject</h2>
          {stats.subjectEntries.length === 0 ? (
            <p className="text-ink-soft py-4">Add tasks with subjects to see how your time splits.</p>
          ) : (
            <div className="space-y-4">
              {stats.subjectEntries.map(([label, hrs]) => {
                const widthPct = Math.min(100, Math.round((hrs / stats.maxSubjectHours) * 100));
                return (
                  <div key={label} className="space-y-1.5">
                    <div className="flex justify-between font-semibold">
                      <span>{label}</span>
                      <span className="text-ink-soft">{hrs.toFixed(1)} hrs</span>
                    </div>
                    <div className="h-4 w-full rounded-full bg-paper overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${subjectStyle(label).bar}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="sw-card p-6 space-y-4">
          <h2 className="text-2xl font-bold">Finished tasks</h2>
          {stats.completedTasks.length === 0 ? (
            <p className="text-ink-soft py-4">
              Nothing finished yet. Tick a task off on the Tasks page and it will show up here.
            </p>
          ) : (
            <ul className="space-y-2">
              {stats.completedTasks.map((task) => {
                const label = subjectMap[task.subjectId] || task.subjectId || "General";
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{task.title}</p>
                      <span className={`sw-chip mt-1 ${subjectStyle(label).chip}`}>{label}</span>
                    </div>
                    <span className="sw-chip bg-mint/15 text-[#0b6b58] shrink-0">
                      {Number(task.estDuration || 0).toFixed(1)} hrs
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

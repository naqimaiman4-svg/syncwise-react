import { useMemo, useState } from "react";
import { subjectStyle } from "../utils/subjectStyle";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const RANGES = [
  { value: "thisWeek", label: "This week" },
  { value: "lastWeek", label: "Last week" },
  { value: "last30", label: "Last 30 days" },
];

function dateKeyOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// The days shown in the chart for the chosen range (weeks run Mon-Sun).
function getRangeDays(range) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (range === "last30") {
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (29 - i));
      return { label: String(d.getDate()), dateKey: dateKeyOf(d) };
    });
  }

  const dow = today.getDay(); // 0 = Sun
  const monday = new Date(today);
  monday.setDate(today.getDate() + (dow === 0 ? -6 : 1 - dow) - (range === "lastWeek" ? 7 : 0));
  return DAY_LABELS.map((label, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { label, dateKey: dateKeyOf(d) };
  });
}

const isDateKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k);

function formatCompletedDate(task) {
  if (task.completedDateKey) return task.completedDateKey;
  if (task.completedAt?.toDate) {
    return task.completedAt.toDate().toISOString().slice(0, 10);
  }
  if (task.updatedAt?.toDate) {
    return task.updatedAt.toDate().toISOString().slice(0, 10);
  }
  return "Completed";
}

export default function AnalyticsPage({
  tasks = [],
  goals = [],
  progress = [],
  subjects = [],
}) {
  const [range, setRange] = useState("thisWeek");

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

    const progressByDate = {};
    for (const docItem of progress) {
      // progressDate is a Timestamp; older records used a text "date" field.
      const pd = docItem.progressDate;
      const pdDate = pd?.toDate ? pd.toDate() : null;
      const key = pdDate
        ? `${pdDate.getFullYear()}-${String(pdDate.getMonth() + 1).padStart(2, "0")}-${String(pdDate.getDate()).padStart(2, "0")}`
        : docItem.date || docItem.id;
      if (key) {
        progressByDate[key] = docItem;
      }
    }

    const weekDays = getRangeDays(range).map((day) => {
      const record = progressByDate[day.dateKey];
      return {
        ...day,
        hoursStudied: Number(record?.hoursStudied) || 0,
        taskCompleted: Number(record?.taskCompleted) || 0,
      };
    });

    const weeklyProgressHours = weekDays.reduce(
      (sum, d) => sum + d.hoursStudied,
      0
    );
    const firstKey = weekDays[0].dateKey;
    const lastKey = weekDays[weekDays.length - 1].dateKey;
    const rangeCompleted = completedTasks.filter((t) => {
      const k = formatCompletedDate(t);
      return isDateKey(k) && k >= firstKey && k <= lastKey;
    });
    const undatedCount = completedTasks.filter((t) => !isDateKey(formatCompletedDate(t))).length;
    const activeDays = weekDays.filter((d) => d.hoursStudied > 0).length;

    const maxDailyHours = Math.max(
      1,
      ...weekDays.map((d) => d.hoursStudied)
    );

    return {
      completedCount: completedTasks.length,
      pendingCount: pendingTasks.length,
      totalTasks: tasks.length,
      plannedHours,
      completedTaskHours,
      loggedGoalHours,
      weeklyProgressHours,
      completedTasks,
      subjectEntries,
      maxSubjectHours,
      weekDays,
      maxDailyHours,
      rangeCompleted,
      undatedCount,
      activeDays,
    };
  }, [tasks, goals, subjectMap, progress, range]);

  const completionPct =
    stats.totalTasks > 0
      ? Math.round((stats.completedCount / stats.totalTasks) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Performance summary</h2>
          <p className="text-ink-soft">
            Analyze your study time and task completion trends over time.
          </p>
        </div>
        <div>
          <label htmlFor="rangeFilter" className="sw-label">Filter range</label>
          <select
            id="rangeFilter"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="sw-input w-auto min-w-44"
          >
            {RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-mint/15 p-5">
          <p className="font-semibold text-[#0b6b58]">Tasks completed</p>
          <p className="mt-1 font-display text-4xl font-bold">{stats.rangeCompleted.length}</p>
          <p className="mt-1 text-sm text-ink-soft">{stats.pendingCount} still to do overall</p>
        </div>

        <div className="rounded-[2rem] bg-sky/15 p-5">
          <p className="font-semibold text-[#1d5fb0]">Hours studied</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {stats.weeklyProgressHours.toFixed(1)}
            <span className="text-xl font-semibold"> hrs</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            over {stats.activeDays} active {stats.activeDays === 1 ? "day" : "days"}
          </p>
        </div>

        <div className="rounded-3xl bg-tangerine/15 p-5">
          <p className="font-semibold text-[#a8420d]">Goal hours logged</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {stats.loggedGoalHours.toFixed(1)}
            <span className="text-xl font-semibold"> hrs</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            across {goals.length} {goals.length === 1 ? "goal" : "goals"}, all time
          </p>
        </div>

        <div className="rounded-[2rem] bg-grape text-white p-5">
          <p className="font-semibold text-white/90">Completion rate</p>
          <p className="mt-1 font-display text-4xl font-bold">{completionPct}%</p>
          <p className="mt-1 text-sm text-white/80">of all your tasks</p>
        </div>
      </div>

      <section className="sw-card p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold">Daily Study Hours</h2>
          <span className="text-sm font-semibold text-ink-soft">
            {RANGES.find((r) => r.value === range)?.label} • {stats.weeklyProgressHours.toFixed(1)} hrs logged
          </span>
        </div>

        <div
          className={`grid items-end pt-4 ${stats.weekDays.length === 7 ? "gap-2 sm:gap-4" : "gap-1"}`}
          style={{ gridTemplateColumns: `repeat(${stats.weekDays.length}, minmax(0, 1fr))` }}
        >
          {stats.weekDays.map((day, index) => {
            const isWeek = stats.weekDays.length === 7;
            const heightPct =
              day.hoursStudied > 0
                ? Math.max(8, Math.min(100, Math.round((day.hoursStudied / stats.maxDailyHours) * 100)))
                : 0;
            // In the 30-day view, label every 5th day and the last one to keep it readable.
            const showLabel = isWeek || index % 5 === 0 || index === stats.weekDays.length - 1;
            return (
              <div key={day.dateKey} className="flex flex-col items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-ink-soft h-4">
                  {isWeek ? `${day.hoursStudied.toFixed(1)}h` : ""}
                </span>
                <div className={`w-full ${isWeek ? "max-w-[44px] p-1" : "max-w-[18px]"} h-40 rounded-2xl bg-paper flex items-end overflow-hidden`}>
                  <div
                    className="w-full rounded-xl bg-grape transition-all"
                    style={{ height: `${heightPct}%` }}
                    title={`${day.dateKey}: ${day.hoursStudied.toFixed(1)} hrs (${day.taskCompleted} tasks)`}
                  />
                </div>
                <span className="text-xs sm:text-sm font-bold h-5">{showLabel ? day.label : ""}</span>
              </div>
            );
          })}
        </div>
      </section>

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
          <h2 className="text-2xl font-bold">Completed tasks history</h2>
          {stats.rangeCompleted.length === 0 ? (
            <p className="text-ink-soft py-4">
              No tasks completed in this range. Tick a task off on the Tasks page and it will show up here.
            </p>
          ) : (
            <ul className="space-y-2">
              {stats.rangeCompleted.map((task) => {
                const label = subjectMap[task.subjectId] || task.subjectId || "General";
                const completedDate = formatCompletedDate(task);
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{task.title}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className={`sw-chip ${subjectStyle(label).chip}`}>{label}</span>
                        <span className="text-xs text-ink-soft">{completedDate}</span>
                      </div>
                    </div>
                    <span className="sw-chip bg-mint/15 text-[#0b6b58] shrink-0">
                      {Number(task.estDuration || 0).toFixed(1)} hrs
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {stats.undatedCount > 0 && (
            <p className="text-sm text-ink-soft">
              {stats.undatedCount} older completed {stats.undatedCount === 1 ? "task has" : "tasks have"} no
              completion date, so {stats.undatedCount === 1 ? "it is" : "they are"} not shown here.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

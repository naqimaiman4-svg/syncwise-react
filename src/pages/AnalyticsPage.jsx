import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase"; // adjust import path if firebase exports differ
import { subjectStyle } from "../utils/subjectStyle";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getCurrentWeekDays() {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + diffToMonday
  );

  return DAY_LABELS.map((label, index) => {
    const d = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + index
    );
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return {
      label,
      dateKey: `${yyyy}-${mm}-${dd}`,
    };
  });
}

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

export default function AnalyticsPage({ tasks = [], goals = [], subjects = [] }) {
  const [progressDocs, setProgressDocs] = useState([]);
  const [uid, setUid] = useState(() => auth.currentUser?.uid || null);

  useEffect(() => {
    const unsubAuth = auth.onAuthStateChanged((user) => {
      setUid(user?.uid || null);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!uid) {
      setProgressDocs([]);
      return;
    }

    const progressRef = collection(db, "users", uid, "progress");
    const unsubProgress = onSnapshot(progressRef, (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      setProgressDocs(items);
    });

    return () => unsubProgress();
  }, [uid]);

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
    for (const docItem of progressDocs) {
      const key = docItem.date || docItem.id;
      if (key) {
        progressByDate[key] = docItem;
      }
    }

    const weekDays = getCurrentWeekDays().map((day) => {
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
    };
  }, [tasks, goals, subjects, subjectMap, progressDocs]);

  const completionPct =
    stats.totalTasks > 0
      ? Math.round((stats.completedCount / stats.totalTasks) * 100)
      : 0;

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

      <section className="sw-card p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold">Daily Study Hours</h2>
          <span className="text-sm font-semibold text-ink-soft">
            Mon–Sun • {stats.weeklyProgressHours.toFixed(1)} hrs logged this week
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end pt-4">
          {stats.weekDays.map((day) => {
            const heightPct =
              day.hoursStudied > 0
                ? Math.max(8, Math.min(100, Math.round((day.hoursStudied / stats.maxDailyHours) * 100)))
                : 0;
            return (
              <div key={day.dateKey} className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-ink-soft">
                  {day.hoursStudied.toFixed(1)}h
                </span>
                <div className="w-full max-w-[44px] h-40 rounded-2xl bg-paper flex items-end p-1 overflow-hidden">
                  <div
                    className="w-full rounded-xl bg-indigo-600 transition-all"
                    style={{ height: `${heightPct}%` }}
                    title={`${day.label} (${day.dateKey}): ${day.hoursStudied.toFixed(1)} hrs (${day.taskCompleted} tasks)`}
                  />
                </div>
                <span className="text-xs sm:text-sm font-bold">{day.label}</span>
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
          <h2 className="text-2xl font-bold">Finished tasks</h2>
          {stats.completedTasks.length === 0 ? (
            <p className="text-ink-soft py-4">
              Nothing finished yet. Tick a task off on the Tasks page and it will show up here.
            </p>
          ) : (
            <ul className="space-y-2">
              {stats.completedTasks.map((task) => {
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
        </section>
      </div>
    </div>
  );
}

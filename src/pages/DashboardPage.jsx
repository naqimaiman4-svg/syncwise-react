import { useEffect, useMemo, useRef, useState } from "react";
import { db } from "../firebase/config";
import { completeTask, reopenTask } from "../services/progressService";
import {
  planDailyRecommendations,
  saveRecommendationsToFirestore,
} from "../engine/ruleEngine";
import { PRIORITY_STYLES, formatDue, subjectStyle } from "../utils/subjectStyle";
import { getReminders, remindersEnabled } from "../utils/reminders";

export default function DashboardPage({
  userId,
  tasks = [],
  goals = [],
  profile = null,
  recommendedTasks = [],
  onRecalculate,
  onGoToTasks,
  onEditTask,
  onNotify,
}) {
  const lastSavedKeyRef = useRef("");

  // Overdue and due-soon reminders, refreshed every minute.
  const [nowMs, setNowMs] = useState(() => new Date().getTime());
  useEffect(() => {
    const id = setInterval(() => setNowMs(new Date().getTime()), 60000);
    return () => clearInterval(id);
  }, []);
  const reminders = useMemo(() => getReminders(tasks, nowMs), [tasks, nowMs]);
  const reminderItems = [
    ...reminders.overdue.map((task) => ({ task, overdue: true })),
    ...reminders.dueSoon.map((task) => ({ task, overdue: false })),
  ];

  const totalTargetHours = goals.reduce((sum, g) => sum + (Number(g.targetHours) || 0), 0);
  const progressHours = goals.reduce((sum, g) => sum + (Number(g.progressHours) || 0), 0);
  const activeTasksCount = tasks.filter((t) => (t.status || "Pending") !== "Completed").length;
  const completedCount = tasks.length - activeTasksCount;

  const progressPct =
    totalTargetHours > 0
      ? Math.min(100, Math.round((progressHours / totalTargetHours) * 100))
      : 0;
  const donePct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const dailyMaxHours = Number(profile?.settings?.dailyMaxHours) || 6;
  const dailyPlan = planDailyRecommendations(recommendedTasks, dailyMaxHours);
  const activeQueue =
    dailyPlan.recommended.length > 0 ? dailyPlan.recommended : recommendedTasks;

  const [upNext, ...queue] = activeQueue;

  useEffect(() => {
    if (!userId || dailyPlan.recommended.length === 0) return;
    const signature = JSON.stringify({
      userId,
      dailyMaxHours: dailyPlan.maxHours,
      ids: dailyPlan.recommended.map((item) => `${item.id}:${item.score}:${item.rank}`),
    });
    if (signature === lastSavedKeyRef.current) return;
    lastSavedKeyRef.current = signature;

    saveRecommendationsToFirestore(db, userId, dailyPlan.recommended, {
      dailyMaxHours: dailyPlan.maxHours,
      usedHours: dailyPlan.usedHours,
    }).catch(() => {});
  }, [userId, dailyPlan]);

  const [completing, setCompleting] = useState(false);
  // Use the stored task (not the ranked copy) so hours match what Tasks shows.
  const upNextTask = upNext ? tasks.find((t) => t.id === upNext.id) || upNext : null;

  const handleMarkDone = async () => {
    if (!userId || !upNextTask?.id || completing) return;
    setCompleting(true);
    try {
      const dateKey = await completeTask(db, userId, upNextTask);
      if (onNotify) {
        onNotify(`Nice! "${upNext.title}" is done.`, {
          actionLabel: "Undo",
          onAction: () =>
            reopenTask(db, userId, { ...upNextTask, completedDateKey: dateKey }),
        });
      }
    } finally {
      setCompleting(false);
    }
  };

  const handleRecalculateClick = async () => {
    if (onRecalculate) {
      await onRecalculate();
    }
    if (userId && dailyPlan.recommended.length > 0) {
      await saveRecommendationsToFirestore(db, userId, dailyPlan.recommended, {
        dailyMaxHours: dailyPlan.maxHours,
        usedHours: dailyPlan.usedHours,
      });
      if (onNotify) {
        onNotify(
          `Saved ${dailyPlan.recommended.length} daily recommendations (${dailyPlan.usedHours}/${dailyPlan.maxHours} hrs).`
        );
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Up next: the one thing to do right now */}
      {upNext ? (
        <section
          aria-labelledby="up-next-title"
          className="sw-pop rounded-[2rem] bg-lemon text-ink p-6 md:p-8 shadow-[0_8px_0_#e0b400]"
        >
          <p className="font-display font-semibold text-lg">Up next</p>
          <h2
            id="up-next-title"
            className="mt-1 text-3xl md:text-5xl font-bold leading-tight max-w-3xl"
          >
            {upNext.title}
          </h2>
          {upNextTask?.description && (
            <p className="mt-2 max-w-3xl text-lg">{upNextTask.description}</p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="sw-chip bg-white text-ink">
              <span className={`w-2.5 h-2.5 rounded-full ${subjectStyle(upNext.subjectName).dot}`} />
              {upNext.subjectName}
            </span>
            <span className="sw-chip bg-white text-ink">Due {formatDue(upNext.dueDate)}</span>
            <span className="sw-chip bg-white text-ink">
              {Number(upNext.estDuration || 0).toFixed(1)} hrs
            </span>
            <span className="sw-chip bg-ink text-white">{upNext.reason}</span>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleMarkDone}
              disabled={completing}
              className="sw-btn-primary px-6 py-3 text-sm"
            >
              {completing ? "Saving..." : "✓ Mark as done"}
            </button>
            {onEditTask && (
              <button
                type="button"
                onClick={() => onEditTask(upNextTask)}
                className="sw-btn-secondary px-5 py-3 text-sm"
              >
                Edit
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="sw-pop rounded-[2rem] bg-lemon text-ink p-6 md:p-8 shadow-[0_8px_0_#e0b400]">
          <h2 className="text-3xl md:text-4xl font-bold">Nothing on your list yet</h2>
          <p className="mt-2 max-w-xl">
            Add your first task on the Tasks & Subjects page and SyncWise will tell you what to study next.
          </p>
          {onGoToTasks && (
            <button
              type="button"
              onClick={onGoToTasks}
              className="sw-btn-primary mt-5 px-6 py-3 text-sm"
            >
              Go to Tasks &amp; Subjects
            </button>
          )}
        </section>
      )}

      {/* Reminders: overdue tasks and tasks due within 24 hours */}
      {remindersEnabled(profile) && reminderItems.length > 0 && (
        <section aria-labelledby="reminders-title" className="sw-card p-5 md:p-6">
          <h2 id="reminders-title" className="text-xl font-bold">
            Reminders
          </h2>
          <ul className="mt-3 space-y-2">
            {reminderItems.slice(0, 6).map(({ task, overdue }) => (
              <li key={task.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span
                  className={`sw-chip ${
                    overdue ? "bg-bubblegum/15 text-[#b01f6c]" : "bg-lemon/30 text-[#7a5b00]"
                  }`}
                >
                  {overdue ? "Overdue" : "Due within 24 hrs"}
                </span>
                <span className="font-bold">{task.title}</span>
                <span className="text-sm text-ink-soft">{formatDue(task.dueDate)}</span>
              </li>
            ))}
          </ul>
          {reminderItems.length > 6 && (
            <p className="mt-3 text-sm text-ink-soft">
              and {reminderItems.length - 6} more on your Tasks page.
            </p>
          )}
        </section>
      )}

      {/* Stats: three different tiles, not three identical cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-sky/15 p-5">
          <p className="font-semibold text-[#1d5fb0]">Study target</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {totalTargetHours.toFixed(1)}
            <span className="text-xl font-semibold"> hrs</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            across {goals.length} {goals.length === 1 ? "goal" : "goals"}
          </p>
        </div>

        <div className="col-span-2 order-first md:col-span-1 md:order-none rounded-[2rem] bg-mint/15 p-5">
          <p className="font-semibold text-[#0b6b58]">Hours logged</p>
          <p className="mt-1 font-display text-4xl font-bold">
            {progressHours.toFixed(1)}
            <span className="text-xl font-semibold"> hrs</span>
          </p>
          <div
            className="mt-3 h-3 w-full rounded-full bg-white overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Goal hours logged"
          >
            <div className="h-full rounded-full bg-mint transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="mt-1.5 text-sm text-ink-soft">{progressPct}% of your target</p>
        </div>

        <div className="rounded-3xl bg-bubblegum/15 p-5">
          <p className="font-semibold text-[#b01f6c]">Active tasks</p>
          <p className="mt-1 font-display text-4xl font-bold">{activeTasksCount}</p>
          <p className="mt-1 text-sm text-ink-soft">
            {completedCount} done ({donePct}%)
          </p>
        </div>
      </div>

      {/* The rest of the ranked queue */}
      <section aria-labelledby="queue-title">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 id="queue-title" className="text-2xl font-bold">
              Rule-based recommended tasks
            </h2>
            {activeQueue.length > 0 && (
              <p className="text-sm text-ink-soft">
                Daily plan: {dailyPlan.usedHours.toFixed(1)} / {dailyPlan.maxHours.toFixed(1)} hrs cap
                {dailyPlan.deferred.length > 0
                  ? ` · ${dailyPlan.deferred.length} deferred for later`
                  : ""}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleRecalculateClick}
            className="sw-btn-secondary px-4 py-2 text-sm"
          >
            ↻ Re-rank
          </button>
        </div>

        {queue.length === 0 ? (
          <div className="sw-card p-6 text-ink-soft">
            {upNext
              ? "That's everything for now. Add more tasks to build your queue."
              : "Your ranked queue will show up here once you add tasks."}
          </div>
        ) : (
          <ol className="space-y-3">
            {queue.map((task, index) => {
              const prio = PRIORITY_STYLES[task.priority || "Medium"] || PRIORITY_STYLES.Medium;
              const subj = subjectStyle(task.subjectName);
              return (
                <li
                  key={task.id}
                  className="sw-card flex flex-wrap items-center gap-x-4 gap-y-2 p-4 pl-5 relative overflow-hidden"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 bottom-0 w-2 ${prio.stripe}`}
                  />
                  <span className="w-9 h-9 shrink-0 rounded-full bg-paper font-display font-bold flex items-center justify-center text-ink">
                    {index + 2}
                  </span>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-bold truncate">{task.title}</p>
                    <p className="text-sm text-ink-soft">
                      Due {formatDue(task.dueDate)} · {Number(task.estDuration || 0).toFixed(1)} hrs
                    </p>
                  </div>
                  <span className={`sw-chip ${subj.chip}`}>{task.subjectName}</span>
                  <span className="sw-chip bg-grape/12 text-grape-deep">{task.reason}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
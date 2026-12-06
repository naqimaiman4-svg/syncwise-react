function formatDeadline(dueDate) {
  if (!dueDate) return "No deadline";
  const dateObj = typeof dueDate.toDate === "function" ? dueDate.toDate() : new Date(dueDate);
  if (Number.isNaN(dateObj.getTime())) return String(dueDate);
  return dateObj.toLocaleString("en-MY", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DashboardPage({
  tasks = [],
  goals = [],
  recommendedTasks = [],
  onRecalculate,
  onOpenAddTask,
}) {
  const totalTargetHours = goals.reduce(
    (sum, g) => sum + (Number(g.targetHours) || 0),
    0
  );
  const progressHours = goals.reduce(
    (sum, g) => sum + (Number(g.progressHours) || 0),
    0
  );
  const activeTasksCount = tasks.filter(
    (t) => (t.status || "Pending") !== "Completed"
  ).length;

  const progressPct =
    totalTargetHours > 0
      ? Math.min(100, Math.round((progressHours / totalTargetHours) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Study Target
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {totalTargetHours.toFixed(1)} hrs
          </p>
          <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-slate-900 w-full" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Progress Hours
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {progressHours.toFixed(1)} hrs
          </p>
          <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Tasks
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {activeTasksCount} {activeTasksCount === 1 ? "Task" : "Tasks"}
          </p>
          <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(100, activeTasksCount * 20)}%` }}
            />
          </div>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Rule-Based Recommended Tasks
          </h2>
          <div className="flex items-center gap-2">
            {onRecalculate && (
              <button
                type="button"
                onClick={onRecalculate}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ↻ Re-rank Now
              </button>
            )}
            {onOpenAddTask && (
              <button
                type="button"
                onClick={onOpenAddTask}
                className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                + Add Task
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-4">Task Name</th>
                <th className="py-2.5 px-4">Course</th>
                <th className="py-2.5 px-4">Deadline</th>
                <th className="py-2.5 px-4">Est. Time</th>
                <th className="py-2.5 pl-4">Engine Reason Badge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recommendedTasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No pending tasks to recommend right now. Add a task to see rule-based rankings.
                  </td>
                </tr>
              ) : (
                recommendedTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {task.title}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {task.subjectName}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {formatDeadline(task.dueDate)}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {Number(task.estDuration || 0).toFixed(1)} hrs
                    </td>
                    <td className="py-3 pl-4">
                      <span className="inline-block rounded-full bg-slate-900 text-white px-2.5 py-0.5 text-xs font-medium">
                        {task.reason}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
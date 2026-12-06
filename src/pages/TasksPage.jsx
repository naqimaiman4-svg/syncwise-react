import { useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";

const PRIORITY_BADGE = {
  High: "bg-rose-50 text-rose-700 border-rose-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Low: "bg-slate-100 text-slate-700 border-slate-200",
};

function formatDue(dueDate) {
  if (!dueDate) return "No deadline";
  const d = typeof dueDate.toDate === "function" ? dueDate.toDate() : new Date(dueDate);
  if (Number.isNaN(d.getTime())) return String(dueDate);
  return d.toLocaleString("en-MY", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function TasksPage({
  userId,
  tasks = [],
  subjects = [],
  onOpenAddTask,
  onNotify,
}) {
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [subjectName, setSubjectName] = useState("");
  const [creditHours, setCreditHours] = useState("3");
  const [addingSubject, setAddingSubject] = useState(false);

  const subjectMap = useMemo(() => {
    const map = {};
    for (const s of subjects) {
      map[s.id] = s.subjectName || s.id;
      if (s.subjectId) map[s.subjectId] = s.subjectName || s.subjectId;
    }
    return map;
  }, [subjects]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const status = task.status || "Pending";
      const matchesStatus = statusFilter === "ALL" || status === statusFilter;
      const matchesSubject =
        subjectFilter === "ALL" || task.subjectId === subjectFilter;
      return matchesStatus && matchesSubject;
    });
  }, [tasks, subjectFilter, statusFilter]);

  const handleToggleStatus = async (task) => {
    if (!userId || !task.id) return;
    const nextStatus = task.status === "Completed" ? "Pending" : "Completed";
    await updateDoc(doc(db, "users", userId, "tasks", task.id), {
      status: nextStatus,
    });
    if (onNotify) onNotify(`Marked "${task.title}" as ${nextStatus}.`);
  };

  const handleDeleteTask = async (task) => {
    if (!userId || !task.id) return;
    await deleteDoc(doc(db, "users", userId, "tasks", task.id));
    if (onNotify) onNotify(`Removed "${task.title}".`);
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    if (!userId || !subjectName.trim()) return;
    setAddingSubject(true);
    try {
      const cleanName = subjectName.trim();
      await addDoc(collection(db, "users", userId, "subjects"), {
        subjectName: cleanName,
        creditHours: Number(creditHours) || 3,
        createdAt: serverTimestamp(),
      });
      setSubjectName("");
      setCreditHours("3");
      if (onNotify) onNotify(`Added subject "${cleanName}".`);
    } finally {
      setAddingSubject(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="sw-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="sw-input w-auto min-w-44"
          >
            <option value="ALL">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.subjectName || s.id}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sw-input w-auto min-w-36"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenAddTask}
          className="sw-btn-primary px-4 py-2 text-xs"
        >
          + Add Task
        </button>
      </div>

      <div className="sw-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Preferred Time</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No tasks match your current filters.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const isDone = task.status === "Completed";
                  const prio = task.priority || "Medium";
                  return (
                    <tr
                      key={task.id}
                      className={`hover:bg-slate-50/80 transition ${
                        isDone ? "opacity-70" : ""
                      }`}
                    >
                      <td
                        className={`py-3 px-4 font-semibold text-slate-900 ${
                          isDone ? "line-through text-slate-500" : ""
                        }`}
                      >
                        {task.title}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {subjectMap[task.subjectId] || task.subjectId || "General"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            PRIORITY_BADGE[prio] || PRIORITY_BADGE.Medium
                          }`}
                        >
                          {prio}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {formatDue(task.dueDate)}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {Number(task.estDuration || 0).toFixed(1)}h
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {task.prefTime || "Anytime"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isDone
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                          }`}
                        >
                          {task.status || "Pending"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(task)}
                          className="sw-btn-secondary px-2.5 py-1 text-xs"
                        >
                          {isDone ? "Reopen" : "Complete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <section className="sw-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Subjects</h2>
            <p className="text-xs text-slate-500">
              Subjects and credit hours feed into task filtering and rule-based workload scoring.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <span
                key={s.id}
                className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700"
              >
                {s.subjectName || s.id} · {Number(s.creditHours) || 3} cr
              </span>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleAddSubject}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1"
        >
          <input
            type="text"
            required
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="Subject code or name (e.g. CSP650 FYP)"
            className="sw-input sm:col-span-2"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              max="8"
              value={creditHours}
              onChange={(e) => setCreditHours(e.target.value)}
              aria-label="Credit hours"
              className="sw-input w-24"
            />
            <button
              type="submit"
              disabled={addingSubject}
              className="sw-btn-primary px-4 py-2 text-xs flex-1 disabled:opacity-50"
            >
              {addingSubject ? "Adding..." : "Add Subject"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
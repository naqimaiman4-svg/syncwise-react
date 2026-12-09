import { useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  increment,
  serverTimestamp,
  Timestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { PRIORITY_STYLES, formatDue, subjectStyle } from "../utils/subjectStyle";
import TaskMaterials from "../components/TaskMaterials";
import { deleteMaterialFiles } from "../firebase/storage";

function getTodayDateKey() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function TasksPage({
  userId,
  tasks = [],
  subjects = [],
  onNotify,
}) {
  const [openMaterialsId, setOpenMaterialsId] = useState(null);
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
    const isCurrentlyCompleted = task.status === "Completed";
    const nextStatus = isCurrentlyCompleted ? "Pending" : "Completed";
    const dateKey = getTodayDateKey();
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const hours = Number(task.estDuration) || 0;

    if (nextStatus === "Completed") {
      await updateDoc(doc(db, "users", userId, "tasks", task.id), {
        status: "Completed",
        completedAt: serverTimestamp(),
        completedDateKey: dateKey,
      });

      await setDoc(
        doc(db, "users", userId, "progress", dateKey),
        {
          progressDate: Timestamp.fromDate(dayStart),
          hoursStudied: increment(hours),
          taskCompleted: increment(1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await updateDoc(doc(db, "users", userId, "tasks", task.id), {
        status: "Pending",
        completedAt: deleteField(),
        completedDateKey: deleteField(),
      });

      // Take the hours back out of the day the task was completed on.
      if (task.completedDateKey) {
        await setDoc(
          doc(db, "users", userId, "progress", task.completedDateKey),
          {
            hoursStudied: increment(-hours),
            taskCompleted: increment(-1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }

    if (onNotify) onNotify(`Marked "${task.title}" as ${nextStatus}.`);
  };

  const handleDeleteTask = async (task) => {
    if (!userId || !task.id) return;
    // Remove the task's study material files too, so nothing is left behind in Storage.
    if (Array.isArray(task.materials) && task.materials.length > 0) {
      await deleteMaterialFiles(task.materials);
    }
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

  const STATUS_TABS = [
    { value: "ALL", label: "All" },
    { value: "Pending", label: "To do" },
    { value: "Completed", label: "Done" },
  ];

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex rounded-full bg-white border-2 border-line p-1"
          >
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={statusFilter === tab.value}
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold cursor-pointer transition ${
                  statusFilter === tab.value
                    ? "bg-grape text-white"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="sw-input w-auto min-w-44"
          >
            <option value="ALL">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.subjectName || s.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="sw-card p-8 text-center">
          <p className="text-4xl" aria-hidden="true">🎉</p>
          <p className="mt-2 font-display text-xl font-semibold">Nothing here</p>
          <p className="text-ink-soft">No tasks match these filters. Try another one, or add a task.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredTasks.map((task) => {
            const isDone = task.status === "Completed";
            const prio = task.priority || "Medium";
            const prioStyle = PRIORITY_STYLES[prio] || PRIORITY_STYLES.Medium;
            const subjectLabel = subjectMap[task.subjectId] || task.subjectId || "General";
            const subj = subjectStyle(subjectLabel);
            return (
              <li
                key={task.id}
                className={`sw-card relative overflow-hidden flex flex-wrap items-center gap-x-4 gap-y-3 p-4 pl-6 ${
                  isDone ? "opacity-70" : ""
                }`}
              >
                <span aria-hidden="true" className={`absolute left-0 top-0 bottom-0 w-2 ${prioStyle.stripe}`} />

                <button
                  type="button"
                  onClick={() => handleToggleStatus(task)}
                  aria-label={isDone ? `Reopen ${task.title}` : `Mark ${task.title} as done`}
                  className={`w-9 h-9 shrink-0 rounded-full border-2 flex items-center justify-center font-bold cursor-pointer transition ${
                    isDone
                      ? "bg-mint border-mint text-white"
                      : "border-line text-transparent hover:border-mint hover:text-mint"
                  }`}
                >
                  ✓
                </button>

                <div className="min-w-0 flex-1 basis-56">
                  <p className={`font-bold ${isDone ? "line-through text-ink-soft" : ""}`}>
                    {task.title}
                  </p>
                  <p className="text-sm text-ink-soft">
                    Due {formatDue(task.dueDate)} · {Number(task.estDuration || 0).toFixed(1)}h ·{" "}
                    {task.prefTime || "Anytime"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className={`sw-chip ${subj.chip}`}>{subjectLabel}</span>
                  <span className={`sw-chip ${prioStyle.chip}`}>
                    <span aria-hidden="true">{prioStyle.emoji}</span> {prio}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMaterialsId((current) => (current === task.id ? null : task.id))
                    }
                    aria-expanded={openMaterialsId === task.id}
                    aria-label={`Study materials for ${task.title}`}
                    className="sw-btn-secondary px-3 py-1 text-xs"
                  >
                    📎 Materials
                    {Array.isArray(task.materials) && task.materials.length > 0
                      ? ` (${task.materials.length})`
                      : ""}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task)}
                    aria-label={`Delete ${task.title}`}
                    className="sw-btn-danger px-3 py-1 text-xs"
                  >
                    Delete
                  </button>
                </div>

                {openMaterialsId === task.id && (
                  <TaskMaterials userId={userId} task={task} onNotify={onNotify} />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Subjects */}
      <section className="sw-card p-6 space-y-5">
        <div>
          <h2 className="text-2xl font-bold">Subjects</h2>
          <p className="text-ink-soft">
            Credit hours help SyncWise judge how heavy a task is when it ranks your list.
          </p>
        </div>

        {subjects.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {subjects.map((s) => {
              const label = s.subjectName || s.id;
              return (
                <li key={s.id} className={`sw-chip text-sm ${subjectStyle(label).chip}`}>
                  {label} · {Number(s.creditHours) || 3} cr
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={handleAddSubject} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="Subject code or name"
            aria-label="Subject name"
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
              className="sw-btn-primary px-4 py-2 text-sm flex-1"
            >
              {addingSubject ? "Adding..." : "Add subject"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
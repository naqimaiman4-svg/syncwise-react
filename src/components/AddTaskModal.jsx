import { useState } from "react";
import { addDoc, collection, doc, serverTimestamp, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import { adjustCompletedHours } from "../services/progressService";

const DEFAULT_FORM = {
  title: "",
  description: "",
  subjectId: "",
  priority: "Medium",
  dueDate: "",
  estDuration: "2.0",
  prefTime: "Evening",
};

// Converts a Firestore Timestamp (or date) into the value a datetime-local
// input expects, in the user's local time.
function toInputValue(value) {
  if (!value) return "";
  const d = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// The form is only mounted while the modal is open, so its state starts fresh
// each time (no reset effect needed).
export default function AddTaskModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <AddTaskForm {...props} />;
}

function AddTaskForm({ onClose, userId, subjects = [], onSaved, task = null, defaultPrefTime = "Evening" }) {
  const isEdit = Boolean(task);
  const [form, setForm] = useState(() =>
    task
      ? {
          title: task.title || "",
          description: task.description || "",
          subjectId: task.subjectId || subjects[0]?.id || "",
          priority: task.priority || "Medium",
          dueDate: toInputValue(task.dueDate),
          estDuration: String(task.estDuration ?? "2.0"),
          prefTime: task.prefTime || defaultPrefTime,
        }
      : { ...DEFAULT_FORM, subjectId: subjects[0]?.id || "", prefTime: defaultPrefTime }
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId) return;

    setSaving(true);
    setErrorMsg("");

    try {
      const dueDateObj = form.dueDate ? new Date(form.dueDate) : new Date();
      const dueTimestamp = Timestamp.fromDate(
        Number.isNaN(dueDateObj.getTime()) ? new Date() : dueDateObj
      );

      const fields = {
        title: form.title.trim(),
        description: form.description.trim(),
        subjectId: form.subjectId || "General",
        priority: form.priority,
        dueDate: dueTimestamp,
        estDuration: parseFloat(form.estDuration) || 1.0,
        prefTime: form.prefTime,
      };

      if (isEdit) {
        // Status, createdAt and completion info are left untouched.
        await updateDoc(doc(db, "users", userId, "tasks", task.id), fields);
        if (task.status === "Completed") {
          await adjustCompletedHours(db, userId, task, fields.estDuration);
        }
        if (onSaved) onSaved(`Updated "${fields.title}".`);
      } else {
        await addDoc(collection(db, "users", userId, "tasks"), {
          ...fields,
          status: "Pending",
          createdAt: serverTimestamp(),
        });
        if (onSaved) onSaved("Task saved to Firestore.");
      }
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Failed to save task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-task-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-[2rem] p-6 shadow-[0_10px_0_rgba(42,27,84,0.25)]">
        <div className="flex items-center justify-between mb-5">
          <h2 id="add-task-title" className="text-2xl font-bold">
            {isEdit ? "Edit task" : "Add a task"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-paper text-ink-soft hover:text-ink font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="title" className="sw-label">What do you need to do?</label>
            <input
              id="title"
              type="text"
              name="title"
              required
              autoFocus
              value={form.title}
              onChange={handleChange}
              className="sw-input"
            />
          </div>

          <div>
            <label htmlFor="description" className="sw-label">Description (optional)</label>
            <textarea
              id="description"
              name="description"
              rows={2}
              value={form.description}
              onChange={handleChange}
              placeholder="e.g. Chapters 3-4, focus on past-year questions"
              className="sw-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="subjectId" className="sw-label">Subject</label>
              {subjects.length > 0 ? (
                <select
                  id="subjectId"
                  name="subjectId"
                  value={form.subjectId}
                  onChange={handleChange}
                  className="sw-input"
                >
                  {subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.subjectName || subj.id}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="subjectId"
                  type="text"
                  name="subjectId"
                  value={form.subjectId}
                  onChange={handleChange}
                  placeholder="e.g. CSP650"
                  className="sw-input"
                />
              )}
            </div>

            <div>
              <label htmlFor="priority" className="sw-label">Priority</label>
              <select
                id="priority"
                name="priority"
                value={form.priority}
                onChange={handleChange}
                className="sw-input"
              >
                <option value="Low">🌱 Low</option>
                <option value="Medium">⚡ Medium</option>
                <option value="High">🔥 High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dueDate" className="sw-label">Due</label>
              <input
                id="dueDate"
                type="datetime-local"
                name="dueDate"
                required
                value={form.dueDate}
                onChange={handleChange}
                className="sw-input"
              />
            </div>

            <div>
              <label htmlFor="estDuration" className="sw-label">How many hours?</label>
              <input
                id="estDuration"
                type="number"
                name="estDuration"
                step="0.5"
                min="0.5"
                required
                value={form.estDuration}
                onChange={handleChange}
                className="sw-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prefTime" className="sw-label">Best time to study this</label>
            <select
              id="prefTime"
              name="prefTime"
              value={form.prefTime}
              onChange={handleChange}
              className="sw-input"
            >
              <option value="Morning">Morning (06:00 - 11:59)</option>
              <option value="Afternoon">Afternoon (12:00 - 16:59)</option>
              <option value="Evening">Evening (17:00 - 20:59)</option>
              <option value="Night">Night (21:00 - 05:59)</option>
            </select>
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-2xl bg-bubblegum/15 px-4 py-2.5 text-sm font-semibold text-[#b01f6c]">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="sw-btn-secondary px-5 py-2.5 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sw-btn-primary px-5 py-2.5 text-sm">
              {saving ? "Saving..." : isEdit ? "Save changes" : "Save task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
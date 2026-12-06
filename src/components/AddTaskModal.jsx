import { useState } from "react";
import { addDoc, collection, serverTimestamp, Timestamp } from "firebase/firestore";
import { db } from "../firebase/config";

const DEFAULT_FORM = {
  title: "",
  subjectId: "",
  priority: "Medium",
  dueDate: "",
  estDuration: "2.0",
  prefTime: "Evening (18:00 - 21:00)",
};

// The form is only mounted while the modal is open, so its state starts fresh
// each time (no reset effect needed).
export default function AddTaskModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <AddTaskForm {...props} />;
}

function AddTaskForm({ onClose, userId, subjects = [], onSaved }) {
  const [form, setForm] = useState(() => ({
    ...DEFAULT_FORM,
    subjectId: subjects[0]?.id || "",
  }));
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

      await addDoc(collection(db, "users", userId, "tasks"), {
        title: form.title.trim(),
        subjectId: form.subjectId || "General",
        priority: form.priority,
        dueDate: dueTimestamp,
        estDuration: parseFloat(form.estDuration) || 1.0,
        status: "Pending",
        prefTime: form.prefTime,
        createdAt: serverTimestamp(),
      });

      if (onSaved) onSaved("Task saved to Firestore.");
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
            Add a task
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
              placeholder="e.g. Chapter 4 wireframe"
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
              <option value="Morning (08:00 - 12:00)">Morning (08:00 - 12:00)</option>
              <option value="Afternoon (12:00 - 17:00)">Afternoon (12:00 - 17:00)</option>
              <option value="Evening (18:00 - 21:00)">Evening (18:00 - 21:00)</option>
              <option value="Night (21:00 - 23:59)">Night (21:00 - 23:59)</option>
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
              {saving ? "Saving..." : "Save task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Add New Task</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block font-medium mb-1">Task Title</label>
            <input
              type="text"
              name="title"
              required
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Chapter 4 Wireframe"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Subject</label>
              {subjects.length > 0 ? (
                <select
                  name="subjectId"
                  value={form.subjectId}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:outline-none focus:border-slate-900"
                >
                  {subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.subjectName || subj.id}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  name="subjectId"
                  value={form.subjectId}
                  onChange={handleChange}
                  placeholder="e.g. CSP650"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:border-slate-900"
                />
              )}
            </div>

            <div>
              <label className="block font-medium mb-1">Priority</label>
              <select
                name="priority"
                value={form.priority}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:outline-none focus:border-slate-900"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Due Date</label>
              <input
                type="datetime-local"
                name="dueDate"
                required
                value={form.dueDate}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Estimated Duration (hours)
              </label>
              <input
                type="number"
                name="estDuration"
                step="0.5"
                min="0.5"
                required
                value={form.estDuration}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">
              Preferred Study Time (prefTime)
            </label>
            <select
              name="prefTime"
              value={form.prefTime}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:outline-none focus:border-slate-900"
            >
              <option value="Morning (08:00 - 12:00)">Morning (08:00 - 12:00)</option>
              <option value="Afternoon (12:00 - 17:00)">Afternoon (12:00 - 17:00)</option>
              <option value="Evening (18:00 - 21:00)">Evening (18:00 - 21:00)</option>
              <option value="Night (21:00 - 23:59)">Night (21:00 - 23:59)</option>
            </select>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-600 font-medium">{errorMsg}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-950 text-white px-4 py-2 text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
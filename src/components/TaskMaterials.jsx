import { useState } from "react";
import { arrayRemove, arrayUnion, doc, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import {
  MAX_MATERIALS_PER_TASK,
  defaultMaterialName,
  materialIcon,
  newMaterialId,
  normalizeUrl,
  validateMaterial,
} from "../utils/materials";

// Study materials attached to one task, saved as links on the task (`materials`).
// Students keep the files in Google Drive / OneDrive and paste the share link here.
export default function TaskMaterials({ userId, task, onNotify }) {
  const materials = Array.isArray(task.materials) ? task.materials : [];
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const taskRef = doc(db, "users", userId, "tasks", task.id);

  const handleAdd = async (e) => {
    e.preventDefault();
    const url = normalizeUrl(link);
    const problem = validateMaterial(url, materials.length);
    if (problem) {
      setError(problem);
      return;
    }

    setError("");
    setSaving(true);
    const title = name.trim() || defaultMaterialName(url);
    try {
      await updateDoc(taskRef, {
        materials: arrayUnion({
          id: newMaterialId(),
          name: title,
          url,
          addedAt: Timestamp.now(),
        }),
      });
      setName("");
      setLink("");
      if (onNotify) onNotify(`Added "${title}".`);
    } catch {
      setError("Could not save the link. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (material) => {
    setError("");
    try {
      await updateDoc(taskRef, { materials: arrayRemove(material) });
      if (onNotify) onNotify(`Removed "${material.name}".`);
    } catch {
      setError("Could not remove the link. Check your connection and try again.");
    }
  };

  const full = materials.length >= MAX_MATERIALS_PER_TASK;

  return (
    <div className="basis-full w-full border-t-2 border-line pt-3 space-y-3">
      {materials.length === 0 ? (
        <p className="text-sm text-ink-soft">
          No study materials yet. Paste a link to your notes, slides or videos (Google Drive,
          OneDrive, YouTube or any website).
        </p>
      ) : (
        <ul className="space-y-2">
          {materials.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-paper px-3 py-2"
            >
              <span aria-hidden="true">{materialIcon(m.url)}</span>
              <span className="font-semibold min-w-0 flex-1 basis-40 truncate" title={m.url || m.name}>
                {m.name}
              </span>
              {m.url ? (
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sw-btn-secondary px-3 py-1 text-xs"
                >
                  Open
                </a>
              ) : (
                // Older entries were uploaded files, which are no longer kept.
                <span className="text-xs text-ink-soft">File no longer available</span>
              )}
              <button
                type="button"
                onClick={() => handleRemove(m)}
                aria-label={`Remove ${m.name}`}
                className="sw-btn-danger px-3 py-1 text-xs"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {!full && (
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name (optional)"
            aria-label="Material name"
            maxLength={80}
            className="sw-input flex-1 basis-36 py-2 text-sm"
          />
          <input
            type="text"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Paste a link, e.g. drive.google.com/..."
            aria-label="Material link"
            className="sw-input flex-[2] basis-56 py-2 text-sm"
          />
          <button type="submit" disabled={saving} className="sw-btn-secondary px-4 py-2 text-sm">
            {saving ? "Adding..." : "+ Add link"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-bubblegum/15 px-4 py-2.5 text-sm font-semibold text-[#b01f6c]">
          {error}
        </p>
      )}
    </div>
  );
}

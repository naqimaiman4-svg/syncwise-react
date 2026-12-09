import { useRef, useState } from "react";
import { arrayRemove, arrayUnion, doc, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import {
  deleteMaterialFile,
  getMaterialUrl,
  startMaterialUpload,
} from "../firebase/storage";
import {
  MATERIAL_ACCEPT,
  MAX_MATERIAL_BYTES,
  formatSize,
  materialIcon,
  storageErrorMessage,
  validateMaterial,
} from "../utils/materials";

// Study materials (notes, PDFs, images) attached to one task.
// Files live in Firebase Storage; the list is saved on the task as `materials`.
export default function TaskMaterials({ userId, task, onNotify }) {
  const materials = Array.isArray(task.materials) ? task.materials : [];
  const [progress, setProgress] = useState(null); // 0-100 while uploading
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const taskRef = doc(db, "users", userId, "tasks", task.id);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again later
    if (!file) return;

    const problem = validateMaterial(file, materials.length);
    if (problem) {
      setError(problem);
      return;
    }

    setError("");
    setProgress(0);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const { storagePath, uploadTask } = startMaterialUpload(userId, task.id, id, file);

    uploadTask.on(
      "state_changed",
      (snap) => setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      (err) => {
        setProgress(null);
        setError(storageErrorMessage(err));
      },
      async () => {
        try {
          await updateDoc(taskRef, {
            materials: arrayUnion({
              id,
              name: file.name,
              type: file.type || "",
              size: file.size,
              storagePath,
              uploadedAt: Timestamp.now(),
            }),
          });
          if (onNotify) onNotify(`Added "${file.name}".`);
        } catch {
          // Could not save the list: remove the file so it is not left orphaned.
          await deleteMaterialFile(storagePath).catch(() => {});
          setError("The file uploaded but could not be saved to the task. Please try again.");
        } finally {
          setProgress(null);
        }
      }
    );
  };

  const handleOpen = async (material) => {
    setError("");
    try {
      const url = await getMaterialUrl(material.storagePath);
      // A temporary link opens the file in a new tab without leaving SyncWise.
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
    } catch (err) {
      setError(storageErrorMessage(err));
    }
  };

  const handleRemove = async (material) => {
    setError("");
    try {
      await deleteMaterialFile(material.storagePath).catch((err) => {
        // A file that is already gone should not block removing it from the list.
        if (err?.code !== "storage/object-not-found") throw err;
      });
      await updateDoc(taskRef, { materials: arrayRemove(material) });
      if (onNotify) onNotify(`Removed "${material.name}".`);
    } catch (err) {
      setError(storageErrorMessage(err));
    }
  };

  const uploading = progress !== null;

  return (
    <div className="basis-full w-full border-t-2 border-line pt-3 space-y-3">
      {materials.length === 0 ? (
        <p className="text-sm text-ink-soft">
          No study materials yet. Attach notes, PDFs or images for this task.
        </p>
      ) : (
        <ul className="space-y-2">
          {materials.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-paper px-3 py-2"
            >
              <span aria-hidden="true">{materialIcon(m.name)}</span>
              <span className="font-semibold min-w-0 flex-1 basis-40 truncate" title={m.name}>
                {m.name}
              </span>
              <span className="text-xs text-ink-soft">{formatSize(m.size)}</span>
              <button
                type="button"
                onClick={() => handleOpen(m)}
                className="sw-btn-secondary px-3 py-1 text-xs"
              >
                Open
              </button>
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

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept={MATERIAL_ACCEPT}
          onChange={handleFile}
          className="hidden"
          aria-label="Choose a file to attach"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="sw-btn-secondary px-4 py-2 text-sm"
        >
          + Add file
        </button>
        <span className="text-xs text-ink-soft">
          PDF, images, notes, Word or PowerPoint, up to {formatSize(MAX_MATERIAL_BYTES)}
        </span>
      </div>

      {uploading && (
        <div
          className="h-3 w-full rounded-full bg-paper overflow-hidden"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Upload progress"
        >
          <div className="h-full rounded-full bg-grape transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-bubblegum/15 px-4 py-2.5 text-sm font-semibold text-[#b01f6c]">
          {error}
        </p>
      )}
    </div>
  );
}

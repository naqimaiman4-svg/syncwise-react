import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
} from "firebase/storage";
import app from "./config";
import { safeFileName } from "../utils/materials";

// Storage is only loaded where study materials are used (the Tasks page).
const storage = getStorage(app);

// Starts an upload to users/{uid}/materials/{taskId}/{id}-{name} and returns the upload task.
export function startMaterialUpload(userId, taskId, id, file) {
  const storagePath = `users/${userId}/materials/${taskId}/${id}-${safeFileName(file.name)}`;
  const uploadTask = uploadBytesResumable(ref(storage, storagePath), file, {
    contentType: file.type || undefined,
  });
  return { storagePath, uploadTask };
}

export function getMaterialUrl(storagePath) {
  return getDownloadURL(ref(storage, storagePath));
}

export function deleteMaterialFile(storagePath) {
  return deleteObject(ref(storage, storagePath));
}

// Best effort: used when a task is deleted. A file that is already gone is not an error.
export async function deleteMaterialFiles(materials = []) {
  await Promise.allSettled(materials.map((m) => deleteMaterialFile(m.storagePath)));
}

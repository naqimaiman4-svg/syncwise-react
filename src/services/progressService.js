import { doc, setDoc, updateDoc, increment, serverTimestamp } from "firebase/firestore";

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function recordTaskCompletionProgress(db, uid, task) {
  const dateKey = getLocalDateKey();
  const taskId = task.id;
  const hours = Number(task.estimatedDuration ?? task.duration ?? 1) || 1;

  if (uid && taskId) {
    await updateDoc(doc(db, "users", uid, "tasks", taskId), {
      status: "Completed",
      completedAt: serverTimestamp(),
      completedDateKey: dateKey,
    });
  }

  if (uid) {
    const progressRef = doc(db, "users", uid, "progress", dateKey);
    await setDoc(
      progressRef,
      {
        date: dateKey,
        hoursStudied: increment(hours),
        taskCompleted: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}
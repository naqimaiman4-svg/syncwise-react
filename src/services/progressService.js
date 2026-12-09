import {
  deleteField,
  doc,
  increment,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Marks a task as completed and adds its hours to today's progress record.
// Returns the date key that was written, so the caller can offer an Undo.
export async function completeTask(db, uid, task) {
  const dateKey = getLocalDateKey();
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const hours = Number(task.estDuration) || 0;

  await updateDoc(doc(db, "users", uid, "tasks", task.id), {
    status: "Completed",
    completedAt: serverTimestamp(),
    completedDateKey: dateKey,
  });

  await setDoc(
    doc(db, "users", uid, "progress", dateKey),
    {
      progressDate: Timestamp.fromDate(dayStart),
      hoursStudied: increment(hours),
      taskCompleted: increment(1),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return dateKey;
}

// Reopens a completed task and takes its hours back out of the day it was
// completed on.
export async function reopenTask(db, uid, task) {
  const hours = Number(task.estDuration) || 0;

  await updateDoc(doc(db, "users", uid, "tasks", task.id), {
    status: "Pending",
    completedAt: deleteField(),
    completedDateKey: deleteField(),
  });

  if (task.completedDateKey) {
    await setDoc(
      doc(db, "users", uid, "progress", task.completedDateKey),
      {
        hoursStudied: increment(-hours),
        taskCompleted: increment(-1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

// When a completed task's hours are edited, move the difference in that day's
// progress record so Analytics stays correct.
export async function adjustCompletedHours(db, uid, task, newHours) {
  if (!task.completedDateKey) return;
  const delta = (Number(newHours) || 0) - (Number(task.estDuration) || 0);
  if (!delta) return;
  await setDoc(
    doc(db, "users", uid, "progress", task.completedDateKey),
    { hoursStudied: increment(delta), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

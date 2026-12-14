import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";

export const DEFAULT_RULE_WEIGHTS = {
  deadline: 35,
  priority: 30,
  credit: 20,
  prefTime: 15,
};

function getCurrentTimePeriod(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 21) return "Evening";
  return "Night";
}

function parseDueDateMs(dueDate) {
  if (!dueDate) return null;
  if (typeof dueDate.toMillis === "function") return dueDate.toMillis();
  if (dueDate instanceof Date) return dueDate.getTime();
  const parsed = new Date(dueDate).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function rankStudyTasks(
  tasks = [],
  weights = DEFAULT_RULE_WEIGHTS,
  subjectsById = {},
  nowMs = Date.now(),
  options = {}
) {
  // Used for tasks with no preferred time of their own (the Rules page setting).
  const defaultPrefTime = options.defaultPrefTime || "";

  const activeWeights = {
    deadline: Number(weights?.deadline ?? DEFAULT_RULE_WEIGHTS.deadline),
    priority: Number(weights?.priority ?? DEFAULT_RULE_WEIGHTS.priority),
    credit: Number(weights?.credit ?? DEFAULT_RULE_WEIGHTS.credit),
    prefTime: Number(weights?.prefTime ?? DEFAULT_RULE_WEIGHTS.prefTime),
  };

  const weightSum =
    activeWeights.deadline +
    activeWeights.priority +
    activeWeights.credit +
    activeWeights.prefTime || 100;

  const currentPeriod = getCurrentTimePeriod(new Date(nowMs));

  return tasks
    .filter((task) => (task.status || "Pending") !== "Completed")
    .map((task) => {
      const dueMs = parseDueDateMs(task.dueDate);
      const hoursLeft = dueMs !== null ? (dueMs - nowMs) / (1000 * 60 * 60) : 72;

      // Deadline urgency score (0 - 100)
      let urgencyScore = 35;
      if (hoursLeft < 0) urgencyScore = 100;
      else if (hoursLeft <= 24) urgencyScore = 95;
      else if (hoursLeft <= 72) urgencyScore = 75;
      else if (hoursLeft <= 168) urgencyScore = 50;

      // Task priority score (0 - 100)
      const priorityLevel = (task.priority || "Medium").toLowerCase();
      const priorityScore =
        priorityLevel === "high" ? 100 : priorityLevel === "medium" ? 65 : 30;

      // Deadline-aware duration + subject credit score (0 - 100)
      const estDuration = Math.max(0.5, Number(task.estDuration) || 1);
      const subjectObj = subjectsById[task.subjectId] || null;
      const creditHours = Number(subjectObj?.creditHours) || 3;

      let durationMultiplier = 1;
      if (hoursLeft < 0) durationMultiplier = 1.25;
      else if (hoursLeft <= 48) durationMultiplier = 1.3;
      else if (hoursLeft <= 120) durationMultiplier = 1.1;
      else if (hoursLeft > 240) durationMultiplier = 0.7;

      const rawDurationPts = Math.min(60, estDuration * 15 * durationMultiplier);
      const durationFactor = Math.min(60, Math.round(rawDurationPts));
      const creditFactor = Math.min(40, creditHours * 10);
      const workloadScore = Math.min(100, durationFactor + creditFactor);

      // Preferred study time match score (0 - 100)
      const prefText = (task.prefTime || defaultPrefTime).toLowerCase();
      const prefMatch =
        prefText.includes(currentPeriod.toLowerCase()) ||
        (currentPeriod === "Morning" && prefText.includes("09:00")) ||
        (currentPeriod === "Afternoon" && prefText.includes("14:00")) ||
        (currentPeriod === "Evening" && prefText.includes("18:00"))
          ? 100
          : 40;

      const score = Number(
        (
          (urgencyScore * activeWeights.deadline +
            priorityScore * activeWeights.priority +
            workloadScore * activeWeights.credit +
            prefMatch * activeWeights.prefTime) /
          weightSum
        ).toFixed(2)
      );

      let reason = "Priority Match";
      if (hoursLeft < 0) {
        reason = "Overdue Attention";
      } else if (urgencyScore >= 95 && priorityScore === 100) {
        reason = "Urgent & High Priority";
      } else if (estDuration >= 2.5 && hoursLeft <= 72) {
        reason = "Heavy Task Due Soon";
      } else if (urgencyScore >= 75) {
        reason = "High Urgency";
      } else if (prefMatch === 100) {
        reason = `${currentPeriod} Time Match`;
      } else if (estDuration >= 3 && hoursLeft <= 120) {
        reason = "Early Prep Needed";
      }

      return {
        ...task,
        subjectName: subjectObj?.subjectName || task.subjectId || "General",
        estDuration,
        score,
        reason,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function planDailyRecommendations(rankedTasks = [], dailyMaxHours = 6) {
  const maxHours = Math.max(0.5, Number(dailyMaxHours) || 6);
  let usedHours = 0;
  const recommended = [];
  const deferred = [];

  for (const task of rankedTasks) {
    const taskHours = Math.max(0.5, Number(task.estDuration) || 1);
    if (usedHours + taskHours <= maxHours + 1e-9) {
      usedHours = Number((usedHours + taskHours).toFixed(1));
      recommended.push({
        ...task,
        rank: recommended.length + 1,
        recommendedForToday: true,
      });
    } else {
      deferred.push({
        ...task,
        recommendedForToday: false,
      });
    }
  }

  return {
    recommended,
    deferred,
    usedHours,
    maxHours,
  };
}

export async function saveRecommendationsToFirestore(
  db,
  userId,
  recommended = [],
  meta = {}
) {
  if (!db || !userId) return;
  const batch = writeBatch(db);
  const colRef = collection(db, "users", userId, "recommendations");

  recommended.forEach((item, index) => {
    const docId = item.id || `rec-${index + 1}`;
    const docRef = doc(colRef, docId);
    batch.set(docRef, {
      taskId: item.id || null,
      title: item.title || "Untitled Task",
      subjectId: item.subjectId || null,
      subjectName: item.subjectName || "General",
      estDuration: Number(item.estDuration) || 0,
      priority: item.priority || "Medium",
      dueDate: item.dueDate || null,
      score: Number(item.score) || 0,
      reason: item.reason || "Priority Match",
      rank: index + 1,
      dailyMaxHours: Number(meta.dailyMaxHours) || 6,
      usedHours: Number(meta.usedHours) || 0,
      generatedAt: meta.generatedAt || serverTimestamp(),
    });
  });

  await batch.commit();
}
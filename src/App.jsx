import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, onSnapshot, Timestamp } from "firebase/firestore";
import { auth, db } from "./firebase/config";
import {
  DEFAULT_RULE_WEIGHTS,
  planDailyRecommendations,
  rankStudyTasks,
  saveRecommendationsToFirestore,
} from "./engine/ruleEngine";
import {
  buildReminderMessage,
  getReminders,
  localDateKey,
  remindersEnabled,
  showNotification,
} from "./utils/reminders";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import AddTaskModal from "./components/AddTaskModal";

// Secondary pages load on demand to keep the initial bundle small.
const TasksPage = lazy(() => import("./pages/TasksPage"));
const GoalsPage = lazy(() => import("./pages/GoalsPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const RulesPage = lazy(() => import("./pages/RulesPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const SchedulePage = lazy(() => import("./pages/SchedulePage"));

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeView, setActiveView] = useState("dashboard");
  const [profile, setProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [progress, setProgress] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [liveSync, setLiveSync] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rerankTick, setRerankTick] = useState(0);
  const [editingTask, setEditingTask] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const lastSavedRecSigRef = useRef("");

  // showToast(msg) shows a plain message for 3s. showToast(msg, { actionLabel,
  // onAction }) adds a button (e.g. Undo) and keeps the toast for 6s.
  const showToast = (msg, options = {}) => {
    const { actionLabel, onAction } = options;
    clearTimeout(toastTimerRef.current);
    setToast({ msg, actionLabel, onAction });
    toastTimerRef.current = setTimeout(
      () => setToast(null),
      actionLabel ? 6000 : 3000
    );
  };

  const openAddTask = () => {
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const openEditTask = (task) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const closeTaskModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user || !liveSync) return;

    const unsubProfile = onSnapshot(doc(db, "users", user.uid), (snap) => {
      if (snap.exists()) setProfile(snap.data());
    });

    const unsubSubjects = onSnapshot(
      collection(db, "users", user.uid, "subjects"),
      (snap) => {
        setSubjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubTasks = onSnapshot(
      collection(db, "users", user.uid, "tasks"),
      (snap) => {
        setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubGoals = onSnapshot(
      collection(db, "users", user.uid, "goals"),
      (snap) => {
        setGoals(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubProgress = onSnapshot(
      collection(db, "users", user.uid, "progress"),
      (snap) => {
        setProgress(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubSchedule = onSnapshot(
      collection(db, "users", user.uid, "schedule"),
      (snap) => {
        setSchedule(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    return () => {
      unsubSchedule();
      unsubProfile();
      unsubSubjects();
      unsubTasks();
      unsubGoals();
      unsubProgress();
    };
  }, [user, liveSync]);

  const subjectsById = useMemo(() => {
    const map = {};
    for (const s of subjects) {
      map[s.id] = s;
      if (s.subjectId) map[s.subjectId] = s;
    }
    return map;
  }, [subjects]);

  const weights = profile?.settings?.weights || DEFAULT_RULE_WEIGHTS;
  const dailyMaxHours = Number(profile?.settings?.dailyMaxHours) || 6;
  const remindersOn = remindersEnabled(profile);
  // The student's preferred study period (Rules page) is used for tasks that
  // have no preferred time of their own, and as the default on new tasks.
  const prefStudyTime = profile?.settings?.prefStudyTime || "Evening";

  const recommendedTasks = useMemo(() => {
    void rerankTick;
    return rankStudyTasks(tasks, weights, subjectsById, undefined, {
      defaultPrefTime: prefStudyTime,
    });
  }, [tasks, weights, subjectsById, rerankTick, prefStudyTime]);

  useEffect(() => {
    if (!user?.uid) return;
    const plan = planDailyRecommendations(recommendedTasks, dailyMaxHours);
    const sig = JSON.stringify({
      uid: user.uid,
      rerankTick,
      maxHours: plan.maxHours,
      items: plan.recommended.map((t) => `${t.id}:${t.score}:${t.rank}`),
    });
    if (sig === lastSavedRecSigRef.current) return;
    lastSavedRecSigRef.current = sig;

    saveRecommendationsToFirestore(db, user.uid, plan.recommended, {
      dailyMaxHours: plan.maxHours,
      usedHours: plan.usedHours,
      generatedAt: Timestamp.now(),
    }).catch(() => {});
  }, [user?.uid, recommendedTasks, dailyMaxHours, rerankTick]);

  // Daily reminder: one browser notification per day, shown when the app is open
  // (SyncWise has no background service, so it cannot notify while closed).
  useEffect(() => {
    if (!user?.uid || !remindersOn) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;

    const now = new Date();
    const reminders = getReminders(tasks, now.getTime());
    const upNext = recommendedTasks[0];
    if (!reminders.overdue.length && !reminders.dueSoon.length && !upNext) return;

    const key = `syncwise:reminder:${user.uid}:${localDateKey(now)}`;
    try {
      if (localStorage.getItem(key)) return;
      // Mark today as reminded before the (async) notification so a re-render
      // in the meantime cannot send a second one.
      localStorage.setItem(key, "1");
    } catch {
      // Storage unavailable: still send the reminder.
    }

    showNotification("SyncWise study reminder", {
      body: buildReminderMessage(reminders, upNext?.title),
      tag: "syncwise-daily-reminder",
    }).then((shown) => {
      // Not shown (e.g. unsupported on this phone): don't count today as reminded.
      if (!shown) {
        try {
          localStorage.removeItem(key);
        } catch {
          // ignore
        }
      }
    });
  }, [user?.uid, remindersOn, tasks, recommendedTasks]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-paper text-ink-soft">
        <span
          aria-hidden="true"
          className="w-14 h-14 rounded-2xl bg-lemon text-ink font-display font-bold text-3xl flex items-center justify-center -rotate-6 animate-bounce"
        >
          S
        </span>
        <p className="font-medium">Loading SyncWise...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={() => setActiveView("dashboard")} />;
  }

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen flex bg-paper text-ink">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        user={user}
        profile={profile}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          activeView={activeView}
          liveSync={liveSync}
          // The + Add task button only appears on the Tasks & Subjects page.
          onOpenAddTask={activeView === "tasks" ? openAddTask : undefined}
        />

        <main className="px-4 md:px-8 pt-6 pb-28 md:pb-10 max-w-6xl w-full mx-auto">
          <Suspense
            fallback={<div className="text-ink-soft">Loading...</div>}
          >
          {activeView === "dashboard" && (
            <DashboardPage
              userId={user.uid}
              profile={profile}
              subjects={subjects}
              onNotify={showToast}
              tasks={tasks}
              goals={goals}
              recommendedTasks={recommendedTasks}
              onRecalculate={() => {
                setRerankTick((t) => t + 1);
                showToast("Recommendations re-ranked using current rules.");
              }}
              onGoToTasks={() => setActiveView("tasks")}
              onEditTask={openEditTask}
            />
          )}

          {activeView === "tasks" && (
            <TasksPage
              userId={user.uid}
              tasks={tasks}
              subjects={subjects}
              onNotify={showToast}
              onEditTask={openEditTask}
            />
          )}

          {activeView === "goals" && (
            <GoalsPage
              userId={user.uid}
              goals={goals}
              subjects={subjects}
              onNotify={showToast}
            />
          )}

          {activeView === "schedule" && (
            <SchedulePage
              userId={user.uid}
              schedule={schedule}
              subjects={subjects}
              onNotify={showToast}
            />
          )}

          {activeView === "analytics" && (
            <AnalyticsPage
              tasks={tasks}
              goals={goals}
              progress={progress}
              subjects={subjects}
            />
          )}

          {activeView === "rules" && (
            <RulesPage
              userId={user.uid}
              profile={profile}
              onNotify={showToast}
            />
          )}

          {activeView === "settings" && (
            <SettingsPage
              user={user}
              profile={profile}
              tasks={tasks}
              upNextTitle={recommendedTasks[0]?.title}
              liveSync={liveSync}
              onToggleLiveSync={() => {
                setLiveSync((prev) => {
                  const next = !prev;
                  showToast(next ? "Live Firestore sync resumed." : "Live Firestore sync paused.");
                  return next;
                });
              }}
              onLogout={handleLogout}
              onNotify={showToast}
            />
          )}
          </Suspense>
        </main>
      </div>

      <AddTaskModal
        key={editingTask?.id || "new"}
        isOpen={isModalOpen}
        onClose={closeTaskModal}
        userId={user.uid}
        subjects={subjects}
        task={editingTask}
        defaultPrefTime={prefStudyTime}
        onSaved={(msg) => showToast(msg)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-4 rounded-2xl bg-ink text-white px-5 py-3 text-sm font-semibold shadow-[0_6px_0_rgba(42,27,84,0.25)]"
        >
          <span>{toast.msg}</span>
          {toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                clearTimeout(toastTimerRef.current);
                setToast(null);
                toast.onAction?.();
              }}
              className="rounded-full bg-lemon text-ink px-3 py-1 text-xs font-bold cursor-pointer hover:brightness-95"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
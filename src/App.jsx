import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase/config";
import { DEFAULT_RULE_WEIGHTS, rankStudyTasks } from "./engine/ruleEngine";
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

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeView, setActiveView] = useState("dashboard");
  const [profile, setProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [liveSync, setLiveSync] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rerankTick, setRerankTick] = useState(0);
  const [toastMsg, setToastMsg] = useState("");

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? "" : prev));
    }, 3000);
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

    return () => {
      unsubProfile();
      unsubSubjects();
      unsubTasks();
      unsubGoals();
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

  const recommendedTasks = useMemo(() => {
    void rerankTick;
    return rankStudyTasks(tasks, weights, subjectsById);
  }, [tasks, weights, subjectsById, rerankTick]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading SyncWise...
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
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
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
          onOpenAddTask={() => setIsModalOpen(true)}
        />

        <main className="p-6 max-w-6xl w-full mx-auto">
          <Suspense
            fallback={<div className="text-sm text-slate-500">Loading...</div>}
          >
          {activeView === "dashboard" && (
            <DashboardPage
              tasks={tasks}
              goals={goals}
              recommendedTasks={recommendedTasks}
              onRecalculate={() => {
                setRerankTick((t) => t + 1);
                showToast("Recommendations re-ranked using current rules.");
              }}
              onOpenAddTask={() => setIsModalOpen(true)}
            />
          )}

          {activeView === "tasks" && (
            <TasksPage
              userId={user.uid}
              tasks={tasks}
              subjects={subjects}
              onOpenAddTask={() => setIsModalOpen(true)}
              onNotify={showToast}
            />
          )}

          {activeView === "goals" && (
            <GoalsPage
              userId={user.uid}
              goals={goals}
              onNotify={showToast}
            />
          )}

          {activeView === "analytics" && (
            <AnalyticsPage
              tasks={tasks}
              goals={goals}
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
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        userId={user.uid}
        subjects={subjects}
        onSaved={(msg) => showToast(msg)}
      />

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-950 text-white px-4 py-2.5 text-xs font-medium shadow-md">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
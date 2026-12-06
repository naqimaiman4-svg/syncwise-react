import { useState } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import { DEFAULT_RULE_WEIGHTS } from "../engine/ruleEngine";

export default function LoginPage({ onSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [programme, setProgramme] = useState("CDCS240");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setLoading(true);

    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }

        await setDoc(
          doc(db, "users", cred.user.uid),
          {
            userId: cred.user.uid,
            fullName: fullName.trim() || "Student",
            email: cred.user.email,
            programme: programme.trim() || "CDCS240",
            settings: {
              prefStudyTime: "Evening",
              dailyMaxHours: 6,
              realTimeSync: true,
              weights: DEFAULT_RULE_WEIGHTS,
            },
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );

        setStatusMsg("Account created! Welcome to SyncWise.");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        setStatusMsg("Welcome back!");
      }

      if (onSuccess) onSuccess();
    } catch (err) {
      setErrorMsg(err.message || "Authentication failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6 text-slate-900">
      <header className="text-lg font-bold tracking-tight">SyncWise.</header>

      <div className="mx-auto w-full max-w-md bg-white border border-slate-200 rounded-xl p-7 shadow-sm">
        <h1 className="text-xl font-bold text-center mb-6">
          {isRegister ? "SyncWise — Create Account" : "SyncWise - Login"}
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label className="block text-sm font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Naqim Aiman"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Programme</label>
                <input
                  type="text"
                  value={programme}
                  onChange={(e) => setProgramme(e.target.value)}
                  placeholder="CDCS240"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-950 text-white py-2.5 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Please wait..." : isRegister ? "Create Account" : "Sign In"}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setErrorMsg("");
              setStatusMsg("");
            }}
            className="text-xs text-blue-600 hover:underline cursor-pointer"
          >
            {isRegister
              ? "Already have an account? Sign in"
              : "Forgot password? Create account"}
          </button>
        </div>

        {statusMsg && (
          <div className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 text-center">
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 text-center">
            {errorMsg}
          </div>
        )}
      </div>

      <footer className="text-center text-xs text-slate-400">
        SyncWise Client-Cloud Study Planner
      </footer>
    </div>
  );
}
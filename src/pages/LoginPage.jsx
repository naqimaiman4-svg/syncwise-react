import { useState } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import { DEFAULT_RULE_WEIGHTS } from "../engine/ruleEngine";

// Plain-language messages for the Firebase Authentication errors students are likely to see.
const AUTH_ERRORS = {
  "auth/email-already-in-use": "This email address is already registered. Log in instead.",
  "auth/invalid-email": "That email address does not look right.",
  "auth/weak-password": "The password must be at least 6 characters.",
  "auth/missing-password": "Enter your password.",
  "auth/invalid-credential": "The email or password is incorrect.",
  "auth/wrong-password": "The email or password is incorrect.",
  "auth/user-not-found": "The email or password is incorrect.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/network-request-failed": "No Internet connection. Check your connection and try again.",
};

export default function LoginPage({ onSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [programme, setProgramme] = useState("CDCS240");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleForgotPassword = async () => {
    setErrorMsg("");
    setStatusMsg("");
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Enter your email address above first, then click Forgot password?");
      return;
    }

    setResetting(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setStatusMsg(`Password reset link sent to ${cleanEmail}.`);
    } catch (err) {
      const messages = {
        "auth/invalid-email": "That email address does not look right.",
        "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
        "auth/network-request-failed": "Network problem. Check your connection and try again.",
      };
      setErrorMsg(messages[err.code] || "Could not send the password reset email. Please try again.");
    } finally {
      setResetting(false);
    }
  };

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
              notificationsEnabled: true,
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
      setErrorMsg(AUTH_ERRORS[err.code] || "Authentication failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-paper text-ink">
      {/* Brand panel */}
      <aside className="hidden md:flex flex-col justify-between bg-grape text-white p-10 relative overflow-hidden">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl bg-lemon text-ink font-display font-bold text-2xl flex items-center justify-center -rotate-6 shadow-[0_4px_0_rgba(0,0,0,0.18)]"
          >
            S
          </span>
          <span className="font-display font-bold text-2xl">SyncWise</span>
        </div>

        <div className="relative z-10">
          <h2 className="font-display text-5xl font-bold leading-tight max-w-md">
            Stop wondering what to study next.
          </h2>
          <p className="mt-4 text-lg text-white/85 max-w-md">
            Add your tasks and goals. SyncWise ranks them by deadline, priority and workload, so
            you always know what to do first.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <span className="sw-chip bg-bubblegum text-white text-sm">🔥 Urgent &amp; high priority</span>
            <span className="sw-chip bg-lemon text-ink text-sm">⚡ Due soon</span>
            <span className="sw-chip bg-mint text-ink text-sm">🌱 Early prep</span>
          </div>
        </div>

        <p className="text-sm text-white/70">SyncWise cloud study planner</p>

        <span aria-hidden="true" className="absolute -bottom-24 -right-16 w-72 h-72 rounded-full bg-tangerine/90" />
        <span aria-hidden="true" className="absolute top-1/3 -right-10 w-28 h-28 rounded-3xl rotate-12 bg-sky/90" />
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="md:hidden flex items-center gap-2 mb-6">
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-xl bg-grape text-white font-display font-bold text-xl flex items-center justify-center -rotate-6"
            >
              S
            </span>
            <span className="font-display font-bold text-xl">SyncWise</span>
          </div>

          <h1 className="text-4xl font-bold">
            {isRegister ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1 mb-6 text-ink-soft">
            {isRegister
              ? "It takes a minute. Then you can add your first task."
              : "Log in to see what's next on your list."}
          </p>

          <form onSubmit={handleSubmit} className="sw-card p-6 space-y-4">
            {isRegister && (
              <>
                <div>
                  <label htmlFor="fullName" className="sw-label">Full name</label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Naqim Aiman"
                    className="sw-input"
                  />
                </div>

                <div>
                  <label htmlFor="programme" className="sw-label">Programme</label>
                  <input
                    id="programme"
                    type="text"
                    value={programme}
                    onChange={(e) => setProgramme(e.target.value)}
                    placeholder="CDCS240"
                    className="sw-input"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="sw-label">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="sw-input"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="password" className="sw-label">Password</label>
                {!isRegister && (
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleForgotPassword}
                    className="text-xs font-bold text-grape-deep underline underline-offset-4 cursor-pointer"
                  >
                    {resetting ? "Sending..." : "Forgot password?"}
                  </button>
                )}
              </div>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="sw-input"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="sw-btn-primary w-full py-3 text-base"
            >
              {loading ? "One moment..." : isRegister ? "Create account" : "Log in"}
            </button>

            {statusMsg && (
              <div
                role="status"
                className="rounded-2xl bg-mint/15 px-4 py-2.5 text-sm font-semibold text-[#0b6b58] text-center"
              >
                {statusMsg}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl bg-bubblegum/15 px-4 py-2.5 text-sm font-semibold text-[#b01f6c] text-center"
              >
                {errorMsg}
              </div>
            )}
          </form>

          <p className="mt-5 text-center text-sm text-ink-soft">
            {isRegister ? "Already have an account?" : "New to SyncWise?"}{" "}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setErrorMsg("");
                setStatusMsg("");
              }}
              className="font-bold text-grape-deep underline underline-offset-4 cursor-pointer"
            >
              {isRegister ? "Log in" : "Create an account"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
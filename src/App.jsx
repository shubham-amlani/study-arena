import React, { useEffect, useState } from "react";
import { auth, googleProvider, db } from "./firebase";
import { signInWithPopup, onAuthStateChanged, signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";

// ---------- constants ----------
const EXAM_OPTIONS = [
  "NIMCET",
  "JEE",
  "GATE",
  "CAT",
  "SSC",
  "Banking",
  "Other",
];
const BASE_ELO = 250;

// ---------- helpers ----------
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function dayDiff(a, b) {
  if (!a || !b) return 0;
  const d1 = new Date(a);
  const d2 = new Date(b);
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

function groupLogsByDate(logs) {
  const map = new Map();
  logs.forEach((log) => {
    const date = log.date || todayStr();
    if (!map.has(date)) map.set(date, []);
    map.get(date).push(log);
  });
  const entries = Array.from(map.entries()).sort(
    (a, b) => new Date(b[0]) - new Date(a[0])
  );
  return entries;
}

function getLast7DaysSummary(logs) {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { weekday: "short" });
    const total = logs
      .filter((l) => l.date === key)
      .reduce((s, l) => s + (l.hours || 0), 0);
    days.push({ date: key, label, total });
  }
  return days;
}

// ---------- icons (simple clean SVGs) ----------
function IconDashboard({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
    >
      <rect x="3" y="4" width="8" height="7" rx="2" stroke="currentColor" />
      <rect x="13" y="4" width="8" height="5" rx="2" stroke="currentColor" />
      <rect x="3" y="13" width="8" height="7" rx="2" stroke="currentColor" />
      <rect x="13" y="11" width="8" height="9" rx="2" stroke="currentColor" />
    </svg>
  );
}

function IconHistory({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
    >
      <path
        d="M5 12a7 7 0 1 1 2.05 4.95"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 8v4h4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 8v4l2.5 1.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconCommunity({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
    >
      <circle cx="7" cy="8" r="3" stroke="currentColor" />
      <circle cx="17" cy="8" r="3" stroke="currentColor" />
      <circle cx="12" cy="17" r="3" stroke="currentColor" />
      <path
        d="M4 19c.3-1.8 1.8-3 3-3"
        stroke="currentColor"
        strokeLinecap="round"
      />
      <path
        d="M20 19c-.3-1.8-1.8-3-3-3"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconProfile({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
    >
      <circle cx="12" cy="8" r="3" stroke="currentColor" />
      <path
        d="M5 19c1.2-2.3 3.4-3.5 7-3.5s5.8 1.2 7 3.5"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ---------- App root ----------
function App() {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user || null);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center">
            <div className="h-5 w-5 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
          </div>
          <p className="text-sm text-slate-300">Opening your Study Arena…</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  return <MainApp firebaseUser={firebaseUser} />;
}

// ---------- Auth screen ----------
function AuthScreen() {
  const [loading, setLoading] = useState(false);

  async function handleGoogleLogin() {
    try {
      setLoading(true);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      alert("Login failed. Please check console for details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 px-4">
      <div className="w-full max-w-md bg-slate-950/70 rounded-3xl shadow-[0_0_60px_rgba(56,189,248,0.25)] border border-slate-800 p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-10 w-10 rounded-2xl bg-sky-500/20 border border-sky-400/60 flex items-center justify-center">
            <span className="text-sm font-semibold text-sky-100">SA</span>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-50">
              Study Arena
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Serious prep. Clean tracking. Competitive grind.
            </p>
          </div>
        </div>

        <div className="space-y-1.5 text-xs text-slate-300 mb-4">
          <p>• Track daily hours with proper history.</p>
          <p>• See how other students are grinding today.</p>
          <p>• Elo-style rating that moves with your effort.</p>
        </div>

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 rounded-full bg-white text-slate-900 text-sm font-medium py-2.5 hover:bg-slate-100 transition disabled:opacity-70"
        >
          <div className="h-5 w-5 rounded-full bg-slate-200 flex items-center justify-center text-[11px] font-semibold text-slate-800">
            G
          </div>
          <span>Continue with Google</span>
          {loading && (
            <span className="h-3 w-3 rounded-full border-2 border-slate-500 border-t-transparent animate-spin" />
          )}
        </button>

        <p className="mt-3 text-[11px] text-slate-400 text-center">
          No passwords, no forms. Just your Google account.
        </p>
      </div>
    </div>
  );
}

// ---------- MainApp shell ----------
function MainApp({ firebaseUser }) {
  const [userDoc, setUserDoc] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");

  const [todayLogs, setTodayLogs] = useState([]);
  const [allLogs, setAllLogs] = useState([]);
  const [communityToday, setCommunityToday] = useState([]);
  const [allUsersMap, setAllUsersMap] = useState({});
  const [refreshToken, setRefreshToken] = useState(0);

  // load or create user doc
  useEffect(() => {
    async function loadUser() {
      setLoadingUser(true);
      try {
        const ref = doc(db, "users", firebaseUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          setUserDoc({
            displayName:
              data.displayName || firebaseUser.displayName || "Grinder",
            exams: Array.isArray(data.exams) ? data.exams : [],
            elo:
              typeof data.elo === "number" && !Number.isNaN(data.elo)
                ? data.elo
                : BASE_ELO,
            streak: data.streak || 0,
            lastStudyDate: data.lastStudyDate || null,
            totalHours:
              typeof data.totalHours === "number" ? data.totalHours : 0,
            dailyGoalHours:
              typeof data.dailyGoalHours === "number" ? data.dailyGoalHours : 4,
            createdAt: data.createdAt || null,
          });
        } else {
          const base = {
            displayName: firebaseUser.displayName || "Grinder",
            exams: [],
            elo: BASE_ELO,
            streak: 0,
            lastStudyDate: null,
            totalHours: 0,
            dailyGoalHours: 4,
            createdAt: serverTimestamp(),
          };
          await setDoc(ref, base);
          setUserDoc({
            ...base,
            createdAt: null,
          });
        }
      } catch (err) {
        console.error("Failed to load user doc", err);
        const fallback = {
          displayName: firebaseUser.displayName || "Grinder",
          exams: [],
          elo: BASE_ELO,
          streak: 0,
          lastStudyDate: null,
          totalHours: 0,
          dailyGoalHours: 4,
          createdAt: null,
        };
        setUserDoc(fallback);
      } finally {
        setLoadingUser(false);
      }
    }

    if (firebaseUser?.uid) {
      loadUser();
    }
  }, [firebaseUser]);

  // load all users (for community names + elos)
  useEffect(() => {
    async function loadUsers() {
      try {
        const snap = await getDocs(collection(db, "users"));
        const map = {};
        snap.forEach((d) => {
          map[d.id] = d.data();
        });
        setAllUsersMap(map);
      } catch (err) {
        console.error("Failed to load all users", err);
      }
    }
    loadUsers();
  }, [refreshToken]);

  // load all logs for current user
  useEffect(() => {
    async function loadLogs() {
      if (!firebaseUser?.uid) return;
      try {
        const logsRef = collection(db, "studyLogs");
        const q = query(logsRef, where("userId", "==", firebaseUser.uid));
        const snap = await getDocs(q);
        const all = [];
        snap.forEach((d) => {
          all.push({ id: d.id, ...d.data() });
        });
        all.sort((a, b) => {
          const da = a.date || todayStr();
          const db = b.date || todayStr();
          if (da === db) {
            const ta = a.createdAt?.seconds || 0;
            const tb = b.createdAt?.seconds || 0;
            return tb - ta;
          }
          return new Date(db) - new Date(da);
        });
        setAllLogs(all);

        const t = todayStr();
        setTodayLogs(all.filter((l) => l.date === t));
      } catch (err) {
        console.error("Failed to load logs", err);
        setAllLogs([]);
        setTodayLogs([]);
      }
    }

    loadLogs();
  }, [firebaseUser, refreshToken]);

  // if totalHours not stored yet, derive from logs once
  useEffect(() => {
    async function backfillTotalHours() {
      if (!userDoc || allLogs.length === 0) return;
      const current =
        typeof userDoc.totalHours === "number" ? userDoc.totalHours : 0;
      if (current > 0) return;
      const sum = allLogs.reduce((s, l) => s + (l.hours || 0), 0);
      if (sum > 0) {
        await persistUserDoc({ totalHours: sum });
      }
    }
    backfillTotalHours();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDoc, allLogs]);

  // load community (today's total hours per user)
  useEffect(() => {
    async function loadCommunity() {
      try {
        const t = todayStr();
        const logsRef = collection(db, "studyLogs");
        const q = query(logsRef, where("date", "==", t));
        const snap = await getDocs(q);

        const totals = new Map();
        snap.forEach((d) => {
          const data = d.data();
          const prev = totals.get(data.userId) || 0;
          totals.set(data.userId, prev + (data.hours || 0));
        });

        const arr = Array.from(totals.entries())
          .map(([userId, totalHours]) => {
            const userData = allUsersMap[userId] || {};
            return {
              userId,
              totalHours,
              displayName: userData.displayName || "Student",
              elo: typeof userData.elo === "number" ? userData.elo : BASE_ELO,
            };
          })
          .sort((a, b) => b.totalHours - a.totalHours);

        setCommunityToday(arr);
      } catch (err) {
        console.error("Failed to load community data", err);
        setCommunityToday([]);
      }
    }

    loadCommunity();
  }, [allUsersMap, refreshToken]);

  async function persistUserDoc(patch) {
    if (!userDoc) return;
    const newDoc = { ...userDoc, ...patch };
    setUserDoc(newDoc);
    try {
      const ref = doc(db, "users", firebaseUser.uid);
      await setDoc(ref, newDoc, { merge: true });
    } catch (err) {
      console.error("Failed to save user doc", err);
    }
  }

  async function handleAddStudySession(hours, description) {
    if (!firebaseUser?.uid || !userDoc) return;
    const h = parseFloat(hours || "0");
    if (h <= 0) return;

    const t = todayStr();

    // 1. add log
    try {
      await addDoc(collection(db, "studyLogs"), {
        userId: firebaseUser.uid,
        date: t,
        hours: h,
        what: description.trim(),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Failed to save study log", err);
      alert("Could not save study log. Check console for details.");
      return;
    }

    // 2. update streak + totalHours locally & Firestore
    let streak = userDoc.streak || 0;
    const lastDate = userDoc.lastStudyDate;
    if (!lastDate) {
      streak = 1;
    } else {
      const diff = dayDiff(lastDate, t);
      if (diff === 0) {
        // same day, keep streak
      } else if (diff === 1) {
        streak += 1;
      } else if (diff > 1) {
        streak = 1;
      }
    }

    const newTotalHours = (userDoc.totalHours || 0) + h;
    let newElo = userDoc.elo || BASE_ELO;

    // 3. recompute Elo based on today's ranking
    try {
      const logsRef = collection(db, "studyLogs");
      const q = query(logsRef, where("date", "==", t));
      const snap = await getDocs(q);

      const totals = new Map();
      snap.forEach((d) => {
        const data = d.data();
        const prev = totals.get(data.userId) || 0;
        totals.set(data.userId, prev + (data.hours || 0));
      });

      const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
      const n = sorted.length;
      const idx = sorted.findIndex(([id]) => id === firebaseUser.uid);

      if (idx !== -1 && n > 1) {
        const percentile = idx / (n - 1); // 0 = best, 1 = worst
        let delta = 0;
        if (percentile <= 0.2) delta = 24;
        else if (percentile <= 0.4) delta = 14;
        else if (percentile <= 0.7) delta = 0;
        else delta = -8;

        newElo = Math.max(100, newElo + delta);
      }
    } catch (err) {
      console.error("Failed to recalc elo", err);
    }

    await persistUserDoc({
      streak,
      lastStudyDate: t,
      totalHours: newTotalHours,
      elo: newElo,
    });

    setRefreshToken((x) => x + 1);
  }

  if (loadingUser || !userDoc) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <p className="text-sm text-slate-300">Loading your workspace…</p>
      </div>
    );
  }

  const todayTotalHours = todayLogs.reduce(
    (sum, log) => sum + (log.hours || 0),
    0
  );

  const communityRank =
    communityToday.findIndex((c) => c.userId === firebaseUser.uid) + 1 || null;
  const communityCount = communityToday.length;

  const weeklySummary = getLast7DaysSummary(allLogs);
  const dailyGoal = userDoc.dailyGoalHours || 4;
  const todayProgress = Math.min(
    1,
    dailyGoal > 0 ? todayTotalHours / dailyGoal : 0
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-950 to-slate-900 flex flex-col">
      {/* Top app bar */}
      <header className="h-14 px-4 flex items-center justify-between border-b border-slate-800 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-2xl bg-sky-500/20 border border-sky-500/70 flex items-center justify-center">
            <span className="text-[11px] font-semibold text-sky-100">SA</span>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 uppercase tracking-[0.15em]">
              Study Arena
            </div>
            <div className="text-sm font-medium text-slate-50">
              Competitive prep tracker
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs font-medium text-slate-50 line-clamp-1 max-w-[140px]">
              {userDoc.displayName}
            </div>
            <div className="text-[11px] text-slate-400">
              Elo {Math.round(userDoc.elo || BASE_ELO)}
            </div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="text-[11px] px-2.5 py-1 rounded-full border border-slate-700 text-slate-200 hover:bg-slate-800/80"
          >
            Logout
          </button>
        </div>
      </header>

      {/* content */}
      <main className="flex-1 px-4 pb-20 pt-3 max-w-5xl w-full mx-auto">
        <TopSummaryRow
          userDoc={userDoc}
          todayTotalHours={todayTotalHours}
          communityRank={communityRank}
          communityCount={communityCount}
          weeklySummary={weeklySummary}
          todayProgress={todayProgress}
          dailyGoal={dailyGoal}
        />

        <div className="mt-4">
          {activeTab === "dashboard" && (
            <DashboardTab
              todayLogs={todayLogs}
              onAddStudySession={handleAddStudySession}
              todayTotalHours={todayTotalHours}
              dailyGoal={dailyGoal}
              weeklySummary={weeklySummary}
            />
          )}
          {activeTab === "history" && (
            <HistoryTab
              allLogs={allLogs}
              totalHours={userDoc.totalHours || 0}
            />
          )}
          {activeTab === "community" && (
            <CommunityTab
              communityToday={communityToday}
              currentUserId={firebaseUser.uid}
            />
          )}
          {activeTab === "profile" && (
            <ProfileTab userDoc={userDoc} onChangeUser={persistUserDoc} />
          )}
        </div>
      </main>

      {/* bottom nav */}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}

// ---------- top summary ----------
function TopSummaryRow({
  userDoc,
  todayTotalHours,
  communityRank,
  communityCount,
  weeklySummary,
  todayProgress,
  dailyGoal,
}) {
  const weekTotal = weeklySummary.reduce((s, d) => s + d.total, 0);
  const averagePerDay = weeklySummary.length
    ? weekTotal / weeklySummary.length
    : 0;

  let consistencyLabel = "Warming up";
  if (averagePerDay >= dailyGoal * 0.9) consistencyLabel = "On fire";
  else if (averagePerDay >= dailyGoal * 0.6) consistencyLabel = "On track";
  else if (averagePerDay > 0) consistencyLabel = "Needs push";

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <SummaryCard
        label="Today"
        value={`${todayTotalHours.toFixed(1)} h`}
        hint={`Goal ${dailyGoal} h`}
        color="sky"
      />
      <SummaryCard
        label="Streak"
        value={`${userDoc.streak || 0} days`}
        hint="Continuous study days"
        color="emerald"
      />
      <SummaryCard
        label="Total hours"
        value={`${(userDoc.totalHours || 0).toFixed(1)} h`}
        hint="All-time tracked"
        color="violet"
      />
      <SummaryCard
        label="Rating"
        value={Math.round(userDoc.elo || BASE_ELO)}
        hint={
          communityRank && communityCount
            ? `Today: #${communityRank} of ${communityCount}`
            : "Based on relative effort"
        }
        color="amber"
      />

      {/* Weekly small trend bar */}
      <div className="col-span-2 md:col-span-4 bg-slate-900/70 border border-slate-800 rounded-2xl px-3.5 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="text-[11px] text-slate-400 uppercase tracking-[0.15em]">
            Weekly trend
          </div>
          <div className="mt-1 text-sm text-slate-50">
            ~{averagePerDay.toFixed(1)} h / day •{" "}
            <span className="text-sky-300">{consistencyLabel}</span>
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-1">
          <div className="flex items-end gap-1 h-10">
            {weeklySummary.map((d) => {
              const max = 8; // max hours baseline
              const height = Math.min(1, d.total / max) * 100;
              return (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col items-center gap-1"
                >
                  <div
                    className="w-full rounded-full bg-gradient-to-t from-sky-500 to-emerald-400"
                    style={{ height: `${Math.max(height, 5)}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-slate-400">
            {weeklySummary.map((d) => (
              <span key={d.date}>{d.label[0]}</span>
            ))}
          </div>
        </div>
        <div className="w-full md:w-40">
          <div className="text-[11px] text-slate-400 mb-1">
            Today&apos;s target
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-sky-500"
              style={{ width: `${todayProgress * 100}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] text-slate-300">
            {todayTotalHours.toFixed(1)} / {dailyGoal} h
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, hint, color }) {
  const colorClasses = {
    sky: "from-sky-500/20 to-sky-400/10 border-sky-500/50",
    emerald: "from-emerald-500/20 to-emerald-400/10 border-emerald-500/50",
    violet: "from-violet-500/20 to-violet-400/10 border-violet-500/50",
    amber: "from-amber-500/20 to-amber-400/10 border-amber-500/50",
  }[color || "sky"];

  return (
    <div
      className={`bg-gradient-to-br ${colorClasses} rounded-2xl px-3.5 py-3 border shadow-sm`}
    >
      <div className="text-[11px] text-slate-200/80 uppercase tracking-[0.15em]">
        {label}
      </div>
      <div className="mt-1 text-base font-semibold text-slate-50">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-200/80 line-clamp-1">
        {hint}
      </div>
    </div>
  );
}

// ---------- Dashboard tab ----------
function DashboardTab({
  todayLogs,
  onAddStudySession,
  todayTotalHours,
  dailyGoal,
  weeklySummary,
}) {
  const [hours, setHours] = useState("");
  const [what, setWhat] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const h = parseFloat(hours || "0");
    if (!what.trim() || h <= 0) return;
    try {
      setSaving(true);
      await onAddStudySession(h, what);
      setHours("");
      setWhat("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid md:grid-cols-[2fr,3fr] gap-3 items-start">
      <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <h2 className="text-sm font-medium text-slate-50">Log study session</h2>
        <p className="text-[11px] text-slate-400 mt-1">
          Add focused blocks. Honest numbers only.
        </p>

        <form onSubmit={handleSubmit} className="mt-3 space-y-3 text-sm">
          <div className="flex gap-2">
            <div className="w-24">
              <label className="block text-[11px] text-slate-400 mb-1">
                Hours
              </label>
              <input
                type="number"
                min="0"
                step="0.25"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="2.5"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-slate-50 outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-sky-500"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[11px] text-slate-400 mb-1">
                What did you work on?
              </label>
              <input
                value={what}
                onChange={(e) => setWhat(e.target.value)}
                placeholder="Algebra, DBMS, QA sets…"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-slate-50 outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-sky-500"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 text-xs font-medium text-slate-950 hover:from-sky-400 hover:to-emerald-400 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Add session"}
          </button>
        </form>

        <div className="mt-4 border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Today&apos;s goal</span>
            <span>
              {todayTotalHours.toFixed(1)} / {dailyGoal} h
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-sky-500"
              style={{
                width: `${Math.min(100, (todayTotalHours / dailyGoal) * 100)}%`,
              }}
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Aim to at least touch your target every day.
          </p>
        </div>
      </div>

      <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-medium text-slate-50">
            Today&apos;s log
          </h2>
          <div className="text-[11px] text-slate-400">
            {todayLogs.length} entr
            {todayLogs.length === 1 ? "y" : "ies"}
          </div>
        </div>
        {todayLogs.length === 0 ? (
          <p className="text-xs text-slate-400">
            Nothing logged yet today. Start with a small, focused block.
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {todayLogs.map((log) => (
              <div
                key={log.id}
                className="border border-slate-800 rounded-xl px-3 py-2 text-xs flex justify-between items-start bg-slate-900/80"
              >
                <div className="pr-2">
                  <div className="text-[11px] text-slate-400">{log.date}</div>
                  <div className="text-slate-50 mt-0.5">{log.what}</div>
                </div>
                <div className="text-sm font-semibold text-sky-300">
                  {log.hours} h
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3 border-t border-slate-800 pt-3">
          <div className="text-[11px] text-slate-400 mb-1">
            Last 7 days snapshot
          </div>
          <div className="flex gap-2 text-[10px] text-slate-400">
            {weeklySummary.map((d) => (
              <div key={d.date} className="flex-1 text-center">
                <div className="h-6 rounded-full bg-slate-900 overflow-hidden mb-1">
                  <div
                    className="h-full bg-sky-500/80"
                    style={{
                      width: "100%",
                      transformOrigin: "bottom",
                      transform: `scaleY(${Math.min(d.total / 6, 1) || 0.1})`,
                    }}
                  />
                </div>
                <div>{d.label}</div>
                <div className="text-[9px] text-slate-500">
                  {d.total.toFixed(1)}h
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- History tab ----------
function HistoryTab({ allLogs, totalHours }) {
  const grouped = groupLogsByDate(allLogs);

  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-medium text-slate-50">Study history</h2>
        <div className="text-[11px] text-slate-400">
          Total tracked: {totalHours.toFixed(1)} h
        </div>
      </div>
      {grouped.length === 0 ? (
        <p className="text-xs text-slate-400">
          No sessions recorded yet. Once you log, you&apos;ll see a day-by-day
          breakdown here.
        </p>
      ) : (
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {grouped.map(([date, logsForDay]) => {
            const sum = logsForDay.reduce((s, l) => s + (l.hours || 0), 0);
            return (
              <div
                key={date}
                className="border border-slate-800 rounded-xl px-3 py-2 bg-slate-900/60"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="text-xs font-medium text-slate-50">
                    {date}
                  </div>
                  <div className="text-xs font-semibold text-sky-300">
                    {sum.toFixed(1)} h
                  </div>
                </div>
                <ul className="space-y-1">
                  {logsForDay.map((log) => (
                    <li
                      key={log.id}
                      className="text-[11px] text-slate-300 flex justify-between gap-2"
                    >
                      <span className="truncate">{log.what}</span>
                      <span className="shrink-0 text-slate-200">
                        {log.hours} h
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Community tab ----------
function CommunityTab({ communityToday, currentUserId }) {
  if (communityToday.length === 0) {
    return (
      <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <h2 className="text-sm font-medium text-slate-50">
          Today&apos;s community board
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          No study sessions recorded yet today. Once people log, you&apos;ll see
          a leaderboard of hours here.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-medium text-slate-50">
          Today&apos;s leaderboard
        </h2>
        <div className="text-[11px] text-slate-400">
          {communityToday.length} active studen
          {communityToday.length === 1 ? "t" : "ts"}
        </div>
      </div>
      <div className="space-y-1.5">
        {communityToday.map((entry, index) => {
          const isYou = entry.userId === currentUserId;
          const gradientClass = isYou
            ? "from-sky-500/20 to-emerald-500/10 border-sky-500/70"
            : "from-slate-900/80 to-slate-900/40 border-slate-800";

          return (
            <div
              key={entry.userId}
              className={`flex items-center justify-between border rounded-xl px-3 py-1.5 text-xs bg-gradient-to-r ${gradientClass}`}
            >
              <div className="flex items-center gap-2">
                <div className="w-5 text-[11px] text-slate-400 text-right">
                  {index + 1}
                </div>
                <div className="h-7 w-7 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-semibold text-slate-100">
                  {getInitials(entry.displayName)}
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-50 line-clamp-1 max-w-[140px]">
                    {isYou ? "You" : entry.displayName}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Elo {Math.round(entry.elo || BASE_ELO)}
                  </div>
                </div>
              </div>
              <div className="text-xs font-semibold text-sky-300">
                {entry.totalHours.toFixed(1)} h
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        Leaderboard reflects total hours logged for today across all students.
      </p>
    </div>
  );
}

// ---------- Profile tab ----------
function ProfileTab({ userDoc, onChangeUser }) {
  const [name, setName] = useState(userDoc.displayName || "");
  const [exams, setExams] = useState(userDoc.exams || []);
  const [dailyGoal, setDailyGoal] = useState(
    typeof userDoc.dailyGoalHours === "number" ? userDoc.dailyGoalHours : 4
  );
  const [saving, setSaving] = useState(false);

  function toggleExam(exam) {
    setExams((prev) =>
      prev.includes(exam) ? prev.filter((e) => e !== exam) : [...prev, exam]
    );
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onChangeUser({
        displayName: name.trim() || "Grinder",
        exams,
        dailyGoalHours: dailyGoal,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid md:grid-cols-[2fr,3fr] gap-3 items-start">
      <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <h2 className="text-sm font-medium text-slate-50">Profile</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Information used in the app and leaderboard.
        </p>

        <form onSubmit={handleSave} className="mt-3 space-y-3 text-sm">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-slate-50 outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Exams you are preparing for
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EXAM_OPTIONS.map((exam) => {
                const active = exams.includes(exam);
                return (
                  <button
                    key={exam}
                    type="button"
                    onClick={() => toggleExam(exam)}
                    className={`px-2.5 py-1 rounded-full text-[11px] border ${
                      active
                        ? "bg-sky-500/20 text-sky-100 border-sky-400"
                        : "bg-slate-900 text-slate-300 border-slate-700"
                    }`}
                  >
                    {exam}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Daily target (hours)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="1"
                max="10"
                value={dailyGoal}
                onChange={(e) => setDailyGoal(parseInt(e.target.value, 10))}
                className="flex-1 accent-sky-500"
              />
              <div className="w-10 text-xs text-right text-slate-100">
                {dailyGoal} h
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 text-xs font-medium text-slate-950 hover:from-sky-400 hover:to-indigo-400 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>

      <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <h2 className="text-sm font-medium text-slate-50">Study summary</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Overview of your grind based on the data till now.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <ProfileStatCard
            label="Rating"
            value={Math.round(userDoc.elo || BASE_ELO)}
            hint="Moves with your ranking vs others"
          />
          <ProfileStatCard
            label="Total hours"
            value={`${(userDoc.totalHours || 0).toFixed(1)} h`}
            hint="Tracked across all days"
          />
          <ProfileStatCard
            label="Streak"
            value={`${userDoc.streak || 0} days`}
            hint="Current continuous study streak"
          />
          <ProfileStatCard
            label="Daily target"
            value={`${userDoc.dailyGoalHours || 4} h`}
            hint="You can adjust this anytime"
          />
        </div>
      </div>
    </div>
  );
}

function ProfileStatCard({ label, value, hint }) {
  return (
    <div className="border border-slate-800 rounded-xl px-3 py-2 bg-slate-900/70">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-1 text-base font-semibold text-slate-50">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{hint}</div>
    </div>
  );
}

// ---------- bottom nav ----------
function BottomNav({ activeTab, setActiveTab }) {
  const items = [
    { id: "dashboard", label: "Dashboard", Icon: IconDashboard },
    { id: "history", label: "History", Icon: IconHistory },
    { id: "community", label: "Community", Icon: IconCommunity },
    { id: "profile", label: "Profile", Icon: IconProfile },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 border-t border-slate-800 bg-slate-950/90 backdrop-blur-sm">
      <div className="max-w-5xl mx-auto px-3 py-1.5 flex items-center justify-between gap-1">
        {items.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-2xl transition text-[11px] ${
                active
                  ? "text-sky-300 bg-sky-500/15"
                  : "text-slate-400 hover:bg-slate-900/80"
              }`}
            >
              <Icon
                className={`w-5 h-5 mb-0.5 ${
                  active ? "text-sky-300" : "text-slate-400"
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// ---------- small utils ----------
function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default App;

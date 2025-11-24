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
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import axios from "axios";

const EXAMS = ["NIMCET", "JEE", "GATE", "CAT", "Other"];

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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-sky-900">
        <div className="animate-pulse text-center">
          <div className="mb-2 text-sm text-sky-300">Booting Arena…</div>
          <div className="text-2xl font-semibold tracking-tight">
            Study <span className="text-sky-400">Arena</span>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  return <MainApp firebaseUser={firebaseUser} />;
}

function AuthScreen() {
  const [loading, setLoading] = useState(false);

  async function handleGoogleLogin() {
    try {
      setLoading(true);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      alert("Login failed. Check console for details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-sky-900 flex flex-col items-center justify-center px-6">
      <div className="max-w-md w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-[0_0_40px_rgba(56,189,248,.25)]">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-sky-400 to-indigo-500 flex items-center justify-center text-xl">
            🎯
          </div>
          <div>
            <h1 className="text-xl font-semibold">Study Arena</h1>
            <p className="text-xs text-slate-300">
              Competitive study + Elo rating = addiction 😈
            </p>
          </div>
        </div>

        <ul className="text-xs text-slate-300 space-y-1 mb-4">
          <li>• Log your daily study grind</li>
          <li>• Take quick timed quizzes</li>
          <li>• Elo rating that goes up/down like chess</li>
        </ul>

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full bg-white text-slate-900 text-sm font-medium hover:bg-slate-100 transition"
        >
          <span>Continue with Google</span>
          {loading && (
            <span className="animate-spin border border-slate-400 border-t-transparent rounded-full h-4 w-4" />
          )}
        </button>

        <p className="text-[11px] text-slate-400 mt-3 text-center">
          One tap. No forms. Just log in and start grinding.
        </p>
      </div>
    </div>
  );
}

function MainApp({ firebaseUser }) {
  const [userDoc, setUserDoc] = useState(null);
  const [activeTab, setActiveTab] = useState("home");
  const [loadingUserDoc, setLoadingUserDoc] = useState(true);
  const [todayLogs, setTodayLogs] = useState([]);
  const [refreshLogsToggle, setRefreshLogsToggle] = useState(false);

  // Load or create user document
  useEffect(() => {
    async function load() {
      setLoadingUserDoc(true);
      try {
        const ref = doc(db, "users", firebaseUser.uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          setUserDoc(snap.data());
        } else {
          const base = {
            displayName: firebaseUser.displayName || "Grinder",
            exam: null,
            elo: 1200,
            streak: 0,
            lastStudyDate: null,
            createdAt: serverTimestamp(),
          };
          await setDoc(ref, base);
          setUserDoc(base);
        }
      } catch (err) {
        console.error(
          "Failed to load user doc, falling back to local only",
          err
        );
        // Fallback so UI still works even if Firestore is blocked/offline
        const base = {
          displayName: firebaseUser.displayName || "Grinder",
          exam: null,
          elo: 1200,
          streak: 0,
          lastStudyDate: null,
          createdAt: null,
        };
        setUserDoc(base);
      } finally {
        setLoadingUserDoc(false);
      }
    }

    if (firebaseUser?.uid) {
      load();
    }
  }, [firebaseUser]);

  // load today logs
  useEffect(() => {
    async function loadLogs() {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const logsRef = collection(db, "studyLogs");

        // simpler query: only filter by userId in Firestore
        const q = query(logsRef, where("userId", "==", firebaseUser.uid));

        const snap = await getDocs(q);
        const list = [];

        snap.forEach((d) => {
          const data = d.data();
          // filter by today's date on the client
          if (data.date === today) {
            list.push({ id: d.id, ...data });
          }
        });

        // sort by createdAt (newest first) on the client
        list.sort((a, b) => {
          const aTime = a.createdAt?.seconds || 0;
          const bTime = b.createdAt?.seconds || 0;
          return bTime - aTime;
        });

        setTodayLogs(list);
      } catch (err) {
        console.error("Failed to load study logs, using empty list", err);
        setTodayLogs([]);
      }
    }

    if (firebaseUser?.uid) {
      loadLogs();
    }
  }, [firebaseUser, refreshLogsToggle]);

  async function updateUserDoc(patch) {
    const ref = doc(db, "users", firebaseUser.uid);
    const newDoc = { ...(userDoc || {}), ...patch };
    setUserDoc(newDoc);
    await setDoc(ref, newDoc, { merge: true });
  }

  if (loadingUserDoc || !userDoc) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        Loading your arena…
      </div>
    );
  }

  const needsExam = !userDoc.exam;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50 flex flex-col pb-20">
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-400">Welcome back,</div>
          <div className="text-lg font-semibold">
            {userDoc.displayName || "Grinder"}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {userDoc.exam && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/40">
              {userDoc.exam} prep
            </span>
          )}
          <button
            onClick={() => signOut(auth)}
            className="text-[11px] px-2 py-1 rounded-full border border-slate-700 text-slate-300 hover:bg-slate-800/60"
          >
            Logout
          </button>
        </div>
      </div>

      <main className="flex-1 px-4 pb-4 space-y-3 overflow-y-auto">
        {!needsExam && (
          <HeaderStats elo={userDoc.elo || 1200} streak={userDoc.streak || 0} />
        )}

        {needsExam ? (
          <ExamPicker onPick={(exam) => updateUserDoc({ exam })} />
        ) : activeTab === "home" ? (
          <HomeTab
            userDoc={userDoc}
            onUserDocChange={updateUserDoc}
            todayLogs={todayLogs}
            onNeedRefreshLogs={() => setRefreshLogsToggle((x) => !x)}
          />
        ) : activeTab === "quiz" ? (
          <QuizTab userDoc={userDoc} onUserDocChange={updateUserDoc} />
        ) : (
          <ProfileTab userDoc={userDoc} />
        )}
      </main>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}

function HeaderStats({ elo, streak }) {
  return (
    <div className="grid grid-cols-3 gap-3 mb-1">
      <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
        <div className="text-[10px] uppercase tracking-[0.12em] text-slate-400">
          Elo Rating
        </div>
        <div className="mt-1 text-xl font-semibold">{Math.round(elo)}</div>
        <div className="mt-1 text-[11px] text-emerald-300">
          {elo >= 1300 ? "Elite grinder" : "Climbing…"}
        </div>
      </div>
      <div className="rounded-2xl bg-sky-500/10 border border-sky-500/40 p-3">
        <div className="text-[10px] uppercase tracking-[0.12em] text-sky-200">
          Streak
        </div>
        <div className="mt-1 text-xl font-semibold">{streak}d</div>
        <div className="mt-1 text-[11px] text-sky-100">
          Don&apos;t break it tonight
        </div>
      </div>
      <div className="rounded-2xl bg-gradient-to-br from-emerald-500/20 to-sky-500/10 border border-emerald-400/40 p-3 flex flex-col justify-between">
        <div className="text-[10px] uppercase tracking-[0.12em] text-emerald-200">
          Vibe Check
        </div>
        <div className="mt-1 text-base font-medium">
          Just study <span className="text-emerald-300">1 more hour</span>
        </div>
      </div>
    </div>
  );
}

function ExamPicker({ onPick }) {
  return (
    <div className="mt-2 rounded-3xl bg-white/5 border border-white/10 p-4">
      <h2 className="text-base font-semibold">Choose your exam</h2>
      <p className="text-xs text-slate-300 mt-1">
        We&apos;ll tune the vibe around this. You can change later.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {EXAMS.map((exam) => (
          <button
            key={exam}
            onClick={() => onPick(exam)}
            className="py-2 rounded-2xl bg-slate-900/70 border border-slate-700 text-sm hover:border-sky-400 hover:bg-sky-500/10 transition flex items-center justify-center gap-1"
          >
            <span>{exam}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function HomeTab({ userDoc, onUserDocChange, todayLogs, onNeedRefreshLogs }) {
  const [hours, setHours] = useState("");
  const [what, setWhat] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleAddLog(e) {
    e.preventDefault();
    const h = parseFloat(hours || "0");
    if (!what.trim() || h <= 0) return;
    try {
      setSaving(true);
      const today = new Date().toISOString().slice(0, 10);

      await addDoc(collection(db, "studyLogs"), {
        userId: auth.currentUser.uid,
        date: today,
        hours: h,
        what: what.trim(),
        createdAt: serverTimestamp(),
      });

      // Streak logic
      let streak = userDoc.streak || 0;
      const lastDate = userDoc.lastStudyDate;
      if (!lastDate) {
        streak = 1;
      } else {
        const diff = dayDiff(lastDate, today);
        if (diff === 0) {
          // same day, no change
        } else if (diff === 1) {
          streak += 1;
        } else if (diff > 1) {
          streak = 1;
        }
      }

      await onUserDocChange({
        streak,
        lastStudyDate: today,
      });

      setHours("");
      setWhat("");
      onNeedRefreshLogs();
    } catch (err) {
      console.error(err);
      alert("Failed to save study log");
    } finally {
      setSaving(false);
    }
  }

  const totalHoursToday = todayLogs.reduce(
    (sum, log) => sum + (log.hours || 0),
    0
  );

  return (
    <>
      <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-base font-semibold">Today&apos;s Study</h2>
            <p className="text-xs text-slate-300">
              Log even 15 min. Consistency &gt; motivation.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Today</div>
            <div className="text-lg font-semibold">
              {totalHoursToday.toFixed(1)}h
            </div>
          </div>
        </div>
        <form onSubmit={handleAddLog} className="space-y-2 mt-1 text-sm">
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-[11px] text-slate-300 mb-1">
                Hours
              </label>
              <input
                type="number"
                min="0"
                step="0.25"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="e.g. 2.5"
                className="w-full rounded-2xl bg-slate-900/80 border border-slate-700 px-3 py-1.5 text-sm outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex-[2]">
              <label className="block text-[11px] text-slate-300 mb-1">
                What did you study?
              </label>
              <input
                value={what}
                onChange={(e) => setWhat(e.target.value)}
                placeholder="Arrays + PnC + 20 QA"
                className="w-full rounded-2xl bg-slate-900/80 border border-slate-700 px-3 py-1.5 text-sm outline-none focus:border-sky-400"
              />
            </div>
          </div>
          <button
            disabled={saving}
            className="w-full mt-1 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 text-sm font-medium py-2 hover:from-sky-400 hover:to-indigo-400 transition flex items-center justify-center gap-2"
          >
            <span>Save today&apos;s grind</span>
            {saving && (
              <span className="animate-spin border border-slate-100 border-t-transparent rounded-full h-3 w-3" />
            )}
          </button>
        </form>

        <div className="mt-3 max-h-40 overflow-y-auto space-y-1">
          {todayLogs.length === 0 ? (
            <p className="text-[11px] text-slate-400">
              No logs yet. Add at least one small session and keep the streak
              alive.
            </p>
          ) : (
            todayLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between text-xs bg-slate-900/60 border border-slate-800 rounded-2xl px-3 py-1.5"
              >
                <div className="pr-2">
                  <div className="font-medium text-slate-100">{log.hours}h</div>
                  <div className="text-[11px] text-slate-300">{log.what}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}

function QuizTab({ userDoc, onUserDocChange }) {
  const [difficulty, setDifficulty] = useState("medium");
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [remaining, setRemaining] = useState(0);
  const [timerId, setTimerId] = useState(null);
  const [finished, setFinished] = useState(false);

  const inQuiz = questions.length > 0 && !finished;

  useEffect(() => {
    if (!inQuiz) return;
    if (remaining <= 0) {
      handleFinish(true);
      return;
    }
    const id = setTimeout(() => {
      setRemaining((s) => s - 1);
    }, 1000);
    setTimerId(id);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, inQuiz]);

  function decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.documentElement.textContent || "";
  }

  async function startQuiz() {
    try {
      setLoading(true);
      setFinished(false);
      setQuestions([]);
      setAnswers([]);
      setIdx(0);

      // Open Trivia DB: 5 questions, chosen difficulty, multiple choice
      const res = await axios.get(`https://opentdb.com/api.php`, {
        params: {
          amount: 5,
          difficulty,
          type: "multiple",
        },
      });

      const data = res.data;
      const qs = (data.results || []).map((q) => {
        const incorrect = q.incorrect_answers.map(decodeHtml);
        const correct = decodeHtml(q.correct_answer);
        const all = shuffleArray([...incorrect, correct]);
        const correctIndex = all.indexOf(correct);
        return {
          question: decodeHtml(q.question),
          options: all,
          correctIndex,
        };
      });

      if (!qs.length) {
        alert("No questions received from API. Try again.");
        return;
      }

      setQuestions(qs);
      setIdx(0);
      setAnswers(Array(qs.length).fill(null));
      const baseTime =
        difficulty === "easy" ? 90 : difficulty === "hard" ? 45 : 60;
      setRemaining(baseTime);
    } catch (err) {
      console.error(err);
      alert("Failed to fetch questions");
    } finally {
      setLoading(false);
    }
  }

  function selectOption(optionIdx) {
    setAnswers((prev) => {
      const copy = [...prev];
      copy[idx] = optionIdx;
      return copy;
    });
  }

  function nextQuestion() {
    if (idx === questions.length - 1) {
      handleFinish(false);
    } else {
      setIdx((i) => i + 1);
    }
  }

  function handleFinish(auto) {
    setFinished(true);
    if (timerId) {
      clearTimeout(timerId);
    }
    // calculate score
    let correct = 0;
    questions.forEach((q, i) => {
      if (answers[i] === q.correctIndex) correct += 1;
    });
    const percent = (correct / questions.length) * 100;

    let delta = 0;
    if (percent >= 70) delta = 15;
    else if (percent >= 40) delta = 0;
    else delta = -10;

    const newElo = (userDoc.elo || 1200) + delta;
    onUserDocChange({ elo: newElo });

    alert(
      `You scored ${correct}/${questions.length} (${percent.toFixed(
        0
      )}%). Elo change: ${
        delta >= 0 ? "+" + delta : delta
      }. New Elo: ${Math.round(newElo)}`
    );
  }

  function resetQuiz() {
    setQuestions([]);
    setAnswers([]);
    setIdx(0);
    setRemaining(0);
    setFinished(false);
    if (timerId) clearTimeout(timerId);
  }

  const current = questions[idx];

  return (
    <div className="rounded-3xl bg-white/5 border border-white/10 p-4 mt-2">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-base font-semibold">Quick Test</h2>
          <p className="text-xs text-slate-300">
            5 questions. Time bound. Elo reacts instantly.
          </p>
        </div>
        {inQuiz && (
          <div className="text-xs px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40">
            {remaining}s left
          </div>
        )}
      </div>

      {!inQuiz && !finished && (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">
              Difficulty
            </label>
            <div className="flex gap-2">
              {["easy", "medium", "hard"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`flex-1 py-2 rounded-2xl border text-xs ${
                    difficulty === d
                      ? "bg-sky-500 text-white border-sky-500"
                      : "bg-slate-900/70 text-slate-200 border-slate-700"
                  }`}
                >
                  {d === "easy"
                    ? "Easy warmup"
                    : d === "medium"
                    ? "Medium grind"
                    : "Hardcore mode"}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={startQuiz}
            disabled={loading}
            className="w-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 text-sm font-medium py-2.5 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>Start 5-question test</span>
            {loading && (
              <span className="animate-spin border border-white border-t-transparent rounded-full h-3 w-3" />
            )}
          </button>
          <p className="text-[11px] text-slate-400">
            Questions from Open Trivia DB. Later you plug exam-specific APIs /
            custom banks.
          </p>
        </div>
      )}

      {inQuiz && current && (
        <div className="mt-2 space-y-3">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>
              Q{idx + 1}/{questions.length}
            </span>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3">
            <div className="text-sm font-medium leading-snug">
              {current.question}
            </div>
          </div>
          <div className="space-y-1">
            {current.options.map((opt, i) => {
              const selected = answers[idx] === i;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => selectOption(i)}
                  className={`w-full text-left text-xs px-3 py-2 rounded-2xl border transition ${
                    selected
                      ? "bg-sky-500/20 border-sky-400 text-sky-50"
                      : "bg-slate-900/70 border-slate-800 text-slate-200"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={nextQuestion}
              className="flex-1 rounded-full bg-sky-500 text-xs font-medium py-2"
            >
              {idx === questions.length - 1 ? "Finish" : "Next"}
            </button>
            <button
              type="button"
              onClick={resetQuiz}
              className="px-3 rounded-full border border-slate-700 text-[11px] text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {finished && (
        <div className="mt-3 text-xs text-slate-300">
          <p>Nice run. Check the alert for your Elo change.</p>
          <button
            type="button"
            onClick={resetQuiz}
            className="mt-2 px-3 py-1.5 rounded-full border border-slate-700"
          >
            Back to setup
          </button>
        </div>
      )}
    </div>
  );
}

function ProfileTab({ userDoc }) {
  return (
    <div className="mt-2 rounded-3xl bg-white/5 border border-white/10 p-4 space-y-3">
      <h2 className="text-base font-semibold">Profile</h2>
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-sky-400 to-indigo-500 flex items-center justify-center text-xl">
          ⚡
        </div>
        <div>
          <div className="text-sm font-medium">
            {userDoc.displayName || "Grinder"}
          </div>
          <div className="text-[11px] text-slate-400">
            {userDoc.exam || "Exam not set"}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Elo</div>
          <div className="text-lg font-semibold">
            {Math.round(userDoc.elo || 1200)}
          </div>
        </div>
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Streak</div>
          <div className="text-lg font-semibold">{userDoc.streak || 0}d</div>
        </div>
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Last studied</div>
          <div className="text-[11px]">{userDoc.lastStudyDate || "—"}</div>
        </div>
      </div>
      <p className="text-[11px] text-slate-400">
        Future ideas: followers, 1v1 challenges, QoD leaderboard, exam wise
        rooms, etc. This is the core grind prototype.
      </p>
    </div>
  );
}

function BottomNav({ activeTab, setActiveTab }) {
  const tabs = [
    { id: "home", label: "Home", icon: "🏠" },
    { id: "quiz", label: "Quiz", icon: "🧠" },
    { id: "profile", label: "Profile", icon: "👤" },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 pb-3 pt-1 px-4 bg-gradient-to-t from-slate-950 via-slate-950/95 to-slate-950/40 border-t border-slate-800">
      <div className="max-w-md mx-auto flex items-center justify-between gap-2">
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-2xl text-[11px] ${
                active
                  ? "bg-sky-500/20 text-sky-300 border border-sky-500/70"
                  : "text-slate-400 border border-transparent"
              }`}
            >
              <span className="text-lg">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// helpers
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function dayDiff(a, b) {
  const d1 = new Date(a);
  const d2 = new Date(b);
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

export default App;

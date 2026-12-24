import { useEffect, useMemo, useRef, useState } from "react";
import { playBase64Wav, roastVoice, submitTask, submitVoice, voiceBlobSupported } from "./api";
import { CardView } from "./components/CardView";
import { Mascot } from "./components/Mascot";
import { FocusTimer } from "./components/Timer";
import {
  computeScore,
  makeCard,
  stateName,
  tierFromScore,
  type Card,
  type Character,
  type Progress,
  type TaskResponse,
  type Tier,
} from "./types";

type Tab = "lockin" | "cards" | "stats";

const STORAGE_KEY = "lockin_progress_v1";
const DEFAULT_BUBBLE: Record<Tier, string> = {
  bad: "Bro… we need to talk about your screen time. Name the task and lock in.",
  mid: "Aesthetic planning again? Cute. Say the task and lock in for real.",
  good: "Okay LOCKED IN. Streak's alive — drop the next task and keep cooking.",
};

function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Progress;
      if (typeof p.aura === "number" && typeof p.streak === "number" && Array.isArray(p.cards)) return p;
    }
  } catch {
    /* corrupted storage -> fresh */
  }
  const fresh: Progress = { aura: 0, streak: 0, sessions: 0, cards: [] };
  // Optional demo seed for collection screenshots: ?seed=1
  if (new URLSearchParams(window.location.search).get("seed") === "1") {
    const sample = (name: string, tier: Tier, character: Character, rarity: Card["rarity"], hp: number, type: string, moves: string[]) => ({
      id: `${name}-${character}`,
      name,
      character,
      tier,
      rarity,
      hp,
      type,
      moves,
      earnedAt: Date.now(),
    });
    fresh.aura = 185;
    fresh.streak = 3;
    fresh.sessions = 4;
    fresh.cards = [
      sample("Cooked Bot", "bad", "male", "Common", 30, "Chaos", ["Larp Callout", "Doomscroll Detector", "Reality Check"]),
      sample("Performative Girlie", "mid", "female", "Rare", 55, "Showbiz", ["Fake Busy", "Aesthetic Plan", "Coffee Boost"]),
      sample("Girl Boss", "good", "female", "Legendary", 100, "Focus", ["Deep Focus", "Aura Farm", "Lock In"]),
      sample("Locked In Bot", "good", "male", "Epic", 90, "Focus", ["Deep Focus", "Aura Farm", "Lock In"]),
    ];
  }
  return fresh;
}

function readInit() {
  const q = new URLSearchParams(window.location.search);
  const demo = q.get("demo");
  const urlChar = q.get("character");
  const character: Character = urlChar === "female" ? "female" : "male";
  const tabParam = q.get("tab");
  const init = {
    character,
    roastIntensity: 50,
    swearFilter: true,
    done: 0,
    delayed: 0,
    streak: 0,
    result: null as TaskResponse | null,
    tab: (tabParam === "cards" || tabParam === "stats" ? tabParam : "lockin") as Tab,
  };
  if (demo === "cooked") {
    init.delayed = 3;
    init.roastIntensity = 80;
    init.result = {
      roast: "Bro you've been 'about to start' for 3 hours. That's not planning, that's larping.",
      steps: ["Open your RAG notes and read one paragraph.", "Write one sentence on what an embedding stores.", "Set a 10-minute timer and review your notes."],
      first_step_done: "Cover one small section of it, then summarize it in 5 bullet notes",
      task_type: "summary",
      bot_state: stateName("bad", character),
      bot_tier: "bad",
      score: 0,
      source: "demo",
    };
  } else if (demo === "performative") {
    init.result = {
      roast: "You're doing busy-work around the task, not the task. I see you.",
      steps: ["Put the phone in another room.", "Open the task file and read the prompt once.", "Write the ugliest first draft and send it."],
      first_step_done: "Write a 5-sentence ugly first draft for it right now — no editing allowed",
      task_type: "draft",
      bot_state: stateName("mid", character),
      bot_tier: "mid",
      score: 50,
      source: "demo",
    };
  } else if (demo === "locked") {
    init.done = 5;
    init.streak = 3;
    init.result = {
      roast: "You are absolutely on fire today — streak blazing and zero larping! Keep that momentum going and own every win.",
      steps: ["Open your DBMS notes and read the chapter summary.", "Solve three practice problems from the textbook.", "Type your final answers into the assignment."],
      first_step_done: "Write a 5-sentence ugly first draft for it right now — no editing allowed",
      task_type: "draft",
      bot_state: stateName("good", character),
      bot_tier: "good",
      score: 100,
      source: "demo",
    };
  }
  return init;
}

function ShareRow({ text, onToast }: { text: string; onToast: (msg: string) => void }) {
  const enc = encodeURIComponent(text);
  const repo = encodeURIComponent("https://github.com/zain22972/lockin");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      onToast("Copied! Paste it anywhere 🫡");
    } catch {
      onToast("Copy blocked — long-press to copy manually");
    }
  }
  return (
    <div className="share-row">
      <button className="share-btn" onClick={copy}>
        📋 Copy
      </button>
      <a className="share-btn wa" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer">
        WhatsApp
      </a>
      <a className="share-btn x" href={`https://twitter.com/intent/tweet?text=${enc}`} target="_blank" rel="noreferrer">
        X
      </a>
      <a className="share-btn li" href={`https://www.linkedin.com/sharing/share-offsite/?url=${repo}`} target="_blank" rel="noreferrer">
        LinkedIn
      </a>
    </div>
  );
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-ctl">
        <button className="step-btn" onClick={() => onChange(Math.max(0, value - 1))} aria-label={`Decrease ${label}`}>
          −
        </button>
        <span className="step-val">{value}</span>
        <button className="step-btn" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const initRef = useRef(readInit());
  const init = initRef.current;

  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [character, setCharacter] = useState<Character>(init.character);
  const [roastIntensity, setRoastIntensity] = useState(init.roastIntensity);
  const [swearFilter, setSwearFilter] = useState(init.swearFilter);
  const [done, setDone] = useState(init.done);
  const [delayed, setDelayed] = useState(init.delayed);
  const [streak, setStreak] = useState(init.streak);
  const [result, setResult] = useState<TaskResponse | null>(init.result);
  const [tab, setTab] = useState<Tab>(init.tab);
  const [taskInput, setTaskInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<boolean[]>(() => Array(init.result?.steps.length ?? 0).fill(false));
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [earnedCard, setEarnedCard] = useState<Card | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [lastAuraGain, setLastAuraGain] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      /* storage full/blocked: ignore */
    }
  }, [progress]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const score = useMemo(() => computeScore(done, delayed, streak), [done, delayed, streak]);
  const tier: Tier = result ? result.bot_tier : tierFromScore(score);
  const stateLabel = stateName(tier, character);
  const bubbleText = result ? result.roast : DEFAULT_BUBBLE[tier];
  const intensityLabel = roastIntensity <= 33 ? "SOFT" : roastIntensity <= 66 ? "GEN Z" : "SAVAGE";

  function applyResult(res: TaskResponse) {
    setResult(res);
    setChecked(Array(res.steps.length).fill(false));
    setError(null);
    setTab("lockin");
  }

  async function runText() {
    const task = taskInput.trim();
    if (!task) {
      setError("Type the task you keep delaying first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await submitTask({
        task,
        roast_intensity: roastIntensity,
        swear_filter: swearFilter,
        character,
        tasks_done: done,
        tasks_delayed: delayed,
        streak,
      });
      applyResult(res);
      setTaskInput("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Backend unreachable — is it running on :8000?");
    } finally {
      setLoading(false);
    }
  }

  async function runVoice(blob: Blob) {
    setLoading(true);
    setError(null);
    try {
      const res = await submitVoice(blob, {
        roast_intensity: roastIntensity,
        swear_filter: swearFilter,
        character,
        tasks_done: done,
        tasks_delayed: delayed,
        streak,
      });
      applyResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Voice upload failed — try typing instead.");
    } finally {
      setLoading(false);
    }
  }

  async function toggleRecord() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!voiceBlobSupported()) {
      setError("Voice recording not supported in this browser — type your task instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        void runVoice(blob);
      };
      rec.start();
      setRecording(true);
      setError(null);
    } catch {
      setError("Mic blocked. Allow microphone access or just type your task.");
    }
  }

  async function playCoach() {
    if (playing) return;
    setPlaying(true);
    setError(null);
    try {
      const v = await roastVoice(result?.roast ?? bubbleText);
      await playBase64Wav(v.audio_base64);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not play coach voice.");
    } finally {
      setPlaying(false);
    }
  }

  function completeSession() {
    const source: TaskResponse =
      result ?? {
        roast: "",
        steps: [],
        first_step_done: "",
        task_type: "lockin",
        bot_state: stateLabel,
        bot_tier: tier,
        score,
        source: "local",
      };
    const nextStreak = progress.streak + 1;
    const gain = tier === "good" ? 40 : tier === "mid" ? 25 : 15;
    const card = makeCard({ ...source, bot_state: stateLabel, bot_tier: tier, score }, character, nextStreak);
    setProgress((p) => ({
      ...p,
      aura: p.aura + gain,
      streak: p.streak + 1,
      sessions: p.sessions + 1,
      cards: [card, ...p.cards],
    }));
    setDone((d) => d + 1);
    setStreak(nextStreak);
    setLastAuraGain(gain);
    setEarnedCard(card);
    setPackOpen(false);
  }

  function cardShareText(card: Card) {
    return `I just pulled a ${card.rarity} "${card.name}" card on LOCK IN 🔒 (${card.type} type · ${card.hp} HP). Stop larping. Lock in. #SarvamAI @SarvamAI @SarvamForDevs`;
  }

  function resultShareText() {
    const r = result;
    return r
      ? `LOCK IN Bot says: "${r.roast}" → ${r.steps.length} steps broken down, ${stateLabel} status (${score} score). Stop larping. Lock in. #SarvamAI @SarvamAI @SarvamForDevs`
      : `Stop larping. Lock in. ${stateLabel} · ${score} score on LOCK IN #SarvamAI @SarvamAI @SarvamForDevs`;
  }

  return (
    <div className="app">
      {/* ---------- TOP BAR ---------- */}
      <header className="topbar">
        <div className="brand">
          LOCK<span>IN</span>
        </div>
        <div className="top-stats">
          <span className="pill pill-aura" title="Aura points">
            ⚡ {progress.aura}
          </span>
          <span className="pill pill-streak" title="Streak">
            🔥 {progress.streak}
          </span>
        </div>
      </header>

      {/* ---------- TABS ---------- */}
      <nav className="tabs" role="tablist">
        {(["lockin", "cards", "stats"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={`tab ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t === "lockin" ? "🔒 Lock In" : t === "cards" ? `🃏 Cards${progress.cards.length ? ` (${progress.cards.length})` : ""}` : "📊 Stats"}
          </button>
        ))}
      </nav>

      {error && (
        <div className="error-banner" role="alert">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss error">
            ✕
          </button>
        </div>
      )}

      {/* ---------- LOCK IN TAB ---------- */}
      {tab === "lockin" && (
        <>
          <section className={`stage tier-${tier} char-${character}`}>
            <div className="state-badge">
              <span className={`tier-dot tier-dot-${tier}`} />
              {stateLabel} · {score} <small>/100</small>
            </div>
            <div className="mascot-wrap">
              <Mascot tier={tier} character={character} />
            </div>
            <div className={`bubble tier-${tier}`} aria-live="polite">
              {loading ? "Cooking your roast…" : bubbleText}
            </div>
            {result?.transcript && (
              <div className="heard">
                🎙 Heard: “{result.transcript}” <span className="src">{result.transcript_source}</span>
              </div>
            )}
          </section>

          {result && !loading && (
            <section className="panel result-panel">
              <div className="result-head">
                <h2 className="section-title">YOUR LOCK IN PLAN</h2>
                <button className="voice-btn" onClick={playCoach} disabled={playing}>
                  {playing ? "🔊 Playing…" : "▶ Play roast voice"}
                </button>
              </div>

              <ul className="steps">
                {result.steps.map((step, i) => (
                  <li key={i} className={checked[i] ? "step-done" : ""}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!checked[i]}
                        onChange={() =>
                          setChecked((prev) => prev.map((c, idx) => (idx === i ? !c : c)))
                        }
                      />
                      <span className="step-num">{i + 1}</span>
                      <span className="step-text">{step}</span>
                    </label>
                  </li>
                ))}
              </ul>

              <div className="first-step">
                <div className="first-step-label">FIRST STEP — DO THIS RIGHT NOW</div>
                <div className="first-step-text">{result.first_step_done}</div>
                <span className="task-type">task type: {result.task_type}</span>
              </div>

              <div className="source-line">
                powered by <b>{result.source}</b>
                {result.transcript_source ? ` + ${result.transcript_source}` : ""}
              </div>

              <ShareRow text={resultShareText()} onToast={setToast} />
            </section>
          )}

          <FocusTimer onDone={completeSession} />

          {/* task composer */}
          <section className="composer-wrap">
            <div className="composer-label">{recording ? "🎙 Listening… tap ■ to stop" : "Drop the task you keep delaying"}</div>
            <div className="composer">
              <input
                className="task-input"
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !loading) void runText();
                }}
                placeholder={recording ? "Listening to your voice…" : "e.g. study RAG embeddings, I keep scrolling"}
                disabled={loading}
                maxLength={500}
              />
              <button className="send-btn" onClick={() => void runText()} disabled={loading || !taskInput.trim()} aria-label="Lock in task">
                {loading && !recording ? "…" : "➤"}
              </button>
              <button
                className={`mic-btn ${recording ? "recording" : ""}`}
                onClick={() => void toggleRecord()}
                disabled={loading}
                aria-label={recording ? "Stop recording" : "Record voice task"}
              >
                {recording ? "■" : "🎙"}
              </button>
            </div>
          </section>

          {/* controls */}
          <section className="panel controls">
            <h2 className="section-title">TUNE YOUR BOT</h2>

            <div className="control-row">
              <span className="control-label">Character</span>
              <div className="segmented">
                <button className={character === "male" ? "seg active" : "seg"} onClick={() => setCharacter("male")}>
                  🧢 Male bot
                </button>
                <button className={character === "female" ? "seg active" : "seg"} onClick={() => setCharacter("female")}>
                  💅 Female bot
                </button>
              </div>
            </div>

            <div className="control-row">
              <span className="control-label">
                Roast level <b className="slider-val">{roastIntensity} · {intensityLabel}</b>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={roastIntensity}
                onChange={(e) => setRoastIntensity(Number(e.target.value))}
                className="slider"
                aria-label="Roast intensity 0 to 100"
              />
              <div className="slider-ends">
                <span>Soft</span>
                <span>Gen Z</span>
                <span>Savage</span>
              </div>
            </div>

            <div className="control-row toggle-row">
              <span className="control-label">
                Swear filter <b>{swearFilter ? "ON (clean)" : "OFF (spicy, still no hate)"}</b>
              </span>
              <button
                className={`toggle ${swearFilter ? "on" : ""}`}
                onClick={() => setSwearFilter((v) => !v)}
                role="switch"
                aria-checked={swearFilter}
                aria-label="Swear filter"
              >
                <span className="knob" />
              </button>
            </div>

            <div className="steppers">
              <Stepper label="✅ Done" value={done} onChange={setDone} />
              <Stepper label="📱 Delayed" value={delayed} onChange={setDelayed} />
              <Stepper label="🔥 Streak" value={streak} onChange={setStreak} />
            </div>
          </section>
        </>
      )}

      {/* ---------- CARDS TAB ---------- */}
      {tab === "cards" && (
        <section className="panel">
          <h2 className="section-title">CARD BINDER</h2>
          {progress.cards.length === 0 ? (
            <div className="empty-state">
              <div className="empty-emoji">🃏</div>
              <p>No cards yet.</p>
              <p className="muted">Finish a 25-min Lock In session and open a pack. Rarity climbs with your state.</p>
            </div>
          ) : (
            <div className="binder-grid">
              {progress.cards.map((c) => (
                <button
                  key={c.id}
                  className="binder-item"
                  onClick={() => {
                    setEarnedCard(c);
                    setPackOpen(true);
                  }}
                  aria-label={`View ${c.name} card`}
                >
                  <CardView card={c} small />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---------- STATS TAB ---------- */}
      {tab === "stats" && (
        <section className="panel">
          <h2 className="section-title">YOUR STATS</h2>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-num">⚡ {progress.aura}</span>
              <span className="stat-label">Aura</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🔥 {progress.streak}</span>
              <span className="stat-label">Streak</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🔒 {progress.sessions}</span>
              <span className="stat-label">Lock-ins done</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🃏 {progress.cards.length}</span>
              <span className="stat-label">Cards collected</span>
            </div>
          </div>

          <h3 className="sub-title">CURRENT STATE</h3>
          <div className={`current-state tier-${tier}`}>
            <Mascot tier={tier} character={character} className="mini-mascot" />
            <div>
              <div className="current-name">{stateLabel}</div>
              <div className="muted">score {score}/100 · character: {character}</div>
            </div>
          </div>

          <h3 className="sub-title">EVOLUTION PATH</h3>
          <div className="evolution-row">
            {(["bad", "mid", "good"] as Tier[]).map((t) => (
              <div key={t} className={`evo-item ${t === tier ? "current" : ""}`}>
                <Mascot tier={t} character={character} className="evo-mascot" />
                <span>{stateName(t, character)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------- PACK / CARD MODAL ---------- */}
      {earnedCard && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className={`pack-modal ${packOpen ? "opened" : ""}`}>
            {!packOpen ? (
              <div className="pack-sealed">
                <div className="pack-emoji">🎁</div>
                <h2 className="pack-title">SESSION LOCKED IN!</h2>
                <p className="pack-sub">
                  +{lastAuraGain} aura · streak {progress.streak} 🔥
                </p>
                <button className="btn btn-gold pack-open-btn" onClick={() => setPackOpen(true)}>
                  TAP TO OPEN PACK
                </button>
                <button className="btn btn-ghost" onClick={() => setEarnedCard(null)}>
                  Later
                </button>
              </div>
            ) : (
              <div className="pack-revealed">
                <div className={`pack-reveal rarity-${earnedCard.rarity.toLowerCase()}`}>
                  <CardView card={earnedCard} />
                </div>
                <div className={`pack-rarity-text rar-${earnedCard.rarity.toLowerCase()}`}>
                  {earnedCard.rarity.toUpperCase()} PULL!
                </div>
                <ShareRow text={cardShareText(earnedCard)} onToast={setToast} />
                <button
                  className="btn btn-neon"
                  onClick={() => {
                    setEarnedCard(null);
                    setPackOpen(false);
                  }}
                >
                  ADD TO BINDER ✓
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}

      <footer className="footer">
        LOCK IN · Stop larping. Lock in. · Sarvam 105B + Saaras + Bulbul
      </footer>
    </div>
  );
}

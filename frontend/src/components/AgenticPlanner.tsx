import { SourceBadge } from "./SourceBadge";
import { useRef, useState } from "react";
import { getSessionSarvamKey, streamAgentPlan, submitVoice, voiceBlobSupported } from "../api";
import { speechRecognitionCode } from "../lib/language";
import type { AgentPlanResponse, Character, Language, PlanCategory, RoastTier } from "../types";

interface AgenticPlannerProps {
  character: Character;
  language: Language;
  roastTier: RoastTier;
  botState: string;
  onLaunchPlan: (plan: AgentPlanResponse, autoStartTimer: boolean) => void;
  onToast: (msg: string) => void;
  serverMode?: string | null;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const CATEGORY_META: Record<PlanCategory, { icon: string; label: string }> = {
  cooking: { icon: "🍳", label: "COOKING PLAN" },
  study: { icon: "📚", label: "STUDY PLAN" },
  coding: { icon: "💻", label: "CODING SPRINT" },
  writing: { icon: "✍️", label: "WRITING PLAN" },
  fitness: { icon: "🏋️", label: "WORKOUT PLAN" },
  errand: { icon: "🧹", label: "ACTION PLAN" },
  general: { icon: "⚡", label: "LOCK IN PLAN" },
};

const EXAMPLE_GOALS = [
  { icon: "🍛", text: "Help me make a 35 min Hyderabadi chicken biryani cooking plan" },
  { icon: "🍜", text: "Make masala maggi with cheese and egg in 12 min" },
  { icon: "🥘", text: "Quick 20 min paneer dinner cooking plan" },
  { icon: "📚", text: "45 min RAG embeddings study plan" },
];

export function AgenticPlanner({
  character,
  language,
  roastTier,
  botState,
  onLaunchPlan,
  onToast,
  serverMode = null,
}: AgenticPlannerProps) {
  const [utterance, setUtterance] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<AgentPlanResponse | null>(null);
  const [prepChecked, setPrepChecked] = useState<boolean[]>([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRef = useRef<BrowserSpeechRecognition | null>(null);
  const spokenBufferRef = useRef<string>("");

  async function generatePlan(rawInput?: string) {
    const text = (rawInput ?? utterance).trim();
    if (text.length < 2) {
      setError("Tell the agent what you want to do — e.g. a cooking plan, study sprint, or workout.");
      return;
    }
    setLoading(true);
    setError(null);
    setUtterance(text);
    setStreamStatus(`🎙 Reading: “${text}”…`);

    // Progressive streaming state
    let partial: Partial<AgentPlanResponse> = {
      utterance: text,
      prep_items: [],
      steps: [],
      agent_actions: [],
    };

    try {
      const res = await streamAgentPlan(
        {
          utterance: text,
          character,
          language,
          roast_tier: roastTier,
          bot_state: botState,
        },
        {
          onStatus: (_stage, message) => {
            setStreamStatus(message);
          },
          onMeta: (meta) => {
            partial = { ...partial, ...meta, prep_items: [], steps: [] };
            setPlan({
              plan_id: meta.plan_id ?? "streaming",
              utterance: text,
              title: meta.title ?? text,
              category: meta.category ?? "general",
              agent_reply: meta.agent_reply ?? "",
              prep_label: meta.prep_label ?? "Prep Checklist",
              prep_items: [],
              steps: [],
              first_step_done: "",
              recommended_timer_minutes: meta.recommended_timer_minutes ?? 25,
              agent_actions: [],
              language,
              source: meta.source ?? "streaming",
            });
          },
          onPrep: (item) => {
            const nextPrep = [...(partial.prep_items ?? []), item];
            partial = { ...partial, prep_items: nextPrep };
            setPlan((prev) => (prev ? { ...prev, prep_items: nextPrep } : prev));
          },
          onStep: (step) => {
            const nextSteps = [...(partial.steps ?? []), step];
            partial = { ...partial, steps: nextSteps };
            setPlan((prev) => (prev ? { ...prev, steps: nextSteps } : prev));
          },
        },
      );
      setPlan(res);
      setPrepChecked(Array(res.prep_items.length).fill(false));
      setStreamStatus(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate agent plan.");
      setStreamStatus(null);
    } finally {
      setLoading(false);
    }
  }

  async function toggleVoicePlan() {
    if (recording) {
      if (speechRef.current) {
        speechRef.current.stop();
        return;
      }
      recorderRef.current?.stop();
      return;
    }

    const hasLiveSarvamKey = Boolean(getSessionSarvamKey());
    const SpeechCtor = getSpeechRecognitionCtor();

    // Use live streaming browser Web Speech API when no BYOK Sarvam key is set so the mic
    // ALWAYS transcribes what you actually say in real time instead of a mock placeholder.
    if (!hasLiveSarvamKey && SpeechCtor) {
      try {
        const recog = new SpeechCtor();
        recog.lang = speechRecognitionCode(language);
        recog.interimResults = true;
        recog.continuous = false;
        recog.maxAlternatives = 1;
        spokenBufferRef.current = "";
        speechRef.current = recog;

        recog.onresult = (ev) => {
          let full = "";
          for (let i = 0; i < ev.results.length; i += 1) {
            full += ev.results[i][0].transcript;
          }
          const clean = full.trim();
          spokenBufferRef.current = clean;
          if (clean) {
            setUtterance(clean);
            setStreamStatus(`🎙 Hearing live: “${clean}”`);
          }
        };

        recog.onerror = (ev) => {
          setRecording(false);
          speechRef.current = null;
          setStreamStatus(null);
          if (ev.error === "network" && voiceBlobSupported()) {
            recog.onend = null;
            void startSaarasRecording("🎙 Browser speech offline — switching to Sarvam Saaras STT… tap ■ when done.");
            return;
          }
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            setError("Microphone permission blocked — allow mic access or type your plan request.");
          } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
            setError(`Voice capture error (${ev.error || "unknown"}) — try again or type your request.`);
          }
        };

        recog.onend = () => {
          setRecording(false);
          speechRef.current = null;
          const finalText = spokenBufferRef.current.trim();
          if (finalText.length >= 2) {
            onToast(`🎙 Heard: “${clip(finalText)}”`);
            void generatePlan(finalText);
          } else {
            setStreamStatus(null);
          }
        };

        setError(null);
        setRecording(true);
        setStreamStatus("🎙 Listening live — speak your cooking or Lock In plan…");
        recog.start();
        return;
      } catch {
        speechRef.current = null;
      }
    }

    await startSaarasRecording("🎙 Recording for Sarvam Saaras… tap ■ when done.");
  }

  async function startSaarasRecording(statusMessage: string) {
    // Live Sarvam Saaras STT path (BYOK key, backend live .env key, or Web Speech fallback)
    if (!voiceBlobSupported()) {
      setError("Mic recording is not supported in this browser — type what you want to plan instead.");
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
        void (async () => {
          setLoading(true);
          setError(null);
          setStreamStatus("🎙 Transcribing via Sarvam Saaras STT…");
          try {
            const voiceRes = await submitVoice(blob, {
              roast_intensity: 50,
              swear_filter: roastTier === "clean",
              character,
              tasks_done: 0,
              tasks_delayed: 0,
              streak: 0,
              language,
              roast_tier: roastTier,
            });
            const spoken = (voiceRes.transcript || "").trim();
            if (!spoken) {
              setError("Could not hear words clearly — try speaking again or typing.");
              setStreamStatus(null);
              return;
            }
            onToast(`🎙 Agent heard: “${clip(spoken)}”`);
            await generatePlan(spoken);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Voice transcription failed.");
            setStreamStatus(null);
          } finally {
            setLoading(false);
          }
        })();
      };
      rec.start();
      setRecording(true);
      setError(null);
      setStreamStatus(statusMessage);
    } catch {
      setError("Microphone blocked — allow mic access or type your plan request.");
    }
  }

  function handleLaunch(autoStart: boolean) {
    if (!plan) return;
    onLaunchPlan(plan, autoStart);
    onToast(
      autoStart
        ? `🚀 Agent loaded “${plan.title}” and started your ${plan.recommended_timer_minutes}m timer!`
        : `📋 Plan loaded into your Lock In checklist!`,
    );
  }

  const meta = plan ? CATEGORY_META[plan.category] ?? CATEGORY_META.general : null;

  return (
    <section className="panel agentic-panel" data-testid="agentic-planner">
      <div className="agentic-head">
        <div>
          <span className="agentic-kicker">AGENTIC CO-PILOT · LIVE VOICE &amp; SSE STREAMING</span>
          <h2 className="section-title">TELL THE AGENT WHAT TO PLAN</h2>
        </div>
        <span className="agentic-badge">🤖 Live Stream · Cooking · Study</span>
      </div>

      <p className="muted agentic-desc">
        Speak or type anything — like <b>“make masala maggi with cheese and egg in 12 min”</b> or a{" "}
        <b>biryani cooking plan</b>. Your voice streams live, the agent builds ingredients/prep + 3 timed steps
        from your exact words, and starts your Focus Timer in one click.
      </p>

      <div className="agentic-input-row">
        <input
          type="text"
          className="agentic-input"
          data-testid="agentic-input"
          value={utterance}
          onChange={(e) => setUtterance(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !loading) void generatePlan();
          }}
          placeholder={
            recording
              ? "🎙 Listening live… tell me what you want to cook or lock in on"
              : "e.g. Make masala maggi with cheese and egg in 12 min"
          }
          disabled={loading}
          maxLength={300}
        />
        <button
          type="button"
          className={`mic-btn agentic-mic ${recording ? "recording" : ""}`}
          onClick={() => void toggleVoicePlan()}
          disabled={loading}
          aria-label={recording ? "Stop recording agent request" : "Speak to agent"}
          title="Live voice stream to agent"
        >
          {recording ? "■" : "🎙"}
        </button>
        <button
          type="button"
          className="btn btn-neon agentic-go-btn"
          onClick={() => void generatePlan()}
          disabled={loading || !utterance.trim()}
          data-testid="agentic-build-btn"
        >
          {loading ? "Streaming…" : "✨ Build Plan"}
        </button>
      </div>

      {streamStatus && (
        <div className="agentic-stream-bar" role="status" aria-live="polite" data-testid="agentic-stream-status">
          <span className="stream-dot" aria-hidden="true" />
          <span>{streamStatus}</span>
        </div>
      )}

      <div className="agentic-chips" aria-label="Example agentic goals">
        {EXAMPLE_GOALS.map((ex) => (
          <button
            key={ex.text}
            type="button"
            className="quick-task-chip"
            onClick={() => void generatePlan(ex.text)}
            disabled={loading}
          >
            {ex.icon} {ex.text}
          </button>
        ))}
      </div>

      {error && <p className="labs-error">⚠️ {error}</p>}

      {plan && meta && (
        <div className="agentic-plan-card" data-testid="agentic-plan-output">
          <div className="agentic-plan-top">
            <span className="agentic-cat-pill">
              {meta.icon} {meta.label} · {plan.recommended_timer_minutes} MIN
            </span>
            <SourceBadge source={plan.source} mode={serverMode} prefix="via" testId="agentic-source" />
          </div>

          <h3 className="agentic-plan-title">{plan.title}</h3>
          {plan.agent_reply && <p className="agentic-reply">“{plan.agent_reply}”</p>}

          <div className="agentic-columns">
            <div className="agentic-box">
              <div className="agentic-box-label">{plan.prep_label}</div>
              <ul className="agentic-prep-list">
                {plan.prep_items.map((item, idx) => (
                  <li key={idx} className={prepChecked[idx] ? "prep-done" : ""}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!prepChecked[idx]}
                        onChange={() =>
                          setPrepChecked((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                        }
                      />
                      <span>{item}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="agentic-box">
              <div className="agentic-box-label">3-Step Execution Plan</div>
              <ol className="agentic-step-list">
                {plan.steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
          </div>

          {plan.agent_actions.length > 0 && (
            <div className="agentic-tools-strip" aria-label="Agent actions to execute">
              <span className="agentic-tools-kicker">AGENT TOOLS READY:</span>
              {plan.agent_actions.map((act) => (
                <span key={act.tool} className="agentic-tool-chip">
                  ⚡ {act.label}
                </span>
              ))}
            </div>
          )}

          <div className="agentic-launch-row">
            <button
              type="button"
              className="btn btn-gold agentic-start-btn"
              onClick={() => handleLaunch(true)}
              disabled={loading || plan.steps.length === 0}
              data-testid="agentic-start-now"
            >
              🚀 Load Plan &amp; Start {plan.recommended_timer_minutes}m Timer Now
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => handleLaunch(false)}
              disabled={loading || plan.steps.length === 0}
              data-testid="agentic-load-only"
            >
              📋 Load Checklist Only
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Short single-line preview for toasts — the full text lives in the stage "Heard" row. */
function clip(text: string, max = 56): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}

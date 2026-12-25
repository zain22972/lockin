import { useRef, useState } from "react";
import { buildAgentPlan, submitVoice, voiceBlobSupported } from "../api";
import type { AgentPlanResponse, Character, Language, PlanCategory, RoastTier } from "../types";

interface AgenticPlannerProps {
  character: Character;
  language: Language;
  roastTier: RoastTier;
  botState: string;
  onLaunchPlan: (plan: AgentPlanResponse, autoStartTimer: boolean) => void;
  onToast: (msg: string) => void;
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
  { icon: "🥘", text: "Quick 20 min paneer dinner cooking plan" },
  { icon: "🍝", text: "25 min loaded pasta cooking plan" },
  { icon: "📚", text: "45 min RAG embeddings study plan" },
];

export function AgenticPlanner({
  character,
  language,
  roastTier,
  botState,
  onLaunchPlan,
  onToast,
}: AgenticPlannerProps) {
  const [utterance, setUtterance] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<AgentPlanResponse | null>(null);
  const [prepChecked, setPrepChecked] = useState<boolean[]>([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function generatePlan(rawInput?: string) {
    const text = (rawInput ?? utterance).trim();
    if (text.length < 2) {
      setError("Tell the agent what you want to do — e.g. a cooking plan, study sprint, or workout.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await buildAgentPlan({
        utterance: text,
        character,
        language,
        roast_tier: roastTier,
        bot_state: botState,
      });
      setPlan(res);
      setPrepChecked(Array(res.prep_items.length).fill(false));
      setUtterance(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate agent plan.");
    } finally {
      setLoading(false);
    }
  }

  async function toggleVoicePlan() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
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
          try {
            // Transcribe via Saaras ASR, then feed what the user said straight into the Agentic Planner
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
              return;
            }
            onToast(`🎙 Agent heard: “${spoken}”`);
            await generatePlan(spoken);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Voice transcription failed.");
          } finally {
            setLoading(false);
          }
        })();
      };
      rec.start();
      setRecording(true);
      setError(null);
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
          <span className="agentic-kicker">AGENTIC CO-PILOT · VOICE OR TEXT → INSTANT START</span>
          <h2 className="section-title">TELL THE AGENT WHAT TO PLAN</h2>
        </div>
        <span className="agentic-badge">🤖 Cooking · Study · Sprint</span>
      </div>

      <p className="muted agentic-desc">
        Speak or type anything — like a <b>cooking plan</b>, study session, or workout. The agent extracts
        ingredients/prep, builds 3 timed steps, picks the right timer, and starts your Lock In session for you.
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
              ? "🎙 Listening… tell me what you want to cook or lock in on"
              : "e.g. Help me make a 30 min chicken biryani cooking plan"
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
          title="Speak to agent"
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
          {loading ? "Planning…" : "✨ Build Plan"}
        </button>
      </div>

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
            <span className="agentic-src">via {plan.source}</span>
          </div>

          <h3 className="agentic-plan-title">{plan.title}</h3>
          <p className="agentic-reply">“{plan.agent_reply}”</p>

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

          <div className="agentic-tools-strip" aria-label="Agent actions to execute">
            <span className="agentic-tools-kicker">AGENT TOOLS READY:</span>
            {plan.agent_actions.map((act) => (
              <span key={act.tool} className="agentic-tool-chip">
                ⚡ {act.label}
              </span>
            ))}
          </div>

          <div className="agentic-launch-row">
            <button
              type="button"
              className="btn btn-gold agentic-start-btn"
              onClick={() => handleLaunch(true)}
              data-testid="agentic-start-now"
            >
              🚀 Load Plan &amp; Start {plan.recommended_timer_minutes}m Timer Now
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => handleLaunch(false)}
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

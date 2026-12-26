import { useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../lib/useDialogFocus";

export type TourTab = "home" | "lockin" | "squad" | "cards" | "labs" | "roasts" | "stats";

interface TourStep {
  badge: string;
  emoji: string;
  title: string;
  summary: string;
  bullets: string[];
  jumpTab?: TourTab;
  jumpLabel?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    badge: "STEP 1 OF 5 · WELCOME",
    emoji: "🔒",
    title: "Stop Larping. Lock In.",
    summary:
      "LOCK IN is your Gen Z Indian-language voice accountability & planning co-pilot — powered by 8 live Sarvam AI products across 7 languages.",
    bullets: [
      "Pick your coach language: Hyderabadi, Hinglish, Hindi, English, Kannada (ಕನ್ನಡ), Malayalam (മലയാളം), or Telugu (తెలుగు).",
      "Works instantly with zero setup — or drop your own Sarvam API key anytime inside 🎛 Customize.",
    ],
    jumpTab: "lockin",
    jumpLabel: "Open Lock In Workspace →",
  },
  {
    badge: "STEP 2 OF 5 · VOICE & AGENTIC PLANNER",
    emoji: "⚡",
    title: "Turn Any Goal Into Timed Steps",
    summary:
      "Type or speak any task you keep delaying — study chapters, coding bugs, or even a 35-min Hyderabadi chicken biryani.",
    bullets: [
      "Use the Agentic Co-Pilot to stream prep checklists + 3 timed steps live over SSE and auto-start your Focus Timer.",
      "Click 🌐 <Language> on any active plan to translate every step into your language via Sarvam Mayura.",
    ],
    jumpTab: "lockin",
    jumpLabel: "Try Agentic Planner →",
  },
  {
    badge: "STEP 3 OF 5 · DOCUMENT AI & DICTATE",
    emoji: "📄",
    title: "Upload Real Notes or Dictate Brain-Dumps",
    summary:
      "Head to 🧪 Labs to upload real PDF, DOCX, TXT, MD, CSV, or HTML study notes — or paste/record a messy voice brain-dump.",
    bullets: [
      "Document AI extracts your actual document content, translates it with Mayura, and builds Lock In steps from it.",
      "Sarvam Dictate strips filler words ('um', 'like', 'basically') and turns messy thoughts into a 1-click checklist.",
    ],
    jumpTab: "labs",
    jumpLabel: "Open Document AI & Labs →",
  },
  {
    badge: "STEP 4 OF 5 · SQUAD ROOMS & PRISM TEACH BACK",
    emoji: "👥",
    title: "Body-Double With Friends & Prove Mastery",
    summary:
      "Don't grind alone. Create a live Co-op Squad Room with a shareable code and let Mayura auto-translate squad nudges across languages.",
    bullets: [
      "Complete your checklist or timer with 2+ people in a room to unlock Series 2 Squad Cards.",
      "Pass 🧠 Teach Back — graded by Sarvam Prism (sarvam-prism) with calibrated Mastery % and Epic Card-Rarity Boosts.",
    ],
    jumpTab: "squad",
    jumpLabel: "Try Co-op Squad Rooms →",
  },
  {
    badge: "STEP 5 OF 5 · 30 CARDS & CUSTOMIZE",
    emoji: "🃏",
    title: "Collect 30 Holo Cards & Style Your Bot",
    summary:
      "Every completed session, checklist, check-in, and Teach Back boosts your Aura & Momentum and drops collectible Series 1 & 2 holo cards.",
    bullets: [
      "Open 🃏 Cards to claim your free Starter Pack and inspect all 30 cards in the Codex.",
      "Tap 🎛 Customize (top right) to switch languages, Male/Female bot, roast tier, wardrobe, or add a live Sarvam API key.",
    ],
    jumpTab: "cards",
    jumpLabel: "Open 30-Card Binder →",
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onJumpToTab: (tab: TourTab) => void;
  /** Opt-in: close the tour and auto-run a sample "Study RAG embeddings" Lock In so users see the loop. */
  onStartDemo?: () => void;
}

export function OnboardingTour({ open, onClose, onJumpToTab, onStartDemo }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [stepIdx, setStepIdx] = useState(0);

  useDialogFocus(open, panelRef, onClose);

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  function handleJump(tab: TourTab) {
    onJumpToTab(tab);
    onClose();
  }

  return (
    <div
      className="modal-backdrop tour-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="dialog tour-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        tabIndex={-1}
        data-testid="onboarding-tour"
      >
        <div className="tour-top-row">
          <span className="tour-step-badge">{step.badge}</span>
          <button
            type="button"
            className="tour-skip-link"
            onClick={onClose}
            data-testid="tour-skip"
          >
            Skip tour ✕
          </button>
        </div>

        <div className="tour-hero">
          <div className="tour-emoji" aria-hidden="true">
            {step.emoji}
          </div>
          <div>
            <h2 className="dialog-title tour-title" id="tour-title">
              {step.title}
            </h2>
            <p className="tour-summary">{step.summary}</p>
          </div>
        </div>

        <ul className="tour-bullets">
          {step.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>

        {step.jumpTab && step.jumpLabel && (
          <div className="tour-cta-row">
            <button
              type="button"
              className="btn btn-gold tour-jump-btn"
              onClick={() => handleJump(step.jumpTab!)}
              data-testid="tour-jump-btn"
            >
              {step.jumpLabel}
            </button>
            {isFirst && onStartDemo && (
              <button
                type="button"
                className="btn btn-neon tour-demo-btn"
                onClick={onStartDemo}
                data-testid="tour-start-demo"
              >
                ▶ Watch a 30-sec demo
              </button>
            )}
          </div>
        )}

        <div className="tour-dots" role="tablist" aria-label="Guide steps">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.badge}
              type="button"
              role="tab"
              aria-selected={idx === stepIdx}
              aria-label={`Step ${idx + 1}: ${s.title}`}
              className={`tour-dot ${idx === stepIdx ? "active" : ""}`}
              onClick={() => setStepIdx(idx)}
            />
          ))}
        </div>

        <div className="tour-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => (isFirst ? onClose() : setStepIdx((i) => Math.max(0, i - 1)))}
            data-testid="tour-back-or-skip"
          >
            {isFirst ? "Skip" : "← Back"}
          </button>
          <button
            type="button"
            className="btn btn-neon"
            onClick={() => (isLast ? onClose() : setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1)))}
            data-testid="tour-next"
          >
            {isLast ? "Let's Lock In 🚀" : "Next →"}
          </button>
        </div>
      </div>
    </div>
  );
}

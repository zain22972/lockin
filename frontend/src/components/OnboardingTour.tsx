import { useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../lib/useDialogFocus";

interface TourStep {
  badge: string;
  emoji: string;
  title: string;
  summary: string;
  detail: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    badge: "STEP 1 OF 3",
    emoji: "🎙️",
    title: "Speak your task",
    summary: "Say or type the thing you keep putting off.",
    detail: "A messy brain-dump is fine. LOCK IN turns it into a clear starting point.",
  },
  {
    badge: "STEP 2 OF 3",
    emoji: "⚡",
    title: "Bot roasts and plans",
    summary: "Your coach calls out the delay and breaks the task into steps.",
    detail: "Review the plan, check off progress, or adjust the steps to fit your day.",
  },
  {
    badge: "STEP 3 OF 3",
    emoji: "⏱️",
    title: "Timer and earn a card",
    summary: "Start a focus sprint, finish the session, and build your streak.",
    detail: "Completed sessions add Aura and can unlock collectible cards.",
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onTryIt: () => void;
}

export function OnboardingTour({ open, onClose, onTryIt }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [stepIdx, setStepIdx] = useState(0);

  useDialogFocus(open, panelRef, onClose);

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      className="modal-backdrop tour-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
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
        </div>

        <div className="tour-hero">
          <div className="tour-emoji" aria-hidden="true">
            {step.emoji}
          </div>
          <div>
            <h2 className="dialog-title tour-title" id="tour-title" data-testid="tour-step-title">
              {step.title}
            </h2>
            <p className="tour-summary">{step.summary}</p>
          </div>
        </div>

        <p className="tour-detail">{step.detail}</p>

        <div className="tour-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose} data-testid="tour-skip">
            Skip
          </button>
          <button
            type="button"
            className="btn btn-neon"
            onClick={() => (isLast ? onTryIt() : setStepIdx((index) => index + 1))}
            data-testid="tour-next"
          >
            {isLast ? "Try it" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

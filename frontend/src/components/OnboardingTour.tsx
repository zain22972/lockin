import { useEffect, useRef, useState } from "react";
import type { BotCustomization } from "../lib/config";
import type { Language } from "../lib/language";
import { onboardingCopy } from "../lib/onboarding";
import { useDialogFocus } from "../lib/useDialogFocus";
import type { Character, Tier } from "../types";
import { Icon } from "./icons";
import { Mascot } from "./Mascot";

interface Props {
  open: boolean;
  language: Language;
  character: Character;
  tier: Tier;
  customization: BotCustomization;
  onSkip: () => void;
  onTryIt: () => void;
}

/**
 * First-visit guide: three compact steps in one dialog. It never calls the API or starts a
 * timer; "Try it" only hands the sample task to the Home composer.
 */
export function OnboardingTour({ open, language, character, tier, customization, onSkip, onTryIt }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const copy = onboardingCopy(language);

  useDialogFocus(open, panelRef, onSkip);

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.classList.add("modal-scroll-lock");
    root.style.overflow = "hidden";
    return () => {
      root.classList.remove("modal-scroll-lock");
      root.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const step = copy.steps[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === copy.steps.length - 1;

  return (
    <div className="modal-backdrop onboarding-backdrop" data-testid="onboarding-backdrop">
      <div
        ref={panelRef}
        className="dialog onboarding-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        aria-describedby="onboarding-body"
        tabIndex={-1}
        data-testid="onboarding-tour"
        data-step={stepIdx + 1}
        data-language={language}
      >
        <div className="onboarding-top">
          <div className="onboarding-dots" role="progressbar" aria-label={copy.dotsLabel} aria-valuemin={1} aria-valuemax={3} aria-valuenow={stepIdx + 1}>
            {copy.steps.map((_, idx) => (
              <span key={idx} className={`onboarding-dot ${idx === stepIdx ? "active" : ""} ${idx < stepIdx ? "done" : ""}`} aria-hidden="true" />
            ))}
            <span className="onboarding-count">{stepIdx + 1}/3</span>
          </div>
          <div className="onboarding-top-actions">
            <button type="button" className="onboarding-skip" onClick={onSkip} data-testid="tour-skip">
              {copy.skip}
            </button>
            <button type="button" className="onboarding-close" onClick={onSkip} aria-label={copy.close} data-testid="tour-close">
              <Icon name="close" size={20} />
            </button>
          </div>
        </div>

        <div className="onboarding-mascot" aria-hidden="true">
          <Mascot tier={tier} character={character} customization={customization} animation="idle" className="mascot onboarding-mascot-svg" />
        </div>

        <div className="onboarding-copy" lang={copy.lang}>
          <h2 id="onboarding-title" className="onboarding-title" data-testid="onboarding-title">
            {step.title}
          </h2>
          <p id="onboarding-body" className="onboarding-body" data-testid="onboarding-body">
            {step.body}
          </p>
        </div>

        <div className="onboarding-footer">
          <button
            type="button"
            className="btn btn-ghost onboarding-back"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={isFirst}
            data-testid="tour-back"
          >
            {copy.back}
          </button>
          <button
            type="button"
            className="btn btn-neon onboarding-next"
            onClick={() => (isLast ? onTryIt() : setStepIdx((i) => Math.min(copy.steps.length - 1, i + 1)))}
            data-testid="tour-next"
          >
            {isLast ? copy.tryIt : copy.next}
          </button>
        </div>
      </div>
    </div>
  );
}

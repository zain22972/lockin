import { useEffect, useRef } from "react";
import { CHALLENGE_EXPIRED_MESSAGE, challengeRemainingLabel, type UrlChallenge } from "../lib/challenge";
import { useDialogFocus } from "../lib/useDialogFocus";
import { Icon } from "./icons";

interface Props {
  challenge: UrlChallenge;
  now: number;
  onAccept: () => void;
  onStartOwn: () => void;
}

/**
 * Challenge-first gate. A visitor arriving from a challenge link sees this before Home or
 * onboarding. Broken/expired links get one clear message and a fresh-start action.
 */
export function ChallengeGate({ challenge, now, onAccept, onStartOwn }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(true, panelRef, onStartOwn);

  useEffect(() => {
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.classList.add("modal-scroll-lock");
    root.style.overflow = "hidden";
    return () => {
      root.classList.remove("modal-scroll-lock");
      root.style.overflow = prevOverflow;
    };
  }, []);

  const valid = challenge.kind === "valid";
  const expiredNow = valid && challenge.expiresAt !== null && challenge.expiresAt <= now;

  return (
    <div className="modal-backdrop challenge-gate-backdrop" data-testid="challenge-gate">
      <div
        ref={panelRef}
        className={`dialog challenge-gate ${!valid || expiredNow ? "is-expired" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-gate-title"
        aria-describedby="challenge-gate-body"
        tabIndex={-1}
      >
        <div className="challenge-gate-icon" aria-hidden="true">
          <Icon name={!valid || expiredNow ? "clock" : "challenge"} size={30} />
        </div>

        {!valid || expiredNow ? (
          <>
            <h2 id="challenge-gate-title" className="challenge-gate-title">
              Challenge unavailable
            </h2>
            <p id="challenge-gate-body" className="challenge-gate-body" data-testid="challenge-expired-message">
              {CHALLENGE_EXPIRED_MESSAGE}
            </p>
            <div className="challenge-gate-actions">
              <button type="button" className="btn btn-neon" onClick={onStartOwn} data-testid="start-own-challenge">
                Start your own
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="challenge-gate-kicker" data-testid="challenge-banner">
              CHALLENGE · ROOM {challenge.code ?? "FRIEND"}
            </div>
            <h2 id="challenge-gate-title" className="challenge-gate-title">
              {challenge.from} challenged you
            </h2>
            <p id="challenge-gate-body" className="challenge-gate-body">
              {challenge.legacyTask ? (
                <>
                  Lock in on <b>“{challenge.legacyTask}”</b> and beat their focus.
                </>
              ) : (
                <>
                  Beat <b>{challenge.score}/100</b> before this challenge expires.
                </>
              )}
            </p>
            {challenge.expiresAt !== null && (
              <span className="challenge-gate-expiry">
                <Icon name="clock" size={16} /> {challengeRemainingLabel(challenge.expiresAt, now)}
              </span>
            )}
            <div className="challenge-gate-actions">
              <button type="button" className="btn btn-neon" onClick={onAccept} data-testid="accept-challenge">
                Accept challenge
              </button>
              <button type="button" className="btn btn-ghost" onClick={onStartOwn} data-testid="decline-challenge">
                Start my own
              </button>
            </div>
            <p className="challenge-gate-fineprint">No private task text is shared. Accepting opens Home.</p>
          </>
        )}
      </div>
    </div>
  );
}

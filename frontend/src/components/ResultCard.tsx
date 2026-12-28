import { useState } from "react";
import { Icon } from "./icons";
import { buildChallengeShareText, copyToClipboard, linkedinShareUrl, whatsappShareUrl, xShareUrl } from "../lib/share";

interface Props {
  tier: "bad" | "mid" | "good";
  stateLabel: string;
  aura: number;
  auraGain: number;
  streak: number;
  score: number;
  roast: string;
  appUrl: string;
  shareText: string;
  challengeCode: string;
  challengeExpiresAt: number;
  challengeUrl: string;
  challengeFrom: string;
  challengeOutcome?: "won" | "lost" | "none";
  challengeTarget?: number | null;
  onToast: (message: string) => void;
}

export function ResultCard({
  tier,
  stateLabel,
  aura,
  auraGain,
  streak,
  score,
  roast,
  appUrl,
  shareText,
  challengeCode,
  challengeExpiresAt,
  challengeUrl,
  challengeFrom,
  challengeOutcome = "none",
  challengeTarget = null,
  onToast,
}: Props) {
  const [showChallenge, setShowChallenge] = useState(false);
  const challengeText = buildChallengeShareText({ code: challengeCode, score, url: challengeUrl, from: challengeFrom });
  const days = Math.max(1, Math.ceil((challengeExpiresAt - Date.now()) / 86_400_000));

  async function copyResult() {
    const ok = await copyToClipboard(shareText);
    onToast(ok ? "Result copied — paste it anywhere" : "Copy blocked — long-press the result text");
  }

  async function copyChallenge() {
    setShowChallenge(true);
    const ok = await copyToClipboard(challengeText);
    onToast(ok ? `Challenge link copied — room ${challengeCode}` : `Challenge link ready — room ${challengeCode}`);
  }

  return (
    <section className={`result-card tier-${tier}`} data-testid="result-card" aria-labelledby="result-card-title">
      <div className="result-card-top">
        <div>
          <div className="result-kicker">SESSION COMPLETE · LOCKED IN</div>
          <h2 id="result-card-title" className="result-title">
            {stateLabel}
          </h2>
        </div>
        <div className="result-score" aria-label={`Score ${score} out of 100`}>
          <b>{score}</b>
          <span>/100</span>
        </div>
      </div>

      {challengeOutcome !== "none" && challengeTarget !== null && (
        <div className={`result-challenge-outcome ${challengeOutcome}`} data-testid="challenge-outcome">
          {challengeOutcome === "won"
            ? `Challenge cleared — you beat ${challengeTarget}.`
            : `So close — ${challengeTarget} was the target. Run it back.`}
        </div>
      )}

      <div className="result-stats">
        <div className="result-stat">
          <span className="result-stat-icon" aria-hidden="true">
            <Icon name="spark" size={18} />
          </span>
          <b>{aura}</b>
          <small>Aura{auraGain > 0 ? ` · +${auraGain}` : ""}</small>
        </div>
        <div className="result-stat">
          <span className="result-stat-icon" aria-hidden="true">
            <Icon name="flame" size={18} />
          </span>
          <b>{streak}</b>
          <small>Streak</small>
        </div>
        <div className="result-stat result-stat-wide">
          <span className="result-stat-icon" aria-hidden="true">
            <Icon name="bolt" size={18} />
          </span>
          <b>{stateLabel}</b>
          <small>Bot state</small>
        </div>
      </div>

      <blockquote className="result-roast">{roast}</blockquote>

      <a className="result-app-link" href={appUrl} data-testid="result-app-link">
        {appUrl.replace(/^https?:\/\//, "")}
      </a>

      <div className="result-share-row" data-testid="result-share-row">
        <a
          className="share-btn wa"
          href={whatsappShareUrl(shareText)}
          target="_blank"
          rel="noreferrer"
          data-testid="share-whatsapp"
        >
          <Icon name="whatsapp" size={18} /> WhatsApp
        </a>
        <a
          className="share-btn x"
          href={xShareUrl(shareText)}
          target="_blank"
          rel="noreferrer"
          data-testid="share-x"
        >
          <Icon name="x" size={18} /> X
        </a>
        <button className="share-btn" type="button" onClick={() => void copyResult()} data-testid="share-copy">
          <Icon name="copy" size={18} /> Copy
        </button>
      </div>

      <details className="share-secondary">
        <summary>More sharing options</summary>
        <div className="share-secondary-row">
          <a className="share-btn li" href={linkedinShareUrl(appUrl)} target="_blank" rel="noreferrer">
            <Icon name="linkedin" size={18} /> LinkedIn
          </a>
        </div>
      </details>

      <div className="challenge-box">
        <div className="challenge-box-head">
          <span>
            <b>Challenge a friend</b>
            <small>
              Room <code data-testid="challenge-code">{challengeCode}</code> · expires in {days} day{days === 1 ? "" : "s"}
            </small>
          </span>
          <button
            type="button"
            className="btn btn-pink challenge-share-btn"
            onClick={() => void copyChallenge()}
            data-testid="challenge-share"
          >
            <Icon name="challenge" size={18} /> Challenge a friend
          </button>
        </div>
        {showChallenge && (
          <div className="challenge-link-row" data-testid="challenge-link-panel">
            <input readOnly value={challengeUrl} aria-label="Challenge link" onFocus={(e) => e.currentTarget.select()} />
            <a
              className="share-btn wa"
              href={whatsappShareUrl(challengeText)}
              target="_blank"
              rel="noreferrer"
              data-testid="challenge-whatsapp"
            >
              WhatsApp
            </a>
            <a
              className="share-btn x"
              href={xShareUrl(challengeText)}
              target="_blank"
              rel="noreferrer"
              data-testid="challenge-x"
            >
              X
            </a>
          </div>
        )}
        <p className="challenge-fineprint">
          {challengeOutcome === "none"
            ? "URL challenge only: your friend sees the score, room code and expiry — never your private task."
            : "Share the room code and link. No private task text is included."}
        </p>
      </div>
    </section>
  );
}

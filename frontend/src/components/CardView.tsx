import { useState, type MouseEvent } from "react";
import { CATALOG_SIZE, findCatalogTemplate } from "../lib/cards";
import type { Card } from "../types";
import { Mascot } from "./Mascot";

const RARITY_LABEL: Record<Card["rarity"], string> = {
  Common: "COMMON",
  Rare: "RARE",
  Epic: "EPIC",
  Legendary: "LEGENDARY",
};

const EVO_STEPS: ReadonlyArray<{ tier: Card["tier"]; label: string }> = [
  { tier: "bad", label: "Cooked" },
  { tier: "mid", label: "Performative" },
  { tier: "good", label: "Locked In" },
];

interface CardViewProps {
  card: Card;
  small?: boolean;
  /** Render as an unowned silhouette in the Series 1 Codex. */
  locked?: boolean;
  /** Optional duplicate count badge (e.g. x2) when shown in the Codex. */
  ownedCount?: number;
  /** Enable subtle pointer-driven 3D tilt (used in full-size inspector modal). */
  interactive?: boolean;
}

export function CardView({
  card,
  small = false,
  locked = false,
  ownedCount,
  interactive = false,
}: CardViewProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const tpl = findCatalogTemplate(card);
  const seriesNum = card.seriesNumber ?? tpl?.seriesNumber;
  const series = card.series ?? tpl?.series ?? 1;
  const emblem = card.emblem ?? tpl?.emblem;
  const tagline = card.tagline ?? tpl?.tagline;
  const unlockHint = card.unlockHint ?? tpl?.unlockHint;
  const serialLabel = seriesNum ? `S${series} #${String(seriesNum).padStart(2, "0")}/${CATALOG_SIZE}` : `S${series}`;

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (!interactive || locked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 12,
      ry: (px - 0.5) * 14,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  }

  function handleLeave() {
    if (!interactive) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  }

  const cardStyle = interactive
    ? ({
        transform: `perspective(720px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        "--glare-x": `${tilt.gx}%`,
        "--glare-y": `${tilt.gy}%`,
      } as React.CSSProperties)
    : undefined;

  return (
    <div
      className={`poke-card rarity-${card.rarity.toLowerCase()} tier-${card.tier} ${small ? "small" : ""} ${
        locked ? "card-locked" : ""
      } ${interactive ? "card-interactive" : ""}`}
      style={cardStyle}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      data-testid={locked ? "codex-card-locked" : "poke-card"}
    >
      <div className="card-foil" aria-hidden="true" />

      <div className="card-top">
        <span className="card-name" title={locked ? "Locked card" : card.name}>
          {locked ? "???" : card.name}
        </span>
        <span className="card-hp">{locked ? serialLabel : `HP ${card.hp}`}</span>
      </div>

      <div className="card-art">
        <span className="card-serial">{serialLabel}</span>
        {emblem && !locked && (
          <span className="card-emblem" aria-hidden="true">
            {emblem}
          </span>
        )}
        {ownedCount !== undefined && ownedCount > 1 && !locked && (
          <span className="card-dup-badge" aria-label={`${ownedCount} copies owned`}>
            ×{ownedCount}
          </span>
        )}
        <Mascot tier={card.tier} character={card.character} customization={tpl?.look} animation="idle" />
        {locked && (
          <div className="card-lock-overlay" aria-hidden="true">
            <span>🔒</span>
          </div>
        )}
      </div>

      <div className="card-meta">
        <span className={`card-type type-${card.tier}`}>{card.type}</span>
        <span className={`card-rarity rar-${card.rarity.toLowerCase()}`}>{RARITY_LABEL[card.rarity]}</span>
      </div>

      {!small && (tagline || unlockHint) && (
        <p className="card-tagline">{locked ? unlockHint : tagline}</p>
      )}

      {locked && small && unlockHint ? (
        <div className="card-unlock-hint">{unlockHint}</div>
      ) : (
        <div className="card-moves">
          {card.moves.map((move) => (
            <span key={move} className="card-move">
              {locked ? "••••••" : move}
            </span>
          ))}
        </div>
      )}

      <div className="card-evo" aria-label="Evolution stage">
        {EVO_STEPS.map((step, idx) => (
          <span key={step.tier} className="evo-seg">
            {idx > 0 && <span className="evo-arrow">→</span>}
            <span className={step.tier === card.tier ? "evo-active" : ""}>{step.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

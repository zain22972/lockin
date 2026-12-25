import type { Card } from "../types";
import { Mascot } from "./Mascot";

const RARITY_LABEL: Record<Card["rarity"], string> = {
  Common: "COMMON",
  Rare: "RARE",
  Epic: "EPIC",
  Legendary: "LEGENDARY",
};

export function CardView({ card, small = false }: { card: Card; small?: boolean }) {
  return (
    <div className={`poke-card rarity-${card.rarity.toLowerCase()} tier-${card.tier} ${small ? "small" : ""}`}>
      <div className="card-top">
        <span className="card-name">{card.name}</span>
        <span className="card-hp">HP {card.hp}</span>
      </div>
      <div className="card-art">
        <Mascot tier={card.tier} character={card.character} />
      </div>
      <div className="card-meta">
        <span className={`card-type type-${card.tier}`}>{card.type}</span>
        <span className={`card-rarity rar-${card.rarity.toLowerCase()}`}>{RARITY_LABEL[card.rarity]}</span>
      </div>
      <div className="card-moves">
        {card.moves.map((move) => (
          <span key={move} className="card-move">
            {move}
          </span>
        ))}
      </div>
      <div className="card-evo">
        <span>Cooked</span>
        <span className="evo-arrow">→</span>
        <span>Performative</span>
        <span className="evo-arrow">→</span>
        <span>Locked In</span>
      </div>
    </div>
  );
}

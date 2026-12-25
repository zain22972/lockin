import { useMemo, useState } from "react";
import {
  CARD_CATALOG,
  cardFromTemplate,
  filterCards,
  getCollectionStats,
  type CardSortMode,
} from "../lib/cards";
import { RARITY_ORDER } from "../lib/config";
import type { Card, Rarity } from "../types";
import { CardView } from "./CardView";

type BinderView = "binder" | "codex";

interface CardBinderProps {
  cards: readonly Card[];
  onInspect: (card: Card) => void;
}

export function CardBinder({ cards, onInspect }: CardBinderProps) {
  const [view, setView] = useState<BinderView>("binder");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "all">("all");
  const [sort, setSort] = useState<CardSortMode>("newest");

  const stats = useMemo(() => getCollectionStats(cards), [cards]);
  const visibleCards = useMemo(
    () => filterCards(cards, { rarity: rarityFilter, sort }),
    [cards, rarityFilter, sort],
  );

  const codexEntries = useMemo(() => {
    return CARD_CATALOG.filter((tpl) => rarityFilter === "all" || tpl.baseRarity === rarityFilter).map((tpl) => {
      const ownedMatches = cards.filter(
        (c) => c.catalogId === tpl.catalogId || (c.name === tpl.name && c.character === tpl.character),
      );
      const bestOwned = ownedMatches[0] ?? null;
      return {
        template: tpl,
        ownedCount: ownedMatches.length,
        card: bestOwned ?? cardFromTemplate(tpl, { id: `codex:${tpl.catalogId}` }),
        locked: ownedMatches.length === 0,
      };
    });
  }, [cards, rarityFilter]);

  return (
    <section className="panel binder-panel" data-testid="card-binder">
      <div className="binder-header">
        <div>
          <h2 className="section-title">CARD BINDER</h2>
          <p className="binder-sub">
            Series 1 · <b>{stats.uniqueOwned}</b>/{stats.catalogTotal} unique collected ({stats.completionPct}%) ·{" "}
            {stats.totalOwned} total pull{stats.totalOwned === 1 ? "" : "s"}
          </p>
        </div>
        <div className="binder-mode-switch" role="group" aria-label="Binder display mode">
          <button
            type="button"
            className={`seg ${view === "binder" ? "active" : ""}`}
            aria-pressed={view === "binder"}
            onClick={() => setView("binder")}
          >
            My Binder ({cards.length})
          </button>
          <button
            type="button"
            className={`seg ${view === "codex" ? "active" : ""}`}
            aria-pressed={view === "codex"}
            onClick={() => setView("codex")}
          >
            Codex ({stats.catalogTotal})
          </button>
        </div>
      </div>

      <div className="collection-progress" aria-label={`Collection progress ${stats.completionPct}%`}>
        <div className="collection-bar">
          <div className="collection-bar-fill" style={{ width: `${stats.completionPct}%` }} />
        </div>
        <div className="rarity-counts">
          {RARITY_ORDER.map((r) => (
            <span key={r} className={`rarity-pill rar-${r.toLowerCase()}`}>
              {r}: {stats.byRarity[r]}
            </span>
          ))}
        </div>
      </div>

      <div className="binder-toolbar">
        <div className="rarity-filters" role="group" aria-label="Filter cards by rarity">
          <button
            type="button"
            className={`filter-chip ${rarityFilter === "all" ? "active" : ""}`}
            aria-pressed={rarityFilter === "all"}
            onClick={() => setRarityFilter("all")}
          >
            All
          </button>
          {RARITY_ORDER.map((r) => (
            <button
              key={r}
              type="button"
              className={`filter-chip rar-chip-${r.toLowerCase()} ${rarityFilter === r ? "active" : ""}`}
              aria-pressed={rarityFilter === r}
              onClick={() => setRarityFilter(r)}
            >
              {r}
            </button>
          ))}
        </div>

        {view === "binder" && cards.length > 1 && (
          <label className="binder-sort">
            <span>Sort</span>
            <select
              aria-label="Sort cards"
              value={sort}
              onChange={(e) => setSort(e.target.value as CardSortMode)}
            >
              <option value="newest">Newest</option>
              <option value="rarity">Rarity</option>
              <option value="hp">Highest HP</option>
              <option value="series">Series #</option>
            </select>
          </label>
        )}
      </div>

      {view === "binder" ? (
        cards.length === 0 ? (
          <div className="empty-state">
            <div className="empty-emoji">🃏</div>
            <p className="empty-title">No cards in your binder yet.</p>
            <p className="muted">
              Finish a Lock In timer, pass a Teach Back, clear a 3-step checklist, win a Boss Fight or survive a
              check-in to pull from the 18-card Series 1 set.
            </p>
            <button type="button" className="btn btn-neon empty-cta" onClick={() => setView("codex")}>
              Browse 18-Card Codex →
            </button>
          </div>
        ) : visibleCards.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">No {rarityFilter} cards pulled yet.</p>
            <button type="button" className="btn btn-ghost" onClick={() => setRarityFilter("all")}>
              Show all cards
            </button>
          </div>
        ) : (
          <div className="binder-grid">
            {visibleCards.map((c) => (
              <button
                key={c.id}
                className="binder-item"
                type="button"
                onClick={() => onInspect(c)}
                aria-label={`Inspect ${c.name} (${c.rarity}) card`}
              >
                <CardView card={c} small />
              </button>
            ))}
          </div>
        )
      ) : (
        <div className="binder-grid codex-grid" data-testid="codex-grid">
          {codexEntries.map(({ template, ownedCount, card, locked }) =>
            locked ? (
              <div key={template.catalogId} className="codex-slot" aria-label={`Locked card #${template.seriesNumber}`}>
                <CardView card={card} small locked />
              </div>
            ) : (
              <button
                key={template.catalogId}
                className="binder-item codex-slot-owned"
                type="button"
                onClick={() => onInspect(card)}
                aria-label={`Inspect owned ${card.name} card`}
              >
                <CardView card={card} small ownedCount={ownedCount} />
              </button>
            ),
          )}
        </div>
      )}
    </section>
  );
}

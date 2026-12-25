import { useMemo, useState } from "react";
import {
  CARD_CATALOG,
  cardFromTemplate,
  filterCards,
  getCollectionStats,
  type CardSeries,
  type CardSortMode,
} from "../lib/cards";
import { RARITY_ORDER } from "../lib/config";
import type { Card, Rarity } from "../types";
import { CardView } from "./CardView";

type BinderView = "binder" | "codex";

interface CardBinderProps {
  cards: readonly Card[];
  onInspect: (card: Card, opts?: { locked?: boolean }) => void;
  starterClaimed?: boolean;
  onClaimStarterPack?: () => void;
}

export function CardBinder({
  cards,
  onInspect,
  starterClaimed = false,
  onClaimStarterPack,
}: CardBinderProps) {
  const [view, setView] = useState<BinderView>("binder");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "all">("all");
  const [seriesFilter, setSeriesFilter] = useState<CardSeries | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState<CardSortMode>("newest");

  const stats = useMemo(() => getCollectionStats(cards), [cards]);
  const visibleCards = useMemo(
    () =>
      filterCards(cards, {
        rarity: rarityFilter,
        series: seriesFilter,
        query: searchQuery,
        sort,
      }),
    [cards, rarityFilter, seriesFilter, searchQuery, sort],
  );

  const codexEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CARD_CATALOG.filter((tpl) => {
      if (rarityFilter !== "all" && tpl.baseRarity !== rarityFilter) return false;
      if (seriesFilter !== "all" && tpl.series !== seriesFilter) return false;
      if (q) {
        const hay = [tpl.name, tpl.type, ...tpl.moves, tpl.tagline, tpl.unlockHint].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).map((tpl) => {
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
  }, [cards, rarityFilter, seriesFilter, searchQuery]);

  return (
    <section className="panel binder-panel" data-testid="card-binder">
      <div className="binder-header">
        <div>
          <h2 className="section-title">CARD BINDER &amp; AVAILABLE CARDS</h2>
          <p className="binder-sub">
            Series 1 &amp; 2 · <b>{stats.uniqueOwned}</b>/{stats.catalogTotal} unique collected ({stats.completionPct}
            %) · {stats.totalOwned} total pull{stats.totalOwned === 1 ? "" : "s"}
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
            Available ({stats.catalogTotal})
          </button>
        </div>
      </div>

      {!starterClaimed && onClaimStarterPack && (
        <div className="starter-pack-banner" data-testid="starter-pack-banner">
          <div>
            <div className="starter-pack-title">🎁 FREE STARTER PACK READY</div>
            <p className="muted">Crack open your first collectible card right now and kick off your 30-card binder.</p>
          </div>
          <button
            type="button"
            className="btn btn-gold"
            onClick={onClaimStarterPack}
            data-testid="claim-starter-pack"
          >
            ✨ Claim Free Pack
          </button>
        </div>
      )}

      <div className="collection-progress" aria-label={`Collection progress ${stats.completionPct}%`}>
        <div className="collection-bar">
          <div className="collection-bar-fill" style={{ width: `${stats.completionPct}%` }} />
        </div>
        <div className="series-progress-row">
          <span className="series-pill">
            Series 1 (Core &amp; Focus): <b>{stats.bySeries[1].unique}</b>/{stats.bySeries[1].total}
          </span>
          <span className="series-pill series-pill-s2">
            Series 2 (Squad &amp; Kitchen): <b>{stats.bySeries[2].unique}</b>/{stats.bySeries[2].total}
          </span>
        </div>
        <div className="rarity-counts">
          {RARITY_ORDER.map((r) => (
            <span key={r} className={`rarity-pill rar-${r.toLowerCase()}`}>
              {r}: {stats.byRarity[r]}
            </span>
          ))}
        </div>
      </div>

      <div className="binder-controls">
        <div className="series-filters" role="group" aria-label="Filter cards by series">
          <button
            type="button"
            className={`filter-chip ${seriesFilter === "all" ? "active" : ""}`}
            aria-pressed={seriesFilter === "all"}
            onClick={() => setSeriesFilter("all")}
          >
            All ({stats.catalogTotal})
          </button>
          <button
            type="button"
            className={`filter-chip ${seriesFilter === 1 ? "active" : ""}`}
            aria-pressed={seriesFilter === 1}
            onClick={() => setSeriesFilter(1)}
          >
            Series 1 ({stats.bySeries[1].total})
          </button>
          <button
            type="button"
            className={`filter-chip ${seriesFilter === 2 ? "active" : ""}`}
            aria-pressed={seriesFilter === 2}
            onClick={() => setSeriesFilter(2)}
          >
            Series 2 · Squad &amp; Kitchen ({stats.bySeries[2].total})
          </button>
        </div>

        <input
          type="search"
          className="binder-search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search cards, types, moves or unlock hints…"
          aria-label="Search collectible cards"
          data-testid="binder-search"
        />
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
              Claim your free starter pack, finish a Lock In timer, pass a Teach Back, clear a checklist, or finish a
              Co-op Squad session to pull from all 30 Series 1 &amp; 2 cards.
            </p>
            <div className="empty-actions">
              {!starterClaimed && onClaimStarterPack && (
                <button type="button" className="btn btn-gold empty-cta" onClick={onClaimStarterPack}>
                  🎁 Claim Free Starter Pack
                </button>
              )}
              <button type="button" className="btn btn-neon empty-cta" onClick={() => setView("codex")}>
                Browse All 30 Available Cards →
              </button>
            </div>
          </div>
        ) : visibleCards.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">No cards match your current filters.</p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setRarityFilter("all");
                setSeriesFilter("all");
                setSearchQuery("");
              }}
            >
              Reset filters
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
      ) : codexEntries.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No available cards match “{searchQuery}”.</p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setRarityFilter("all");
              setSeriesFilter("all");
              setSearchQuery("");
            }}
          >
            Show all 30 cards
          </button>
        </div>
      ) : (
        <div className="binder-grid codex-grid" data-testid="codex-grid">
          {codexEntries.map(({ template, ownedCount, card, locked }) =>
            locked ? (
              <button
                key={template.catalogId}
                type="button"
                className="codex-slot codex-slot-locked"
                onClick={() => onInspect(card, { locked: true })}
                aria-label={`View unlock hint for locked card #${template.seriesNumber} ${template.name}`}
              >
                <CardView card={card} small locked />
              </button>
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

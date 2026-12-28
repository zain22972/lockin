import { useState } from "react";
import { CARD_CATALOG, cardFromTemplate } from "../lib/cards";
import type { MoreSection, Tab } from "../lib/navigation";
import { ModeBadge, SourceBadge } from "./SourceBadge";
import { CardView } from "./CardView";
import { Icon } from "./icons";

interface Props {
  cardsOwned: number;
  totalCards: number;
  sessions: number;
  aura: number;
  streak: number;
  serverMode: string | null;
  byok: boolean;
  onNavigate: (tab: Tab, section?: MoreSection) => void;
  onStartDemo: () => void;
}

interface Product {
  name: string;
  tagline: string;
  status: "live" | "planned";
  model: string;
  use: string;
}

const PRODUCTS: Product[] = [
  { name: "Sarvam 105B", tagline: "Sarvam's own LLM for chat, reasoning & tool calling, built for India", status: "live", model: "sarvam-105b-conversations", use: "Gen Z roasts, 3-step breakdown & live SSE Agentic Planner" },
  { name: "Saaras", tagline: "Speech-to-text and speech translation in Indian languages", status: "live", model: "saaras:v4", use: "Voice task capture & planner voice fallback across Indic speech" },
  { name: "Bulbul", tagline: "Natural text-to-speech in Indian languages", status: "live", model: "bulbul:v4-flash", use: "Male & female coach playback across hi-IN, en-IN, kn-IN, ml-IN, te-IN" },
  { name: "Document AI", tagline: "Parse, extract and translate documents with Sarvam Vision", status: "live", model: "sarvam-vision-v1", use: "Upload PDF/DOCX/MD/TXT notes → structured blocks → 1-click Lock In quest" },
  { name: "Voice Agents", tagline: "Build, deploy and monitor voice agents (Samvaad)", status: "live", model: "AsyncSamvaadAgent", use: "7-language accountability check-in call blueprint & session skeleton" },
  { name: "Sarvam Prism", tagline: "Calibrated yes/no, choice & score probabilities with zero output tokens", status: "live", model: "sarvam-prism (/v2/systemone)", use: "Probabilistic Teach Back mastery grader, Excuse Detector & Card-Rarity boost" },
  { name: "Mayura / Translate", tagline: "Translate, transliterate & detect Indian languages", status: "live", model: "mayura:v1 + Doc Translate", use: "Real-time cross-language Co-op Squad nudges & 1-click 7-language Plan/PDF translate" },
  { name: "Dictate", tagline: "Speech to clean text, live or from long recordings", status: "live", model: "dictate-v1 (/v2/dictate)", use: "Spoken lecture/kitchen brain-dump → clean Markdown notes & Lock In checklist" },
  { name: "Token Factory", tagline: "Open-weight LLMs on one API", status: "planned", model: "POST /v2/chat/completions", use: "Deep STEM & coding Boss Fight revision router" },
  { name: "Content Studio", tagline: "Dubbing and instant voice cloning", status: "planned", model: "Instant Voice Cloning", use: "Consented mentor voices & dubbed 7-language streak recap clips" },
  { name: "Cowork", tagline: "Build and deploy AI agents for real work", status: "planned", model: "Sarvam Cowork Agents", use: "Syllabus-to-daily Lock In quests & weekly Aura digest agents" },
];

const SHOWCASE_IDS = ["core-girl-boss", "s2-biryani-after-shipping", "spec-feynman-sensei"];

/** Everything that used to crowd the Overview hero lives here, collapsed below Home. */
export function LandingPage({ cardsOwned, totalCards, sessions, aura, streak, serverMode, byok, onNavigate, onStartDemo }: Props) {
  const [filter, setFilter] = useState<"all" | "live" | "planned">("all");
  const liveCount = PRODUCTS.filter((p) => p.status === "live").length;
  const products = PRODUCTS.filter((p) => filter === "all" || p.status === filter);
  const showcase = SHOWCASE_IDS.map((id) => {
    const tpl = CARD_CATALOG.find((c) => c.catalogId === id) ?? CARD_CATALOG[0];
    return cardFromTemplate(tpl, { id: `fold:${tpl.catalogId}`, earnedAt: 0 });
  });

  return (
    <div className="home-fold-stack" data-testid="home-below-fold">
      <details className="home-fold" data-testid="how-it-works">
        <summary>
          <span>
            <b>How it works</b>
            <small>Speak or type → roast + plan → focus → card</small>
          </span>
          <Icon name="chevron" size={20} />
        </summary>
        <div className="fold-body">
          <div className="fold-loop-grid">
            <div className="fold-loop-card"><span>01</span><h3>Say it or type it</h3><p>Ramble into the mic or type the task you keep delaying.</p></div>
            <div className="fold-loop-card"><span>02</span><h3>Get roasted + a plan</h3><p>The bot calls out procrastination and gives you three timed steps.</p></div>
            <div className="fold-loop-card"><span>03</span><h3>Run the timer</h3><p>Tick steps, pause only if you must, and finish the focus session.</p></div>
            <div className="fold-loop-card"><span>04</span><h3>Earn the card</h3><p>Collect aura, keep your streak and pull a collectible card.</p></div>
          </div>
          <div className="fold-actions">
            <button type="button" className="btn btn-ghost" onClick={onStartDemo} data-testid="start-guided-demo">
              <Icon name="play" size={16} /> Watch a 30-sec demo
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => onNavigate("more", "labs")}>
              Open Labs
            </button>
          </div>
        </div>
      </details>

      <details className="home-fold" data-testid="features-fold">
        <summary>
          <span>
            <b>Explore features</b>
            <small>Labs, roasts, squad rooms, cards and customisation</small>
          </span>
          <Icon name="chevron" size={20} />
        </summary>
        <div className="fold-body fold-feature-grid">
          <article className="fold-feature"><h3>Agentic Co-Pilot</h3><p>Prep checklists, timed steps and optional auto-start for any goal — cooking, study or life.</p><button type="button" className="btn btn-ghost" onClick={() => onNavigate("home")}>Open Home</button></article>
          <article className="fold-feature"><h3>7 languages + voice</h3><p>Hyderabadi, Hinglish, Hindi, English, Kannada, Malayalam and Telugu roasts, check-ins and Bulbul speech. Pick one in Customize.</p></article>
          <article className="fold-feature"><h3>Co-op Squad rooms</h3><p>Share a LOCK-XXXX room, lock in side-by-side, send nudges and earn Squad cards.</p><button type="button" className="btn btn-ghost" onClick={() => onNavigate("squad")}>Open Squad</button></article>
          <article className="fold-feature"><h3>30 collectible cards</h3><p>Every finished checklist, timer, Teach Back, Boss Fight and Squad session can drop a card.</p><button type="button" className="btn btn-ghost" onClick={() => onNavigate("cards")}>Open Cards</button></article>
          <article className="fold-feature"><h3>Labs: documents + voice</h3><p>Turn PDF/DOCX/Markdown notes or messy voice dumps into a Lock In checklist.</p><button type="button" className="btn btn-ghost" onClick={() => onNavigate("more", "labs")}>Open Labs</button></article>
          <article className="fold-feature"><h3>Roasts &amp; reminders</h3><p>Quiet-hours-safe roast reminders, check-ins and browser alerts when you drift.</p><button type="button" className="btn btn-ghost" onClick={() => onNavigate("more", "roasts")}>Open Roasts</button></article>
        </div>
      </details>

      <details className="home-fold" data-testid="cards-fold">
        <summary>
          <span>
            <b>Cards &amp; stats</b>
            <small>
              {cardsOwned}/{totalCards} collected · {aura} aura · {streak} streak · {sessions} sessions
            </small>
          </span>
          <Icon name="chevron" size={20} />
        </summary>
        <div className="fold-body">
          <div className="fold-stat-grid">
            <div className="fold-stat"><b>{cardsOwned}/{totalCards}</b><span>Cards collected</span></div>
            <div className="fold-stat"><b>{aura}</b><span>Aura</span></div>
            <div className="fold-stat"><b>{streak}</b><span>Streak</span></div>
            <div className="fold-stat"><b>{sessions}</b><span>Lock-ins done</span></div>
          </div>
          <div className="fold-card-showcase">
            {showcase.map((card) => (
              <div key={card.id} className="fold-card-slot"><CardView card={card} small interactive /></div>
            ))}
          </div>
          <button type="button" className="btn btn-gold" onClick={() => onNavigate("cards")}>
            Open binder · {cardsOwned}/{totalCards}
          </button>
        </div>
      </details>

      <details className="home-fold" data-testid="about-fold">
        <summary>
          <span>
            <b>About the maker</b>
            <small>Why LOCK IN exists</small>
          </span>
          <Icon name="chevron" size={20} />
        </summary>
        <div className="fold-body">
          <div className="fold-about">
            <div>
              <h3>Hey, I’m Zain.</h3>
              <p>I’m building LOCK IN to make it easier to start the things we keep putting off. It turns a voice note or a messy task into a clear plan, then helps you follow through with a timer and a little accountability.</p>
              <p>I’m interested in making AI useful in everyday life — and in tools that work naturally across languages.</p>
            </div>
            <a className="about-me-link" href="https://github.com/zain22972" target="_blank" rel="noreferrer" aria-label="Visit Zain on GitHub (opens in a new tab)">
              <span className="about-me-github-mark" aria-hidden="true">GH</span>
              <span><strong>Find me on GitHub</strong><small>github.com/zain22972</small></span>
            </a>
          </div>
        </div>
      </details>

      <details className="home-fold" data-testid="sarvam-fold">
        <summary>
          <span>
            <b>Sarvam stack &amp; source badges</b>
            <small>{liveCount}/11 live today · REAL and MOCK output are always labelled</small>
          </span>
          <Icon name="chevron" size={20} />
        </summary>
        <div className="fold-body">
          <div className="fold-source-row">
            <ModeBadge mode={serverMode} byok={byok} />
            <SourceBadge source="sarvam-105b-conversations" mode={serverMode} byok={byok} prefix="live example" />
            <SourceBadge source="mock" mode={serverMode} prefix="fallback example" />
          </div>
          <p className="muted fold-note">
            Works instantly in Demo/mock mode, or add your own Sarvam key in Customize. Every reply keeps its honest REAL/MOCK badge.
          </p>
          <div className="fold-filter-row" role="group" aria-label="Filter Sarvam products">
            <button type="button" className={`filter-chip ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>All ({PRODUCTS.length})</button>
            <button type="button" className={`filter-chip ${filter === "live" ? "active" : ""}`} onClick={() => setFilter("live")}>Live ({liveCount})</button>
            <button type="button" className={`filter-chip ${filter === "planned" ? "active" : ""}`} onClick={() => setFilter("planned")}>Next ({PRODUCTS.length - liveCount})</button>
          </div>
          <div className="fold-product-grid">
            {products.map((p) => (
              <div key={p.name} className={`fold-product status-${p.status}`}>
                <div><b>{p.name}</b><span className={`sarvam-status-pill pill-${p.status}`}>{p.status === "live" ? "LIVE" : "PLANNED"}</span></div>
                <p>{p.tagline}</p>
                <small>{p.use}</small>
                <code>{p.model}</code>
              </div>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}

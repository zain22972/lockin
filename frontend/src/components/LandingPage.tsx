import { useState } from "react";
import { CARD_CATALOG, cardFromTemplate } from "../lib/cards";
import { LANGUAGES, LANGUAGE_LABEL, LANGUAGE_NAME, bulbulLanguageCode, defaultBubble, type Language } from "../lib/language";
import type { BotCustomization } from "../lib/config";
import type { Character, Tier } from "../types";
import { CardView } from "./CardView";
import { Mascot } from "./Mascot";

interface Props {
  language: Language;
  character: Character;
  customization: BotCustomization;
  tier: Tier;
  cardsOwned: number;
  onSelectLanguage: (lang: Language) => void;
  onSelectCharacter: (char: Character) => void;
  onEnterWorkspace: (targetTab?: "lockin" | "squad" | "cards" | "labs" | "roasts" | "stats") => void;
  onOpenCustomize: () => void;
  playing?: boolean;
  onSpeakText?: (text: string) => void;
}

interface SarvamProductItem {
  name: string;
  tagline: string;
  status: "live" | "phase1" | "phase2" | "phase3";
  statusLabel: string;
  model: string;
  lockinUse: string;
}

const SARVAM_PRODUCTS: SarvamProductItem[] = [
  {
    name: "Sarvam 105B",
    tagline: "Sarvam's own LLM for chat, reasoning & tool calling, built for India",
    status: "live",
    statusLabel: "LIVE",
    model: "sarvam-105b-conversations",
    lockinUse: "Gen Z roasts, 3-step breakdown & live SSE Agentic Planner",
  },
  {
    name: "Saaras",
    tagline: "Speech-to-text and speech translation in Indian languages",
    status: "live",
    statusLabel: "LIVE",
    model: "saaras:v4",
    lockinUse: "Voice task capture & planner voice fallback across Indic speech",
  },
  {
    name: "Bulbul",
    tagline: "Natural text-to-speech in Indian languages",
    status: "live",
    statusLabel: "LIVE",
    model: "bulbul:v4-flash",
    lockinUse: "Male & female coach playback across hi-IN, en-IN, kn-IN, ml-IN, te-IN",
  },
  {
    name: "Document AI",
    tagline: "Parse, extract and translate documents with Sarvam Vision",
    status: "live",
    statusLabel: "LIVE + LOCAL",
    model: "sarvam-vision-v1",
    lockinUse: "Upload PDF/DOCX/MD/TXT notes → structured blocks → 1-click Lock In quest",
  },
  {
    name: "Voice Agents",
    tagline: "Build, deploy and monitor voice agents (Samvaad)",
    status: "live",
    statusLabel: "WIRED",
    model: "AsyncSamvaadAgent",
    lockinUse: "7-language accountability check-in call blueprint & session skeleton",
  },
  {
    name: "Sarvam Prism",
    tagline: "Calibrated yes/no, choice & score probabilities with zero output tokens",
    status: "live",
    statusLabel: "LIVE",
    model: "sarvam-prism (/v2/systemone)",
    lockinUse: "Probabilistic Teach Back mastery grader, Excuse Detector & Card-Rarity boost",
  },
  {
    name: "Mayura / Translate",
    tagline: "Translate, transliterate & detect Indian languages",
    status: "live",
    statusLabel: "LIVE",
    model: "mayura:v1 + Doc Translate",
    lockinUse: "Real-time cross-language Co-op Squad nudges & 1-click 7-language Plan/PDF translate",
  },
  {
    name: "Dictate",
    tagline: "Speech to clean text, live or from long recordings",
    status: "live",
    statusLabel: "LIVE",
    model: "dictate-v1 (/v2/dictate)",
    lockinUse: "Spoken lecture/kitchen brain-dump → clean Markdown notes & 1-click Lock In checklist",
  },
  {
    name: "Token Factory",
    tagline: "Open-weight LLMs (GLM, Gemma, DeepSeek, Kimi, Qwen) on one API",
    status: "phase2",
    statusLabel: "PHASE 2",
    model: "POST /v2/chat/completions",
    lockinUse: "Deep STEM & coding Boss Fight revision router (DeepSeek / Qwen / Kimi)",
  },
  {
    name: "Content Studio",
    tagline: "Dubbing and instant voice cloning",
    status: "phase3",
    statusLabel: "PHASE 3",
    model: "Instant Voice Cloning",
    lockinUse: "Consented friend/mentor cloned roast voices & dubbed 7-language streak recap clips",
  },
  {
    name: "Cowork",
    tagline: "Build and deploy AI agents for real work",
    status: "phase3",
    statusLabel: "PHASE 3",
    model: "Sarvam Cowork Agents",
    lockinUse: "Autonomous syllabus-to-daily-Lock-In quests & weekly Aura digest agents",
  },
];

const FEATURE_CARDS: Array<{
  icon: string;
  kicker: string;
  title: string;
  desc: string;
  cta: string;
  tab: "lockin" | "squad" | "cards" | "labs" | "roasts" | "stats";
}> = [
  {
    icon: "⚡",
    kicker: "LIVE SSE STREAMING",
    title: "Agentic Co-Pilot (Cooking, Study & Life)",
    desc: "Speak or type any goal — a 35-min chicken biryani, DBMS assignment, or gym sprint — and watch the agent stream prep checklists, timed steps, and auto-launch your focus timer.",
    cta: "Try Planner →",
    tab: "lockin",
  },
  {
    icon: "🗣️",
    kicker: "7 INDIAN LANGUAGES",
    title: "Native Roasts, Check-Ins & Bulbul Voice",
    desc: "Switch between Hyderabadi, Hinglish, Hindi, English, Kannada (ಕನ್ನಡ), Malayalam (മലയാളം), and Telugu (తెలుగు) with matching Bulbul v4 Flash voices and script guards.",
    cta: "Pick Language →",
    tab: "lockin",
  },
  {
    icon: "👥",
    kicker: "MULTIPLAYER ACCOUNTABILITY",
    title: "Co-op Lock In Squad Rooms",
    desc: "Spin up a shareable LOCK-XXXX room code, invite friends (or add a demo buddy), track live timers & progress side-by-side, send quick nudges, and earn bonus Co-op cards.",
    cta: "Open Squad →",
    tab: "squad",
  },
  {
    icon: "🃏",
    kicker: "SERIES 1 + SERIES 2",
    title: "30 Holographic Collectible Cards",
    desc: "Every completed checklist, focus sprint, Teach Back, Boss Fight, and Co-op session drops tradable-style cards from Common to Legendary. Browse all 30 in your Binder.",
    cta: "View 30 Cards →",
    tab: "cards",
  },
  {
    icon: "🧪",
    kicker: "SARVAM VISION + SAMVAAD",
    title: "Document AI & Voice Agent Labs",
    desc: "Drop real PDF, DOCX, Markdown, or TXT notes to extract structured study blocks into a 1-click Lock In task, or generate a 7-language Samvaad check-in call blueprint.",
    cta: "Open Labs →",
    tab: "labs",
  },
  {
    icon: "🔔",
    kicker: "MOMENTUM 0–100 + BYOK",
    title: "Smart Roast Reminders & Your Own API Key",
    desc: "Quiet-hours-safe Zomato-style roast toasts, Feynman Teach Back checks, Boss Fight revision quizzes, and zero-server BYOK Sarvam API key support in Customize.",
    cta: "Test Roasts →",
    tab: "roasts",
  },
];

const SHOWCASE_IDS = ["core-girl-boss", "s2-biryani-after-shipping", "spec-feynman-sensei"];

export function LandingPage({
  language,
  character,
  customization,
  tier,
  cardsOwned,
  onSelectLanguage,
  onSelectCharacter,
  onEnterWorkspace,
  onOpenCustomize,
  playing = false,
  onSpeakText,
}: Props) {
  const [previewTier, setPreviewTier] = useState<Tier>(tier);
  const [stackFilter, setStackFilter] = useState<"all" | "live" | "planned">("all");

  const showcaseCards = SHOWCASE_IDS.map((id) => {
    const tpl = CARD_CATALOG.find((c) => c.catalogId === id) ?? CARD_CATALOG[0];
    return cardFromTemplate(tpl, { id: `landing:${tpl.catalogId}`, earnedAt: 0 });
  });

  const filteredProducts = SARVAM_PRODUCTS.filter((p) => {
    if (stackFilter === "live") return p.status === "live";
    if (stackFilter === "planned") return p.status !== "live";
    return true;
  });

  const liveCount = SARVAM_PRODUCTS.filter((p) => p.status === "live").length;

  return (
    <div className="landing" data-testid="landing-page">
      {/* ---------- HERO ---------- */}
      <section className="panel landing-hero">
        <div className="landing-hero-copy">
          <div className="landing-badges">
            <span className="landing-badge badge-neon">BUILT WITH SARVAM AI</span>
            <span className="landing-badge badge-cyan">7 INDIAN LANGUAGES</span>
            <span className="landing-badge badge-pink">LIVE ON VERCEL</span>
          </div>

          <h1 className="landing-title">
            STOP LARPING. <span>LOCK IN.</span>
          </h1>

          <p className="landing-lead">
            The Gen Z voice accountability &amp; agentic planning buddy that roasts your excuses in{" "}
            <b>Hyderabadi, Hinglish, Hindi, English, ಕನ್ನಡ, മലയാളം &amp; తెలుగు</b>, turns messy voice notes or PDFs
            into timed checklists, and rewards real focus with <b>30 holographic collectible cards</b>.
          </p>

          <div className="landing-cta-row">
            <button
              type="button"
              className="btn btn-neon landing-cta-main"
              onClick={() => onEnterWorkspace("lockin")}
              data-testid="landing-enter-app"
            >
              🚀 Start Locking In
            </button>
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => onEnterWorkspace("cards")}
              data-testid="landing-open-cards"
            >
              🃏 Browse 30 Cards ({cardsOwned}/30)
            </button>
            <button
              type="button"
              className="btn btn-pink landing-cta-customize"
              onClick={onOpenCustomize}
              data-testid="landing-open-customize"
            >
              🎛 Customize Bot &amp; Sarvam Key
            </button>
          </div>

          <div className="landing-stat-strip">
            <div className="landing-stat">
              <b>7</b>
              <span>Languages + Voices</span>
            </div>
            <div className="landing-stat">
              <b>30</b>
              <span>Series 1 &amp; 2 Cards</span>
            </div>
            <div className="landing-stat">
              <b>{liveCount}/11</b>
              <span>Sarvam Products Live</span>
            </div>
            <div className="landing-stat">
              <b>Co-op</b>
              <span>Multiplayer Squads</span>
            </div>
          </div>
        </div>

        <div className={`landing-hero-stage tier-${previewTier}`}>
          <div className="landing-stage-controls">
            <div className="landing-mini-pills" role="group" aria-label="Preview mascot mood">
              {(
                [
                  { id: "bad", label: "🔥 Cooked" },
                  { id: "mid", label: "👀 Mid" },
                  { id: "good", label: "⚡ Locked" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`landing-mini-pill ${previewTier === m.id ? "active" : ""}`}
                  onClick={() => setPreviewTier(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="landing-mini-pills" role="group" aria-label="Preview character">
              <button
                type="button"
                className={`landing-mini-pill ${character === "male" ? "active" : ""}`}
                onClick={() => onSelectCharacter("male")}
              >
                🧢 Male
              </button>
              <button
                type="button"
                className={`landing-mini-pill ${character === "female" ? "active" : ""}`}
                onClick={() => onSelectCharacter("female")}
              >
                💅 Female
              </button>
            </div>
          </div>

          <div className="landing-mascot-box">
            <Mascot
              tier={previewTier}
              character={character}
              customization={customization}
              animation={previewTier === "good" ? "focus" : "idle"}
              className="mascot landing-mascot"
            />
          </div>

          <div className="bubble landing-bubble" data-testid="landing-preview-bubble">
            <p>“{defaultBubble(language, previewTier, character)}”</p>
            <div className="landing-bubble-footer">
              <span className="landing-bubble-meta">
                {LANGUAGE_NAME[language]} · Bulbul {bulbulLanguageCode(language)}
              </span>
              {onSpeakText && (
                <button
                  type="button"
                  className="voice-btn landing-tts-btn"
                  onClick={() => onSpeakText(defaultBubble(language, previewTier, character))}
                  disabled={playing}
                  data-testid="landing-tts-btn"
                >
                  {playing ? "🔊 Speaking…" : "🔊 Hear Bot"}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- INTERACTIVE 7-LANGUAGE BAR ---------- */}
      <section className="panel landing-lang-panel" data-testid="landing-lang-switcher">
        <div className="landing-section-head">
          <div>
            <span className="landing-kicker">MULTILINGUAL BY DEFAULT · SARVAM 105B + SAARAS + BULBUL</span>
            <h2 className="section-title">SPEAK YOUR LANGUAGE — 7 MODES LIVE</h2>
          </div>
          <span className="agentic-badge">NEW: ಕನ್ನಡ · മലയാളം · తెలుగు</span>
        </div>

        <p className="muted landing-sub">
          Tap any language below to switch LOCK IN immediately — live voice streaming, coach roasts, prep checklists,
          check-ins, reminders, and Bulbul v4 Flash speech all follow your pick.
        </p>

        <div className="landing-lang-grid" role="group" aria-label="Select LOCK IN language">
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              type="button"
              className={`landing-lang-chip ${language === lang ? "active" : ""}`}
              aria-pressed={language === lang}
              onClick={() => onSelectLanguage(lang)}
              data-testid={`landing-lang-${lang}`}
            >
              <span className="landing-lang-native">{LANGUAGE_LABEL[lang]}</span>
              <span className="landing-lang-code">{bulbulLanguageCode(lang)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ---------- HOW THE LOOP WORKS ---------- */}
      <section className="panel landing-loop-panel">
        <span className="landing-kicker">THE 4-STEP ACCOUNTABILITY LOOP</span>
        <h2 className="section-title">HOW LOCK IN WORKS</h2>
        <div className="landing-steps-grid">
          <div className="landing-step-card">
            <span className="landing-step-num">01</span>
            <h3>Speak, Type, or Drop Notes</h3>
            <p>
              Ramble your task into the mic (Web Speech + Saaras fallback), paste a messy goal, or upload a PDF/DOCX in
              Document AI.
            </p>
          </div>
          <div className="landing-step-card">
            <span className="landing-step-num">02</span>
            <h3>Get Roasted + Timed Plan</h3>
            <p>
              Sarvam 105B calls out procrastination in your language, streams prep items &amp; 3 steps, and Bulbul speaks
              it back to you.
            </p>
          </div>
          <div className="landing-step-card">
            <span className="landing-step-num">03</span>
            <h3>Focus Solo or With Squad</h3>
            <p>
              Tick your Pre-Flight Checklist, run the Aura Focus Ring, invite friends to a Co-op Squad room, and answer
              live check-ins.
            </p>
          </div>
          <div className="landing-step-card">
            <span className="landing-step-num">04</span>
            <h3>Prove Mastery &amp; Pull Cards</h3>
            <p>
              Clear Teach Back &amp; Boss Fight quizzes to boost Momentum (0–100), evolve your mascot, and rip
              holographic card packs.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- ALL FEATURES EXPLAINED ---------- */}
      <section className="panel landing-features-panel">
        <span className="landing-kicker">EVERYTHING INSIDE THE APP</span>
        <h2 className="section-title">EXPLORE EVERY FEATURE</h2>
        <div className="landing-feature-grid">
          {FEATURE_CARDS.map((f) => (
            <article key={f.title} className="landing-feature-card">
              <div className="landing-feature-top">
                <span className="landing-feature-icon" aria-hidden="true">
                  {f.icon}
                </span>
                <span className="landing-feature-kicker">{f.kicker}</span>
              </div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
              <button
                type="button"
                className="btn btn-ghost landing-feature-btn"
                onClick={() => onEnterWorkspace(f.tab)}
              >
                {f.cta}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- CARD SHOWCASE ---------- */}
      <section className="panel landing-cards-panel">
        <div className="landing-section-head">
          <div>
            <span className="landing-kicker">GAMIFIED FOCUS REWARDS · SERIES 1 + SERIES 2</span>
            <h2 className="section-title">COLLECT ALL 30 HOLOGRAPHIC CARDS</h2>
          </div>
          <button type="button" className="btn btn-gold" onClick={() => onEnterWorkspace("cards")}>
            Open Full Binder →
          </button>
        </div>
        <p className="muted landing-sub">
          From Common procrastinator roasts to Legendary Series 2 Kitchen, Squad, and Deep-Work pulls — every card has
          unique HP, signature moves, and tilt-reactive foil.
        </p>
        <div className="landing-card-showcase">
          {showcaseCards.map((card) => (
            <div key={card.id} className="landing-card-slot">
              <CardView card={card} small interactive />
            </div>
          ))}
        </div>
      </section>

      {/* ---------- 11-PRODUCT "BUILD WITH SARVAM" EXPANSION ROADMAP ---------- */}
      <section className="panel landing-roadmap-panel" data-testid="landing-sarvam-roadmap">
        <div className="landing-section-head">
          <div>
            <span className="landing-kicker">BUILD WITH SARVAM · 11-PRODUCT IMPLEMENTATION PLAN</span>
            <h2 className="section-title">SARVAM AI STACK &amp; FEATURE ROADMAP</h2>
          </div>
          <div className="landing-filter-row" role="group" aria-label="Filter Sarvam products">
            {(
              [
                { id: "all", label: `All (${SARVAM_PRODUCTS.length})` },
                { id: "live", label: `Live (${liveCount})` },
                { id: "planned", label: `Next Phases (${SARVAM_PRODUCTS.length - liveCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-chip ${stackFilter === f.id ? "active" : ""}`}
                onClick={() => setStackFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <p className="muted landing-sub">
          Every project mixes Sarvam AI products for deeper capability and higher hackathon points. LOCK IN ships{" "}
          <b>{liveCount} products live today</b> (Sarvam 105B, Saaras, Bulbul, Document AI, Samvaad Voice Agent, Sarvam
          Prism, Mayura Translate &amp; Dictate) with a roadmap (<code>docs/SARVAM_EXPANSION_PLAN.md</code>) for the
          remaining {SARVAM_PRODUCTS.length - liveCount}.
        </p>

        <div className="landing-sarvam-grid">
          {filteredProducts.map((p) => (
            <div key={p.name} className={`sarvam-prod-card status-${p.status}`}>
              <div className="sarvam-prod-top">
                <b className="sarvam-prod-name">{p.name}</b>
                <span className={`sarvam-status-pill pill-${p.status}`}>{p.statusLabel}</span>
              </div>
              <p className="sarvam-prod-tag">{p.tagline}</p>
              <div className="sarvam-prod-use">
                <span>LOCK IN:</span> {p.lockinUse}
              </div>
              <code className="sarvam-prod-model">{p.model}</code>
            </div>
          ))}
        </div>

        <div className="landing-bottom-cta">
          <div>
            <h3>Ready to stop scrolling and ship?</h3>
            <p className="muted">
              Works instantly in Mock mode or bring your own <code>indus.sarvam.ai</code> key inside Customize.
            </p>
          </div>
          <div className="landing-cta-row">
            <button type="button" className="btn btn-neon" onClick={() => onEnterWorkspace("lockin")}>
              🔒 Launch LOCK IN Workspace
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => onEnterWorkspace("labs")}>
              🧪 Open Sarvam Labs
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

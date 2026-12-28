import { useEffect, useRef, useState } from "react";
import { getSessionSarvamKey, setSessionSarvamKey } from "../api";
import {
  AURA_COLORS,
  CHECKIN_CONFIG,
  GLASSES_OPTIONS,
  PERSONAS,
  ROAST_TIERS,
  THEMES,
  customizationAccess,
  speakerFor,
  type BotCustomization,
} from "../lib/config";
import { LANGUAGES, LANGUAGE_LABEL } from "../lib/language";
import { useDialogFocus } from "../lib/useDialogFocus";
import type { AppSettings, BotWardrobe } from "../lib/storage";
import type { Character, Tier } from "../types";
import { Mascot } from "./Mascot";

interface Props {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSettingsChange: (patch: Partial<AppSettings>) => void;
  tier: Tier;
  wardrobe: BotWardrobe;
  onWardrobeChange: (next: BotWardrobe) => void;
  roastIntensity: number;
  onRoastIntensityChange: (value: number) => void;
  playing: boolean;
  onPreviewVoice: () => void;
  onOpenGuide: () => void;
  demo: {
    done: number;
    delayed: number;
    streak: number;
    onDone: (value: number) => void;
    onDelayed: (value: number) => void;
    onStreak: (value: number) => void;
  };
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-ctl">
        <button type="button" className="step-btn" onClick={() => onChange(Math.max(0, value - 1))} aria-label={`Decrease ${label}`}>
          −
        </button>
        <span className="step-val">{value}</span>
        <button type="button" className="step-btn" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

/**
 * Accessible customisation drawer: theme, language, character, roast tier, voice preview,
 * bot wardrobe, check-in interval and demo steppers. Focus is trapped inside, Escape
 * closes it, and focus returns to the trigger. Wardrobe editing is disabled in Cooked.
 */
export function BotDrawer({
  open,
  onClose,
  settings,
  onSettingsChange,
  tier,
  wardrobe,
  onWardrobeChange,
  roastIntensity,
  onRoastIntensityChange,
  playing,
  onPreviewVoice,
  onOpenGuide,
  demo,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useDialogFocus(open, panelRef, onClose);
  const [apiKeyDraft, setApiKeyDraft] = useState(() => getSessionSarvamKey());
  const [apiKeySaved, setApiKeySaved] = useState(() => Boolean(getSessionSarvamKey()));
  const [previewMood, setPreviewMood] = useState<Tier>(tier);

  useEffect(() => {
    if (open) setPreviewMood(tier);
  }, [open, tier]);

  // Dynamic layout: measure the modal itself (not the window) so it reflows correctly when zoomed or split-screen.
  useEffect(() => {
    if (!open) return;
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = (w: number) => setCompact(w < 760);
    measure(el.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) measure(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);
  if (!open) return null;

  const character: Character = settings.character;
  const look = wardrobe[character];
  const access = customizationAccess(tier);

  function updateLook(patch: Partial<BotCustomization>) {
    if (!access.editable) return;
    onWardrobeChange({ ...wardrobe, [character]: { ...look, ...patch } });
  }

  return (
    <div className="drawer-root">
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panelRef}
        className="bot-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        tabIndex={-1}
        data-testid="bot-drawer"
      >
        <header className="drawer-head">
          <div>
            <div className="drawer-kicker">BOT STUDIO · LIVE PREVIEW</div>
            <h2 id="drawer-title" className="drawer-title">
              Customize Your Coach
            </h2>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close customization drawer">
            ✕
          </button>
        </header>

        <div ref={gridRef} className={`customize-modal-grid ${compact ? "is-compact" : ""}`}>
          <div className={`customize-preview-col tier-${previewMood}`}>
            <div className="customize-preview-stage">
              <Mascot
                tier={previewMood}
                character={character}
                customization={look}
                animation="idle"
                className="mascot customize-preview-mascot"
              />
            </div>
            <div className="customize-preview-meta">
              <strong>{PERSONAS[character].label}</strong>
              <span className="muted">
                {LANGUAGE_LABEL[settings.language]} · Bulbul <code>{speakerFor(character, settings.language)}</code>
              </span>
            </div>
            <button
              type="button"
              className="btn btn-neon customize-preview-voice"
              onClick={onPreviewVoice}
              disabled={playing}
              data-testid="customize-preview-voice"
            >
              {playing ? "🔊 Speaking…" : "🔊 Preview Coach Voice"}
            </button>
          </div>

          <div className="drawer-body">
          <section className="drawer-section" aria-labelledby="drawer-bot-title">
            <h3 className="drawer-subtitle" id="drawer-bot-title">
              Character
            </h3>
            <div className="segmented" role="group" aria-label="Bot character">
              <button
                type="button"
                className={character === "male" ? "seg active" : "seg"}
                aria-pressed={character === "male"}
                onClick={() => onSettingsChange({ character: "male" })}
              >
                🧢 Male bot
              </button>
              <button
                type="button"
                className={character === "female" ? "seg active" : "seg"}
                aria-pressed={character === "female"}
                onClick={() => onSettingsChange({ character: "female" })}
              >
                💅 Female bot
              </button>
            </div>
            <p className="drawer-hint">
              {PERSONAS[character].label} — {PERSONAS[character].description}
            </p>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-mood-title">
            <h3 className="drawer-subtitle" id="drawer-mood-title">
              Coach mood preview
            </h3>
            <div className="segmented" role="group" aria-label="Preview coach mood">
              {(
                [
                  { id: "bad", label: "🔥 Cooked" },
                  { id: "mid", label: "👀 Mid" },
                  { id: "good", label: "⚡ Locked" },
                ] as const
              ).map((mood) => (
                <button
                  key={mood.id}
                  type="button"
                  className={previewMood === mood.id ? "seg active" : "seg"}
                  aria-pressed={previewMood === mood.id}
                  onClick={() => setPreviewMood(mood.id)}
                >
                  {mood.label}
                </button>
              ))}
            </div>
            <p className="drawer-hint">Preview only — your live mood still follows your Momentum.</p>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-look-title">
            <h3 className="drawer-subtitle" id="drawer-look-title">
              Bot look <span className="drawer-saved">saved per bot</span>
            </h3>
            {!access.editable && (
              <p className="drawer-locked" role="status" data-testid="wardrobe-locked">
                🔒 {access.reason}
              </p>
            )}
            <fieldset className="drawer-fieldset" disabled={!access.editable}>
              <legend className="drawer-legend">Glasses</legend>
              <div className="segmented" role="group" aria-label="Glasses style">
                {GLASSES_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={look.glasses === option.id ? "seg active" : "seg"}
                    aria-pressed={look.glasses === option.id}
                    onClick={() => updateLook({ glasses: option.id })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="drawer-toggle-row">
                <span className="control-label">Headphones</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={look.headphones}
                  aria-label="Headphones"
                  className={`toggle ${look.headphones ? "on" : ""}`}
                  onClick={() => updateLook({ headphones: !look.headphones })}
                >
                  <span className="knob" />
                </button>
              </div>

              <div className="drawer-toggle-row">
                <span className="control-label">Hoodie</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={look.hoodie}
                  aria-label="Hoodie"
                  className={`toggle ${look.hoodie ? "on" : ""}`}
                  onClick={() => updateLook({ hoodie: !look.hoodie })}
                >
                  <span className="knob" />
                </button>
              </div>

              <div className="drawer-toggle-row">
                <span className="control-label">Aura colour</span>
                <div className="swatches" role="group" aria-label="Aura colour">
                  {AURA_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`swatch ${look.auraColor === color ? "active" : ""}`}
                      style={{ backgroundColor: color }}
                      aria-label={`Aura colour ${color}`}
                      aria-pressed={look.auraColor === color}
                      onClick={() => updateLook({ auraColor: color })}
                    />
                  ))}
                </div>
              </div>
            </fieldset>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-vibe-title">
            <h3 className="drawer-subtitle" id="drawer-vibe-title">
              Vibe
            </h3>

            <div className="control-row">
              <span className="control-label">Theme</span>
              <div className="segmented" role="group" aria-label="Theme">
                {THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={settings.theme === theme.id ? "seg active" : "seg"}
                    aria-pressed={settings.theme === theme.id}
                    onClick={() => onSettingsChange({ theme: theme.id })}
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-row">
              <span className="control-label">Language</span>
              <div className="segmented lang-seg" role="group" aria-label="Language">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    className={settings.language === lang ? "seg active" : "seg"}
                    aria-pressed={settings.language === lang}
                    aria-label={`Language: ${LANGUAGE_LABEL[lang]}`}
                    onClick={() => onSettingsChange({ language: lang })}
                  >
                    {LANGUAGE_LABEL[lang]}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-row">
              <span className="control-label">Roast tier</span>
              <div className="tier-options" role="group" aria-label="Roast tier">
                {ROAST_TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`tier-option ${settings.roastTier === t.id ? "active" : ""}`}
                    aria-pressed={settings.roastTier === t.id}
                    onClick={() => onSettingsChange({ roastTier: t.id })}
                  >
                    <b>{t.label}</b>
                    <small>{t.hint}</small>
                  </button>
                ))}
              </div>
              <p className="drawer-hint">Slurs, hate and attacks on identity, body or mental health are always blocked.</p>
            </div>

            <div className="control-row">
              <span className="control-label">
                Roast level <b className="slider-val">{roastIntensity} · {roastIntensity <= 33 ? "SOFT" : roastIntensity <= 66 ? "GEN Z" : "SAVAGE"}</b>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={roastIntensity}
                onChange={(e) => onRoastIntensityChange(Number(e.target.value))}
                className="slider"
                aria-label="Roast intensity 0 to 100"
              />
              <div className="slider-ends">
                <span>Soft</span>
                <span>Gen Z</span>
                <span>Savage</span>
              </div>
            </div>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-voice-title">
            <h3 className="drawer-subtitle" id="drawer-voice-title">
              Voice
            </h3>
            <p className="drawer-hint">
              Bulbul speaker: <code>{speakerFor(character, settings.language)}</code> · persona{" "}
              <code>{PERSONAS[character].id}</code>
            </p>
            <button type="button" className="btn btn-neon drawer-voice-btn" onClick={onPreviewVoice} disabled={playing}>
              {playing ? "🔊 Playing…" : "▶ Preview coach voice"}
            </button>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-guide-title">
            <h3 className="drawer-subtitle" id="drawer-guide-title">
              First-time guide
            </h3>
            <p className="drawer-hint">Replay the short 3-step walkthrough whenever you need it.</p>
            <button type="button" className="btn btn-ghost" onClick={onOpenGuide} data-testid="open-guide">
              Open the guide
            </button>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-checkin-title">
            <h3 className="drawer-subtitle" id="drawer-checkin-title">
              Check-ins
            </h3>
            <div className="control-row">
              <span className="control-label">“Have you started?” every</span>
              <div className="segmented" role="group" aria-label="Check-in interval">
                {CHECKIN_CONFIG.intervals.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={settings.checkInMinutes === m ? "seg active" : "seg"}
                    aria-pressed={settings.checkInMinutes === m}
                    onClick={() => onSettingsChange({ checkInMinutes: m })}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
            <p className="drawer-hint">
              Foreground only: check-ins fire while this tab is open with unchecked steps. Answering gives +3 momentum; ignoring
              for 2 minutes costs 3.
            </p>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-sarvam-key-title">
            <h3 className="drawer-subtitle" id="drawer-sarvam-key-title">
              Sarvam API Key{" "}
              <span className="drawer-saved">{apiKeySaved ? "LIVE (BYOK)" : "optional"}</span>
            </h3>
            <p className="drawer-hint">
              Paste your key from <code>indus.sarvam.ai</code> to switch this browser tab to live Sarvam 105B,
              Saaras STT, Bulbul TTS &amp; Document AI. Kept in <code>sessionStorage</code> only.
            </p>
            <div className="drawer-key-row">
              <input
                type="password"
                className="checklist-add-input"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="sk_... (optional live key)"
                aria-label="Sarvam API Key"
                autoComplete="off"
                data-testid="byok-sarvam-input"
              />
              <button
                type="button"
                className="btn btn-neon"
                onClick={() => {
                  setSessionSarvamKey(apiKeyDraft);
                  setApiKeySaved(Boolean(apiKeyDraft.trim()));
                }}
                data-testid="byok-sarvam-save"
              >
                Use
              </button>
              {apiKeySaved && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setApiKeyDraft("");
                    setSessionSarvamKey("");
                    setApiKeySaved(false);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </section>

          <section className="drawer-section" aria-labelledby="drawer-demo-title">
            <h3 className="drawer-subtitle" id="drawer-demo-title">
              Demo controls
            </h3>
            <div className="steppers">
              <Stepper label="✅ Done" value={demo.done} onChange={demo.onDone} />
              <Stepper label="📱 Delayed" value={demo.delayed} onChange={demo.onDelayed} />
              <Stepper label="🔥 Streak" value={demo.streak} onChange={demo.onStreak} />
            </div>
          </section>
          </div>
        </div>
      </aside>
    </div>
  );
}

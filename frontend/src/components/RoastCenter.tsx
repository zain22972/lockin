import { useEffect, useMemo, useState } from "react";
import { alertFallbackInfo } from "../lib/mobile-alerts";
import {
  AUTO_RULES,
  FREQUENCY_CAP,
  REMINDER_SCENARIOS,
  autoGate,
  buildReminder,
  isInQuietHours,
  type Character,
  type Language,
  type NotificationSupport,
  type ReminderScenario,
  type ReminderSettings,
  type Tier,
} from "../lib/notifications";

interface Props {
  settings: ReminderSettings;
  onSettingsChange: (next: ReminderSettings) => void;
  permission: NotificationSupport;
  onEnable: () => void | Promise<void>;
  history: number[];
  tier: Tier;
  character: Character;
  stateLabel: string;
  activeTask: string;
  streak: number;
  language: Language;
  onDemo: (scenario: ReminderScenario) => string;
  onResetHistory: () => void;
}

const PERMISSION_LABEL: Record<NotificationSupport, string> = {
  granted: "ALLOWED",
  denied: "BLOCKED",
  default: "NOT ASKED",
  unsupported: "UNSUPPORTED",
};

const PERMISSION_NOTE: Record<NotificationSupport, string> = {
  default: "Opt in once and the browser asks for permission. You get a desktop alert plus the in-app toast.",
  granted: "Desktop alerts + in-app toasts are on. This runs while the tab is open (no push server yet).",
  denied:
    "Browser alerts are blocked. In-app toasts and auto reminders still work here — unblock this site in browser settings for desktop pings.",
  unsupported:
    "This browser has no system Notification API (common on phones). LOCK IN falls back to in-tab alerts: toast, vibration, chime and an unread count in the tab title.",
};

const TONE_DEMOS: Array<{ demo: string; label: string }> = [
  { demo: "cooked", label: "Cooked / Girlllll" },
  { demo: "performative", label: "Performative" },
  { demo: "locked", label: "Locked / Girl Boss" },
];

export function RoastCenter({
  settings,
  onSettingsChange,
  permission,
  onEnable,
  history,
  tier,
  character,
  stateLabel,
  activeTask,
  streak,
  language,
  onDemo,
  onResetHistory,
}: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [demoNote, setDemoNote] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(id);
  }, []);

  // History/settings just changed -> refresh "now" immediately so cooldown/quiet status never lags the cap dots.
  useEffect(() => {
    setNow(Date.now());
  }, [history, settings]);

  useEffect(() => {
    if (!demoNote) return;
    const id = setTimeout(() => setDemoNote(null), 5200);
    return () => clearTimeout(id);
  }, [demoNote]);

  const gate = useMemo(() => autoGate(settings, history, now), [settings, history, now]);
  const quietNow = isInQuietHours(settings, new Date(now));
  const quietEmpty = settings.quietEnabled && settings.quietStart === settings.quietEnd;
  const preview = useMemo(
    () =>
      buildReminder({
        scenario: "procrastinating",
        tier,
        character,
        task: activeTask.trim() || "RAG notes",
        streak,
        language,
      }),
    [tier, character, activeTask, streak, language],
  );
  const autoHour = `${AUTO_RULES.streakDyingHour % 12 || 12} ${AUTO_RULES.streakDyingHour >= 12 ? "PM" : "AM"}`;

  function update(patch: Partial<ReminderSettings>) {
    onSettingsChange({ ...settings, ...patch });
  }

  const fallback = useMemo(() => alertFallbackInfo(), []);

  function permissionButton() {
    if (permission === "default") {
      return (
        <button className="btn btn-neon notify-enable-btn" onClick={() => void onEnable()}>
          🔔 Enable browser alerts
        </button>
      );
    }
    if (permission === "granted") {
      return (
        <button className="btn btn-ghost notify-enable-btn" disabled>
          ✓ Browser alerts allowed
        </button>
      );
    }
    if (permission === "denied") {
      return (
        <button className="btn btn-ghost notify-enable-btn" disabled>
          🚫 Blocked in browser settings
        </button>
      );
    }
    return (
      <>
        <button className="btn btn-ghost notify-enable-btn" disabled data-testid="notify-in-tab-btn">
          🔔 In-app alerts: toast + vibration + chime
        </button>
        <div className="notify-fallback" data-testid="notify-fallback-hint" data-kind={fallback.kind}>
          <strong>{fallback.label}</strong>
          <ol>
            {fallback.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </>
    );
  }

  return (
    <section className="panel roast-panel">
      <div className="roast-head">
        <div>
          <h2 className="section-title">ROAST REMINDERS</h2>
          <p className="roast-sub">Zomato-style nags for your goals. We ping, you lock in.</p>
        </div>
        <span className={`tone-chip tone-${preview.tone}`}>{preview.tone.toUpperCase()}</span>
      </div>

      {/* live preview of what the current character/state would say */}
      <div className={`watch-card tier-${tier}`}>
        <div className="watch-head">
          <span className="watch-live">
            <span className="watch-eye" aria-hidden="true">
              👀
            </span>
            {stateLabel} watching
          </span>
          <span className="watch-task">{preview.taskLabel}</span>
        </div>
        <p className="watch-sample">
          “{preview.title} {preview.body}”
        </p>
      </div>

      {/* opt-in permission */}
      <div className="notify-optin">
        <div className="optin-copy">
          <div className="optin-title">
            Browser notifications <span className={`perm-badge perm-${permission}`}>{PERMISSION_LABEL[permission]}</span>
          </div>
          <p className="muted">{PERMISSION_NOTE[permission]}</p>
        </div>
        {permissionButton()}
      </div>

      <div className="control-row toggle-row">
        <span className="control-label">
          Auto roast reminders
          <b>{settings.autoEnabled ? "ON — watching while this tab is open" : "OFF — demos still work"}</b>
        </span>
        <button
          className={`toggle ${settings.autoEnabled ? "on" : ""}`}
          onClick={() => update({ autoEnabled: !settings.autoEnabled })}
          role="switch"
          aria-checked={settings.autoEnabled}
          aria-label="Auto roast reminders"
        >
          <span className="knob" />
        </button>
      </div>

      <div className={`gate-status gate-${gate.code}`} role="status">
        <span className="gate-dot" aria-hidden="true" />
        <span>{gate.message}</span>
        <span className="gate-quota">
          · {gate.remaining}/{FREQUENCY_CAP.maxPerWindow} left this hour
        </span>
      </div>

      <p className="notify-rules">
        While this tab is open: timer not started for 2 min, idle for 10 min, streak still open at {autoHour}, and every
        time you tap <b>Delayed</b>. Browser permission adds desktop pings; without it you still get in-app toasts. No push
        server, so closed-tab reminders need a later service worker.
      </p>

      {/* quiet hours */}
      <div className="quiet-box">
        <div className="control-row toggle-row">
          <span className="control-label">
            🌙 Quiet hours
            <b>{settings.quietEnabled ? `${settings.quietStart} – ${settings.quietEnd}` : "OFF"}</b>
            {quietNow && <span className="quiet-now">ACTIVE NOW</span>}
          </span>
          <button
            className={`toggle ${settings.quietEnabled ? "on" : ""}`}
            onClick={() => update({ quietEnabled: !settings.quietEnabled })}
            role="switch"
            aria-checked={settings.quietEnabled}
            aria-label="Quiet hours"
          >
            <span className="knob" />
          </button>
        </div>
        <div className="quiet-times">
          <label>
            Mute from
            <input
              type="time"
              value={settings.quietStart}
              disabled={!settings.quietEnabled}
              onChange={(e) => e.target.value && update({ quietStart: e.target.value })}
              aria-label="Quiet hours start"
            />
          </label>
          <span className="quiet-arrow" aria-hidden="true">
            →
          </span>
          <label>
            until
            <input
              type="time"
              value={settings.quietEnd}
              disabled={!settings.quietEnabled}
              onChange={(e) => e.target.value && update({ quietEnd: e.target.value })}
              aria-label="Quiet hours end"
            />
          </label>
        </div>
        {quietEmpty ? (
          <p className="quiet-warn">Start and end match — that turns quiet hours off. Pick two different times.</p>
        ) : (
          <p className="muted">
            Auto roasts stay silent during quiet hours. Overnight windows work too (22:00 → 07:00). Manual demos ignore
            quiet hours.
          </p>
        )}
      </div>

      {/* frequency cap */}
      <div className="cap-box">
        <div className="cap-copy">
          <span className="cap-title">FREQUENCY CAP</span>
          <span className="muted">
            {FREQUENCY_CAP.maxPerWindow} auto roasts / hour · {FREQUENCY_CAP.minGapMs / 60000} min gap
          </span>
        </div>
        <div className="cap-side">
          <div className="cap-dots" aria-label={`${gate.recentCount} of ${FREQUENCY_CAP.maxPerWindow} auto roasts used this hour`}>
            {Array.from({ length: FREQUENCY_CAP.maxPerWindow }).map((_, i) => (
              <span key={i} className={`cap-dot ${i < gate.recentCount ? "used" : ""}`} />
            ))}
          </div>
          {history.length > 0 && (
            <button className="link-btn" onClick={onResetHistory}>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* demo buttons */}
      <h3 className="sub-title">SEND A DEMO ROAST</h3>
      <p className="muted demo-help">
        Fires an in-app toast, plus a browser alert if allowed. Demos ignore quiet hours and don’t use your cap.
      </p>
      <div className="scenario-grid">
        {REMINDER_SCENARIOS.map((s) => (
          <button
            key={s.id}
            className={`scenario-btn tier-${tier}`}
            onClick={() => setDemoNote({ id: Date.now(), text: onDemo(s.id) })}
            aria-label={`Send demo roast: ${s.label}`}
          >
            <span className="scenario-emoji" aria-hidden="true">
              {s.emoji}
            </span>
            <span className="scenario-text">
              <span className="scenario-label">{s.label}</span>
              <span className="scenario-hint">{s.hint}</span>
            </span>
            <span className="scenario-go">SEND</span>
          </button>
        ))}
      </div>
      {demoNote && (
        <div className="demo-note" role="status">
          {demoNote.text}
        </div>
      )}

      <div className="tone-demo-links">
        <span className="muted">Preview all tones:</span>
        {TONE_DEMOS.map((d) => (
          <a
            key={d.demo}
            className="tone-link"
            href={`?demo=${d.demo}&tab=roasts${character === "female" ? "&character=female" : ""}`}
          >
            {d.label}
          </a>
        ))}
      </div>

      <h3 className="sub-title">TONE BY CHARACTER STATE</h3>
      <div className="tone-table">
        <div className="tone-row">
          <span className="tone-states">Cooked Bot / Girlllll</span>
          <span className="tone-desc">Strong roast, zero mercy</span>
          <span className="tone-chip tone-strong">STRONG</span>
        </div>
        <div className="tone-row">
          <span className="tone-states">Performative Bot / Girlie</span>
          <span className="tone-desc">Medium callout for fake-busy</span>
          <span className="tone-chip tone-medium">MEDIUM</span>
        </div>
        <div className="tone-row">
          <span className="tone-states">Locked In Bot / Girl Boss</span>
          <span className="tone-desc">Pure hype, never a roast</span>
          <span className="tone-chip tone-hype">HYPE</span>
        </div>
      </div>
    </section>
  );
}

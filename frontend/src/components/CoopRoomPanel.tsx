import { useEffect, useState } from "react";
import {
  ApiError,
  addCoopDemoBuddy,
  createCoopRoom,
  getCoopRoom,
  joinCoopRoom,
  sendCoopNudge,
  syncCoopMember,
  translateBatchWithMayura,
} from "../api";
import { LANGUAGE_NAME } from "../lib/language";
import type { Character, CoopRoomResponse, Language, Tier } from "../types";
import { Mascot } from "./Mascot";

interface CoopRoomPanelProps {
  room: CoopRoomResponse | null;
  memberId: string | null;
  initialRoomCode?: string | null;
  character: Character;
  language?: Language;
  tier: Tier;
  score: number;
  activeTask: string;
  stepsDone: number;
  stepsTotal: number;
  timerPhase: "idle" | "running" | "paused" | "completed";
  onRoomChange: (room: CoopRoomResponse | null, memberId: string | null) => void;
  onToast: (msg: string) => void;
  playing?: boolean;
  onSpeakText?: (text: string) => void;
  /** Called when the server says this room no longer exists (e.g. serverless cold start). */
  onRoomExpired?: () => void;
  /** Friendly one-line notice shown in the lobby (e.g. "Your room expired — create a new one"). */
  notice?: string | null;
  /** Overall data mode from GET /status (for honest room-storage badge). */
  serverMode?: string | null;
}

const QUICK_NUDGES = [
  "Lock in! 🔒",
  "Phone down, step 1 now 📱",
  "We're actually cooking 🔥",
  "5 mins left — finish strong ⚡",
];

export function CoopRoomPanel({
  room,
  memberId,
  initialRoomCode,
  character,
  language = "hyderabadi",
  tier,
  score,
  activeTask,
  stepsDone,
  stepsTotal,
  timerPhase,
  onRoomChange,
  onToast,
  playing = false,
  onSpeakText,
  onRoomExpired,
  notice = null,
  serverMode = null,
}: CoopRoomPanelProps) {
  const [displayName, setDisplayName] = useState("Zain");
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? "");
  const [nudgeText, setNudgeText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [lastSpokenNudgeId, setLastSpokenNudgeId] = useState<string | null>(null);
  const [translatingNudges, setTranslatingNudges] = useState(false);
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialRoomCode && !joinCode) setJoinCode(initialRoomCode);
  }, [initialRoomCode, joinCode]);

  const isGone = (err: unknown) => err instanceof ApiError && err.status === 404;
  const messageFor = (err: unknown, fallback: string) =>
    err instanceof Error && err.message ? err.message : fallback;

  useEffect(() => {
    if (!autoSpeak || !onSpeakText || !room || room.nudges.length === 0) return;
    const latest = room.nudges[room.nudges.length - 1];
    if (!latest || latest.id === lastSpokenNudgeId) return;
    setLastSpokenNudgeId(latest.id);
    const spoken = (autoTranslate && translatedMap[latest.id]) || latest.text;
    onSpeakText(`${latest.sender} says: ${spoken}`);
  }, [autoSpeak, autoTranslate, lastSpokenNudgeId, onSpeakText, room, translatedMap]);

  useEffect(() => {
    if (!autoTranslate || !room || room.nudges.length === 0) return;
    let active = true;
    setTranslatingNudges(true);
    const texts = room.nudges.map((n) => n.text);
    void translateBatchWithMayura({ texts, target_language: language })
      .then((res) => {
        if (!active) return;
        const next: Record<string, string> = {};
        room.nudges.forEach((n, idx) => {
          if (res.translations[idx]) next[n.id] = res.translations[idx];
        });
        setTranslatedMap(next);
      })
      .catch(() => {
        /* keep original nudges if Mayura endpoint unavailable */
      })
      .finally(() => {
        if (active) setTranslatingNudges(false);
      });
    return () => {
      active = false;
    };
  }, [autoTranslate, language, room]);

  // Poll live room state every 5 seconds while inside a room so buddies see updates
  useEffect(() => {
    if (!room?.code) return;
    const code = room.code;
    const id = window.setInterval(() => {
      void getCoopRoom(code)
        .then((fresh) => onRoomChange(fresh, memberId))
        .catch((err: unknown) => {
          if (isGone(err)) onRoomExpired?.();
          /* other errors are transient — keep polling */
        });
    }, 5000);
    return () => window.clearInterval(id);
  }, [room?.code, memberId, onRoomChange, onRoomExpired]);

  // Push local status updates (task, checklist progress, timer phase, score) to the room
  useEffect(() => {
    if (!room?.code || !memberId) return;
    const code = room.code;
    const timer = window.setTimeout(() => {
      void syncCoopMember(code, {
        member_id: memberId,
        character,
        tier,
        score,
        task: activeTask || "Getting ready to lock in",
        steps_done: stepsDone,
        steps_total: stepsTotal,
        timer_phase: timerPhase,
      })
        .then((fresh) => onRoomChange(fresh, memberId))
        .catch((err: unknown) => {
          if (isGone(err)) onRoomExpired?.();
        });
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.code, memberId, character, tier, score, activeTask, stepsDone, stepsTotal, timerPhase]);

  async function handleCreateRoom() {
    setLoading(true);
    setError(null);
    try {
      const created = await createCoopRoom({
        host_name: displayName.trim() || "Host",
        character,
        tier,
        score,
        task: activeTask || "Getting ready to lock in",
        steps_done: stepsDone,
        steps_total: stepsTotal,
        timer_phase: timerPhase,
      });
      onRoomChange(created, created.member_id ?? created.members[0]?.id ?? null);
      onToast(`Room ${created.code} created — share the invite link so someone else can join!`);
    } catch (err) {
      setError(messageFor(err, "Could not create the Co-op room. Try again."));
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinRoom() {
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setError("Enter a room code like LOCK-A1B2 first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const joined = await joinCoopRoom(code, {
        name: displayName.trim() || "Buddy",
        character,
        tier,
        score,
        task: activeTask || "Joining squad sprint",
        steps_done: stepsDone,
        steps_total: stepsTotal,
        timer_phase: timerPhase,
      });
      onRoomChange(joined, joined.member_id ?? null);
      onToast(`Joined Co-op Squad Room ${joined.code}!`);
    } catch (err) {
      setError(
        isGone(err) ? `Room ${code} wasn't found — check the code, or create a new room.` : messageFor(err, "Couldn't join the room. Try again."),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAddDemoBuddy() {
    if (!room) return;
    setLoading(true);
    setError(null);
    try {
      const updated = await addCoopDemoBuddy(room.code);
      onRoomChange(updated, memberId);
      onToast("Buddy joined your Lock In room — finish a session together for a Series 2 Squad Card Drop!");
    } catch (err) {
      if (isGone(err)) onRoomExpired?.();
      else setError(messageFor(err, "Could not add a demo buddy. Try again."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendNudge(text: string) {
    if (!room || !memberId || !text.trim()) return;
    setError(null);
    try {
      const updated = await sendCoopNudge(room.code, {
        member_id: memberId,
        message: text.trim(),
        kind: "hype",
      });
      onRoomChange(updated, memberId);
      setNudgeText("");
    } catch (err) {
      if (isGone(err)) onRoomExpired?.();
      else setError(messageFor(err, "Nudge didn't send. Try again."));
    }
  }

  async function copyInviteLink() {
    if (!room) return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "squad");
    url.searchParams.set("room", room.code);
    try {
      await navigator.clipboard.writeText(url.toString());
      onToast(`Invite link copied! Send ${room.code} to a friend.`);
    } catch {
      onToast(`Share code: ${room.code}`);
    }
  }

  return (
    <div className="coop-stack" data-testid="coop-panel">
      <section className="panel coop-hero">
        <div className="coop-kicker">MULTI-PERSON CO-OP · BODY-DOUBLING SQUAD</div>
        <h2 className="section-title">CO-OP LOCK IN ROOMS</h2>
        <p className="muted coop-lead">
          Invite another person to lock in side-by-side with a live room code, shared squad aura, checklist sync, and
          real-time roast nudges. Completing a checklist or timer with 2+ people drops a <b>Series 2 Squad Card</b>!
        </p>

        {serverMode === "mock" && (
          <p className="coop-mode-note" data-testid="coop-mode-note">
            🔌 Demo mode: Sarvam calls use mock data. Squad rooms themselves are real and saved on the server.
          </p>
        )}

        {!room ? (
          <div className="coop-lobby">
            {notice && (
              <p className="coop-notice" role="status" data-testid="coop-room-notice">
                {notice}
              </p>
            )}
            <label className="labs-field">
              <span>Your squad display name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Zain"
                maxLength={32}
                data-testid="coop-name-input"
              />
            </label>

            <div className="coop-lobby-grid">
              <div className="coop-lobby-card">
                <h3>Start a New Room</h3>
                <p className="muted">Generate a shareable room code &amp; invite link in one tap.</p>
                <button
                  type="button"
                  className="btn btn-neon"
                  onClick={() => void handleCreateRoom()}
                  disabled={loading}
                  data-testid="coop-create-btn"
                >
                  {loading ? "Creating…" : "🚀 Create Lock In Room"}
                </button>
              </div>

              <div className="coop-lobby-card">
                <h3>Join Someone Else’s Room</h3>
                <div className="coop-join-row">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="LOCK-XXXX"
                    maxLength={12}
                    data-testid="coop-join-input"
                  />
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => void handleJoinRoom()}
                    disabled={loading || !joinCode.trim()}
                    data-testid="coop-join-btn"
                  >
                    Join →
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="coop-active-bar" data-testid="coop-active-room">
            <div className="coop-code-block">
              <span className="coop-code-label">LIVE ROOM CODE</span>
              <strong className="coop-code-val" data-testid="coop-room-code">
                {room.code}
              </strong>
            </div>
            <div className="coop-room-stats">
              <span className="pill pill-aura">⚡ Squad Aura {room.squad_aura}</span>
              <span className="pill pill-streak">👥 {room.member_count} in room</span>
              <span
                className="pill pill-storage"
                title="Rooms are saved in a SQLite database on the server, so they survive reloads and serverless cold starts (mock/live Sarvam mode does not affect rooms)."
              >
                💾 Saved room · survives reload
              </span>
            </div>
            <div className="coop-room-actions">
              <button type="button" className="btn btn-gold" onClick={() => void copyInviteLink()}>
                📋 Copy Invite Link
              </button>
              <button
                type="button"
                className="btn btn-neon"
                onClick={() => void handleAddDemoBuddy()}
                disabled={loading || room.member_count >= 6}
                data-testid="coop-demo-buddy-btn"
              >
                + Add Demo Buddy
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onRoomChange(null, null)}
              >
                Leave
              </button>
            </div>
          </div>
        )}

        {error && <p className="labs-error">⚠️ {error}</p>}
      </section>

      {room && (
        <>
          <section className="panel">
            <div className="result-head">
              <h3 className="section-title">SQUAD ROSTER ({room.member_count})</h3>
              {room.member_count >= 2 && (
                <span className="coop-bonus-badge">🃏 Series 2 Squad Drop Armed!</span>
              )}
            </div>

            <div className="coop-roster" data-testid="coop-roster">
              {room.members.map((m) => {
                const pct = m.steps_total > 0 ? Math.round((m.steps_done / m.steps_total) * 100) : 0;
                return (
                  <div
                    key={m.id}
                    className={`coop-member-card tier-${m.tier} ${m.id === memberId ? "is-me" : ""}`}
                    data-testid="coop-member"
                  >
                    <div className="coop-member-avatar">
                      <Mascot
                        tier={m.tier}
                        character={m.character}
                        animation={m.timer_phase === "running" ? "focus" : "idle"}
                        className="coop-mascot"
                      />
                    </div>
                    <div className="coop-member-info">
                      <div className="coop-member-name-row">
                        <strong>{m.name}</strong>
                        {m.is_host && <span className="coop-tag">HOST</span>}
                        {m.id === memberId && <span className="coop-tag tag-me">YOU</span>}
                        {m.is_demo && <span className="coop-tag tag-demo">BUDDY</span>}
                      </div>
                      <div className="coop-member-task">{m.task}</div>
                      <div className="coop-member-meta">
                        <span>💪 {m.score}</span>
                        <span>
                          ⏱ {m.timer_phase === "running" ? "FOCUSING" : m.timer_phase.toUpperCase()}
                        </span>
                        <span>
                          ✓ {m.steps_done}/{m.steps_total} steps
                        </span>
                      </div>
                      <div className="steps-progress-bar coop-mini-bar">
                        <div className="steps-progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="result-head">
              <h3 className="section-title">SQUAD NUDGES</h3>
              <div className="coop-nudge-tools">
                {onSpeakText && (
                  <button
                    type="button"
                    className={`btn ${autoSpeak ? "btn-neon" : "btn-ghost"} mayura-toggle-btn`}
                    onClick={() => {
                      const next = !autoSpeak;
                      setAutoSpeak(next);
                      if (next && room.nudges.length > 0) {
                        setLastSpokenNudgeId(room.nudges[room.nudges.length - 1].id);
                      }
                    }}
                    data-testid="coop-tts-toggle"
                  >
                    🔊 {autoSpeak ? "Auto-Speak ON" : "Auto-Speak"}
                  </button>
                )}
                <button
                  type="button"
                  className={`btn ${autoTranslate ? "btn-neon" : "btn-ghost"} mayura-toggle-btn`}
                  onClick={() => setAutoTranslate((prev) => !prev)}
                  data-testid="coop-translate-toggle"
                >
                  🌐{" "}
                  {autoTranslate
                    ? translatingNudges
                      ? "Translating…"
                      : `Mayura → ${LANGUAGE_NAME[language]} ✓`
                    : `Translate → ${LANGUAGE_NAME[language]}`}
                </button>
              </div>
            </div>
            <div className="coop-quick-nudges">
              {QUICK_NUDGES.map((msg) => (
                <button
                  key={msg}
                  type="button"
                  className="quick-task-chip"
                  onClick={() => void handleSendNudge(msg)}
                >
                  {msg}
                </button>
              ))}
            </div>
            <div className="coop-nudge-form">
              <input
                type="text"
                value={nudgeText}
                onChange={(e) => setNudgeText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && nudgeText.trim()) void handleSendNudge(nudgeText);
                }}
                placeholder="Send a custom hype or roast nudge to your squad…"
                maxLength={140}
                data-testid="coop-nudge-input"
              />
              <button
                type="button"
                className="btn btn-neon"
                onClick={() => void handleSendNudge(nudgeText)}
                disabled={!nudgeText.trim()}
                data-testid="coop-nudge-send"
              >
                Send
              </button>
            </div>
            <ul className="coop-nudge-feed" data-testid="coop-nudge-feed">
              {room.nudges.map((n) => {
                const displayNudge = autoTranslate && translatedMap[n.id] ? translatedMap[n.id] : n.text;
                return (
                  <li key={n.id} className={`coop-nudge-item kind-${n.kind}`}>
                    <div className="coop-nudge-body">
                      <b>{n.sender}</b>:{" "}
                      {autoTranslate && translatedMap[n.id] ? (
                        <>
                          <span>{translatedMap[n.id]}</span>
                          <span className="mayura-pill">mayura:v1</span>
                          {translatedMap[n.id] !== n.text && (
                            <span className="muted mayura-orig"> ({n.text})</span>
                          )}
                        </>
                      ) : (
                        n.text
                      )}
                    </div>
                    {onSpeakText && (
                      <button
                        type="button"
                        className="coop-nudge-speak-btn"
                        onClick={() => onSpeakText(`${n.sender} says: ${displayNudge}`)}
                        disabled={playing}
                        aria-label={`Speak nudge from ${n.sender}`}
                        title="Read aloud with Bulbul TTS"
                        data-testid="coop-nudge-speak"
                      >
                        🔊
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

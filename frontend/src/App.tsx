import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getCoopRoom,
  getSessionSarvamKey,
  getStatus,
  playBase64Wav,
  roastVoice,
  submitTask,
  submitVoice,
  translateBatchWithMayura,
  voiceBlobSupported,
} from "./api";
import { AgenticPlanner } from "./components/AgenticPlanner";
import { AboutMe } from "./components/AboutMe";
import { BossFightModal } from "./components/BossFight";
import { BotDrawer } from "./components/BotDrawer";
import { CardBinder } from "./components/CardBinder";
import { CardView } from "./components/CardView";
import { CheckinDialog } from "./components/CheckinDialog";
import { CoopRoomPanel } from "./components/CoopRoomPanel";
import { DEFAULT_PREFLIGHT_ITEMS, LockInChecklist, type PreflightItem } from "./components/LockInChecklist";
import { LandingPage } from "./components/LandingPage";
import { MiniTimer, type TimerSnapshot } from "./components/MiniTimer";
import { Mascot, type MascotAnimation } from "./components/Mascot";
import { OnboardingTour } from "./components/OnboardingTour";
import { RoastCenter } from "./components/RoastCenter";
import { RoastToast, type ActiveRoastToast } from "./components/RoastToast";
import { SarvamLabsPanel } from "./components/SarvamLabsPanel";
import { ModeBadge, SourceBadge } from "./components/SourceBadge";
import { TeachBackModal } from "./components/TeachBack";
import { ToastStack, useToastQueue } from "./components/ToastStack";
import { VisitCounter } from "./components/VisitCounter";
import { FocusTimer, type TimerStatus } from "./components/Timer";
import { TranscriptPanel } from "./components/TranscriptPanel";
import {
  CHECKIN_CONFIG,
  MOMENTUM_CONFIG,
  STREAK_MILESTONE_EVERY,
  parseFocusTarget,
  personaFor,
  speakerFor,
  type CardDropEventType,
  type FocusTarget,
} from "./lib/config";
import {
  checkinCopy,
  checkinDue,
  checklistNudgeDue,
  clearPendingCheckin,
  createCheckinState,
  markCheckinAnswered,
  markCheckinPrompt,
  markChecklistNudge,
  markTeachBackPrompt,
  teachBackDue,
  type CheckinState,
} from "./lib/checkins";
import { CARD_CATALOG, awardCard, cardFromTemplate, findCatalogTemplate } from "./lib/cards";
import { LANGUAGE_NAME, bulbulLanguageCode, defaultBubble, normalizeLanguage, type Language } from "./lib/language";
import { pronounceForTts } from "./lib/source";
import { speakWithBrowser } from "./lib/tts";
import {
  applyMomentumEvent,
  createMomentum,
  momentumHistory,
  resolveMomentum,
  type MomentumEventType,
  type MomentumState,
} from "./lib/momentum";
import {
  AUTO_RULES,
  autoGate,
  browserNotificationPermission,
  buildReminder,
  formatClock,
  loadReminderHistory,
  loadReminderSettings,
  requestBrowserNotificationPermission,
  saveReminderHistory,
  saveReminderSettings,
  showBrowserReminder,
  taskLabel,
  toneForTier,
  type NotificationSupport,
  type Reminder,
  type ReminderScenario,
  type ReminderSettings,
} from "./lib/notifications";
import {
  loadAppSettings,
  loadAwardedEvents,
  loadLedger,
  loadMomentum,
  loadProgress,
  loadTranscript,
  loadWardrobe,
  saveAppSettings,
  saveAwardedEvents,
  saveLedger,
  loadTimer,
  saveTimer,
  saveMomentum,
  saveProgress,
  saveTranscript,
  saveWardrobe,
  type AppSettings,
  type BotWardrobe,
  type LedgerEntry,
} from "./lib/storage";
import { appendTranscript, looksLikeExcuse, type TranscriptEntry, type TranscriptKind } from "./lib/transcript";
import { fireInTabAlert, unlockChime } from "./lib/mobile-alerts";
import { createTimer, pauseTimer, startTimer, type TimerPhase, type TimerState } from "./lib/timer";
import { useDialogFocus } from "./lib/useDialogFocus";
import {
  stateName,
  type AgentPlanResponse,
  type Card,
  type Character,
  type CoopRoomResponse,
  type PrismJudgeResponse,
  type Progress,
  type TaskResponse,
  type Tier,
} from "./types";

type Tab = "home" | "lockin" | "squad" | "cards" | "labs" | "roasts" | "stats";
type CardModalMode = "drop" | "inspect";
type DemoKind = "cooked" | "performative" | "locked";
type ToastAction = "timer" | FocusTarget;

const QUICK_TASKS = [
  "Help me make a 30 min chicken biryani cooking plan",
  "Study RAG embeddings, I keep scrolling",
  "Finish DBMS assignment before midnight",
  "Revise OS deadlocks & scheduling notes",
  "Clean desk and plan this week's sprint",
];

/* ------------------------------- bootstrap -------------------------------- */

function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function readUrlInit() {
  const q = new URLSearchParams(window.location.search);
  const demo = q.get("demo");
  const tabParam = q.get("tab");
  const roomParam = q.get("room")?.trim().toUpperCase() || null;
  const focus = parseFocusTarget(window.location.search);
  const challengeRaw = q.get("challenge");
  const challenge = challengeRaw ? { task: challengeRaw.trim().slice(0, 160), from: (q.get("from") || "A friend").trim().slice(0, 32) } : null;
  const hasDirectWorkspaceParam =
    Boolean(demo) ||
    Boolean(roomParam) ||
    Boolean(focus) ||
    q.has("seed") ||
    q.has("language") ||
    q.has("character");
  const resolvedTab: Tab =
    tabParam === "home" ||
    tabParam === "lockin" ||
    tabParam === "squad" ||
    tabParam === "cards" ||
    tabParam === "labs" ||
    tabParam === "roasts" ||
    tabParam === "stats"
      ? tabParam
      : roomParam
        ? "squad"
        : hasDirectWorkspaceParam
          ? "lockin"
          : "home";
  return {
    demo: (demo === "cooked" || demo === "performative" || demo === "locked" ? demo : null) as DemoKind | null,
    languageParam: q.get("language"),
    characterParam: q.get("character"),
    tab: resolvedTab,
    roomCode: roomParam,
    focus,
    seed: q.get("seed") === "1",
    challenge,
  };
}
type UrlInit = ReturnType<typeof readUrlInit>;

function demoState(demo: DemoKind, character: Character) {
  const base: {
    done: number;
    delayed: number;
    streak: number;
    roastIntensity: number;
    tier: Tier;
    momentumScore: number;
    result: TaskResponse;
  } = {
    done: 0,
    delayed: 0,
    streak: 0,
    roastIntensity: 50,
    tier: "mid",
    momentumScore: 60,
    result: {
      roast: "",
      steps: [],
      first_step_done: "",
      task_type: "lockin",
      bot_state: "",
      bot_tier: "mid",
      score: 0,
      source: "demo",
    },
  };
  if (demo === "cooked") {
    base.delayed = 3;
    base.roastIntensity = 80;
    base.tier = "bad";
    base.momentumScore = 22;
    base.result = {
      roast: "Bro you've been 'about to start' for 3 hours. That's not planning, that's larping.",
      steps: [
        "Open your RAG notes and read one paragraph.",
        "Write one sentence on what an embedding stores.",
        "Set a 10-minute timer and review your notes.",
      ],
      first_step_done: "Cover one small section of it, then summarize it in 5 bullet notes",
      task_type: "summary",
      bot_state: stateName("bad", character),
      bot_tier: "bad",
      score: 0,
      source: "demo",
    };
  } else if (demo === "performative") {
    base.result = {
      roast: "You're doing busy-work around the task, not the task. I see you.",
      steps: ["Put the phone in another room.", "Open the task file and read the prompt once.", "Write the ugliest first draft and send it."],
      first_step_done: "Write a 5-sentence ugly first draft for it right now — no editing allowed",
      task_type: "draft",
      bot_state: stateName("mid", character),
      bot_tier: "mid",
      score: 50,
      source: "demo",
    };
  } else {
    base.done = 5;
    base.streak = 3;
    base.tier = "good";
    base.momentumScore = 86;
    base.result = {
      roast:
        "You are absolutely on fire today — streak blazing and zero larping! Keep that momentum going and own every win.",
      steps: [
        "Open your DBMS notes and read the chapter summary.",
        "Solve three practice problems from the textbook.",
        "Type your final answers into the assignment.",
      ],
      first_step_done: "Write a 5-sentence ugly first draft for it right now — no editing allowed",
      task_type: "draft",
      bot_state: stateName("good", character),
      bot_tier: "good",
      score: 100,
      source: "demo",
    };
  }
  return base;
}

function seedProgress(base: Progress): Progress {
  const now = Date.now();
  const pick = (catalogId: string, offsetMs: number) => {
    const tpl = CARD_CATALOG.find((c) => c.catalogId === catalogId) ?? CARD_CATALOG[0];
    return cardFromTemplate(tpl, { id: `seed:${tpl.catalogId}`, earnedAt: now - offsetMs });
  };
  const seeded = [
    pick("core-girl-boss", 1000),
    pick("spec-monk-sovereign", 2000),
    pick("spec-feynman-sensei", 3000),
    pick("spec-notion-queen", 4000),
    pick("core-performative-girlie", 5000),
    pick("core-cooked-bot", 6000),
  ];
  return { ...base, aura: 225, streak: 3, sessions: 5, lastSessionDate: localDateKey(), cards: seeded };
}

function bootstrap(url: UrlInit) {
  const stored = loadAppSettings();
  const character: Character =
    url.characterParam === "female" ? "female" : url.characterParam === "male" ? "male" : stored.character;
  const demo = url.demo ? demoState(url.demo, character) : null;
  const language: Language = demo
    ? "english"
    : url.languageParam
      ? normalizeLanguage(url.languageParam)
      : stored.language;
  const settings: AppSettings = { ...stored, language, character };

  let progress = loadProgress();
  if (url.seed && progress.cards.length === 0) progress = seedProgress(progress);

  let momentum = loadMomentum();
  if (demo) {
    momentum = {
      ...createMomentum(),
      score: demo.momentumScore,
      mood: demo.tier,
      lastReason: "demo seed",
    };
  }

  return {
    settings,
    progress,
    momentum,
    transcript: loadTranscript(),
    awarded: loadAwardedEvents(),
    wardrobe: loadWardrobe(),
    reminderSettings: loadReminderSettings(),
    reminderHistory: loadReminderHistory(),
    result: demo?.result ?? null,
    activeTask: demo ? "RAG notes" : "",
    planAt: demo ? Date.now() : 0,
    done: demo?.done ?? 0,
    delayed: demo?.delayed ?? 0,
    streak: demo?.streak ?? 0,
    roastIntensity: demo?.roastIntensity ?? 50,
    tab: url.tab,
    focus: url.focus,
    challenge: url.challenge,
  };
}

/** Reminder-shaped object for custom check-in / checklist / Teach Back prompts. */
function buildCopyReminder(
  copy: { title: string; body: string },
  ctx: { tier: Tier; character: Character; stateLabel: string; language: Language; activeTask: string },
): Reminder {
  return {
    scenario: "procrastinating",
    tier: ctx.tier,
    character: ctx.character,
    stateLabel: ctx.stateLabel,
    tone: toneForTier(ctx.tier),
    language: ctx.language,
    title: copy.title,
    body: copy.body,
    taskLabel: taskLabel(ctx.activeTask),
  };
}

/* ------------------------------- small UI --------------------------------- */

function ShareRow({ text, onToast }: { text: string; onToast: (msg: string) => void }) {
  const enc = encodeURIComponent(text);
  const repo = encodeURIComponent("https://github.com/zain22972/lockin");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      onToast("Copied! Paste it anywhere 🫡");
    } catch {
      onToast("Copy blocked — long-press to copy manually");
    }
  }
  return (
    <div className="share-row">
      <button className="share-btn" onClick={copy} type="button">
        📋 Copy
      </button>
      <a className="share-btn wa" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer">
        WhatsApp
      </a>
      <a className="share-btn x" href={`https://twitter.com/intent/tweet?text=${enc}`} target="_blank" rel="noreferrer">
        X
      </a>
      <a className="share-btn li" href={`https://www.linkedin.com/sharing/share-offsite/?url=${repo}`} target="_blank" rel="noreferrer">
        LinkedIn
      </a>
    </div>
  );
}

/* ---------------------------------- App ----------------------------------- */

export default function App() {
  const bootRef = useRef<ReturnType<typeof bootstrap> | null>(null);
  const urlRef = useRef<UrlInit | null>(null);
  if (!bootRef.current || !urlRef.current) {
    urlRef.current = readUrlInit();
    bootRef.current = bootstrap(urlRef.current);
  }
  const boot = bootRef.current;
  const url = urlRef.current;

  /* persisted state */
  const [settings, setSettings] = useState<AppSettings>(boot.settings);
  const [progress, setProgress] = useState<Progress>(boot.progress);
  const [momentum, setMomentum] = useState<MomentumState>(boot.momentum);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>(boot.transcript);
  const [awardedIds, setAwardedIds] = useState<string[]>(boot.awarded);
  const [wardrobe, setWardrobe] = useState<BotWardrobe>(boot.wardrobe);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(boot.reminderSettings);
  const [reminderHistory, setReminderHistory] = useState<number[]>(boot.reminderHistory);

  /* session state */
  const [result, setResult] = useState<TaskResponse | null>(boot.result);
  const [sessionShareVisible, setSessionShareVisible] = useState(false);
  const [activeTask, setActiveTask] = useState(boot.activeTask);
  const [planAt, setPlanAt] = useState(boot.planAt);
  const [done, setDone] = useState(boot.done);
  const [delayed, setDelayed] = useState(boot.delayed);
  const [streak, setStreak] = useState(boot.streak);
  const [roastIntensity, setRoastIntensity] = useState(boot.roastIntensity);
  const [tab, setTab] = useState<Tab>(boot.tab);
  const [taskInput, setTaskInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<boolean[]>(() => Array(boot.result?.steps.length ?? 0).fill(false));
  const [prepChecked, setPrepChecked] = useState<boolean[]>([]);
  const [customStepDraft, setCustomStepDraft] = useState("");
  const [preflightItems, setPreflightItems] = useState<PreflightItem[]>(() =>
    DEFAULT_PREFLIGHT_ITEMS.map((i) => ({ ...i })),
  );
  const [translatingPlan, setTranslatingPlan] = useState(false);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);

  /* timer + live tick */
  const [timerStatus, setTimerStatus] = useState<TimerStatus>({ started: false, running: false });
  const [timerPhase, setTimerPhase] = useState<TimerPhase>("idle");
  const [autoStartCommand, setAutoStartCommand] = useState<{ seq: number; minutes: number } | null>(null);
  const [lastActivityAt, setLastActivityAt] = useState(() => Date.now());
  const [nowTick, setNowTick] = useState(() => Date.now());

  /* multi-person Co-op Squad room */
  const [coopRoom, setCoopRoom] = useState<CoopRoomResponse | null>(null);
  const [coopMemberId, setCoopMemberId] = useState<string | null>(null);

  /* cards */
  const [cardQueue, setCardQueue] = useState<Card[]>([]);
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [cardModalMode, setCardModalMode] = useState<CardModalMode>("drop");
  const [cardModalLocked, setCardModalLocked] = useState(false);
  const [lastAuraGain, setLastAuraGain] = useState(0);

  /* reminders + check-ins + modals */
  const [roastToast, setRoastToast] = useState<ActiveRoastToast | null>(null);
  const roastQueueRef = useRef<ActiveRoastToast[]>([]);
  const { toasts, push: pushToast, done: toastDone, clearInfo: clearInfoToasts } = useToastQueue();
  const showPlainToast = useCallback((msg: string) => pushToast(msg, "info"), [pushToast]);
  /** Small debug hook (tests / console): window.__lockinToast("msg") pushes a toast. */
  useEffect(() => {
    (window as unknown as { __lockinToast?: typeof pushToast }).__lockinToast = pushToast;
  }, [pushToast]);
  const [serverMode, setServerMode] = useState<string | null>(null);
  const [timerSnap, setTimerSnap] = useState<TimerSnapshot | null>(null);
  /** App-owned timer state: tab switches unmount the Timer card, so the session lives here. */
  const [timerState, setTimerState] = useState<TimerState>(() => {
    const saved = loadTimer();
    if (!saved) return createTimer(settings.timerMinutes);
    // A run that finished while the tab was closed: show it as done, don't re-award on reload.
    if (saved.phase === "running" && saved.endsAt !== null && saved.endsAt <= Date.now()) {
      return { ...saved, phase: "completed", remainingMs: 0, endsAt: null };
    }
    return saved;
  });
  useEffect(() => {
    saveTimer(timerState);
  }, [timerState]);
  // Audio contexts need one user gesture before they may play (iOS/Android).
  useEffect(() => {
    const on = () => unlockChime();
    window.addEventListener("pointerdown", on, { once: true });
    return () => window.removeEventListener("pointerdown", on);
  }, []);

  useEffect(() => {
    const el = topbarRef.current;
    if (!el) return;
    const publish = () => document.documentElement.style.setProperty("--topbar-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    window.addEventListener("resize", publish);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", publish);
    };
  }, []);
  const handleTimerStartRef = useRef(handleTimerStart);
  handleTimerStartRef.current = handleTimerStart;
  const handleTimerPauseRef = useRef(handleTimerPause);
  handleTimerPauseRef.current = handleTimerPause;
  const timerCmd: { seq: number; kind: "toggle" } | null = null;
  /** True until the saved squad room has been re-checked on the server (don't wipe it before that). */
  const coopRehydratingRef = useRef(true);
  /** Sticky top bar: the sticky tab rail sits right below it (height published as a CSS var). */
  const topbarRef = useRef<HTMLElement | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>(() => loadLedger());
  const [coopNotice, setCoopNotice] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{ task: string; from: string } | null>(boot.challenge);
  const [permission, setPermission] = useState<NotificationSupport>(() => browserNotificationPermission());
  const [checkinState, setCheckinState] = useState<CheckinState>(() => createCheckinState());
  const [checkinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [teachBackReadyAt, setTeachBackReadyAt] = useState<number | null>(null);
  const [teachBackPassed, setTeachBackPassed] = useState(false);
  const [teachBackOpen, setTeachBackOpen] = useState(false);
  const [bossFightOpen, setBossFightOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    // Auto-show the guided walkthrough once on first visit to the bare site URL (not deep-linked tabs or seeded tests)
    if (window.location.search.trim().length > 0) return false;
    try {
      return window.localStorage.getItem("lockin_tour_seen_v1") !== "1";
    } catch {
      return false;
    }
  });

  function closeTour() {
    setTourOpen(false);
    try {
      window.localStorage.setItem("lockin_tour_seen_v1", "1");
    } catch {
      /* ignore storage errors */
    }
  }
  const [bossFightRound, setBossFightRound] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function openGuideFromCustomize() {
    setDrawerOpen(false);
    setTourOpen(true);
  }

  /* refs that stay synchronous for timers / immediate dedupe */
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const historyRef = useRef<number[]>(boot.reminderHistory);
  const deliveredKeysRef = useRef<Set<string>>(new Set());
  const toastSeqRef = useRef(0);
  const prevDelayedRef = useRef(boot.delayed);
  const delaySeqRef = useRef(0);
  const awardedRef = useRef<string[]>(boot.awarded);
  const ownedCatalogRef = useRef<Set<string>>(
    new Set(
      boot.progress.cards
        .map((c) => c.catalogId ?? findCatalogTemplate(c)?.catalogId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const checkinStateRef = useRef<CheckinState>(checkinState);
  const teachBackPassedRef = useRef(false);
  const tierRef = useRef<Tier>(boot.momentum.mood);
  const characterRef = useRef<Character>(boot.settings.character);
  const hasPlanRef = useRef<boolean>(!!boot.result);
  const autoCtxRef = useRef<{
    settings: ReminderSettings;
    tier: Tier;
    character: Character;
    activeTask: string;
    streak: number;
    language: Language;
  }>({
    settings: boot.reminderSettings,
    tier: boot.momentum.mood,
    character: boot.settings.character,
    activeTask: boot.activeTask,
    streak: boot.progress.streak,
    language: boot.settings.language,
  });
  const checkinCtxRef = useRef({
    result: boot.result,
    checked: [] as boolean[],
    planAt: boot.planAt,
    activeTask: boot.activeTask,
    running: false,
    interval: boot.settings.checkInMinutes,
    language: boot.settings.language,
    tier: boot.momentum.mood,
    character: boot.settings.character,
    stateLabel: stateName(boot.momentum.mood, boot.settings.character),
    teachBackReadyAt: null as number | null,
    teachBackPassed: false,
  });
  const packPanelRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<TaskResponse | null>(boot.result);
  const autoStartSeqRef = useRef(0);
  /** True while a dialog/drawer/card reward is on screen — new prompts wait for it to close. */
  const overlayOpenRef = useRef(false);

  const language = settings.language;
  const character = settings.character;
  const roastTier = settings.roastTier;
  const swearFilter = roastTier === "clean";
  const score = momentum.score;
  const tier = momentum.mood;
  const stateLabel = stateName(tier, character);
  const bubbleText = result ? result.roast : defaultBubble(language, tier, character);
  const resultLanguage = result?.language ?? language;
  const mascotAnimation: MascotAnimation =
    timerPhase === "running" ? "focus" : timerPhase === "paused" ? "paused" : "idle";
  const checkinCopyForLang = useMemo(() => checkinCopy(language), [language]);

  /* keep refs pointing at the latest render values */
  resultRef.current = result;
  tierRef.current = tier;
  characterRef.current = character;
  checkinStateRef.current = checkinState;
  hasPlanRef.current = !!result;
  overlayOpenRef.current = teachBackOpen || bossFightOpen || drawerOpen || activeCard !== null || packOpen;
  autoCtxRef.current = {
    settings: reminderSettings,
    tier,
    character,
    activeTask,
    streak: progress.streak,
    language,
  };
  checkinCtxRef.current = {
    result,
    checked,
    planAt,
    activeTask,
    running: timerStatus.running,
    interval: settings.checkInMinutes,
    language,
    tier,
    character,
    stateLabel,
    teachBackReadyAt,
    teachBackPassed,
  };

  /* --------------------------- persistence effects -------------------------- */
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);
  useEffect(() => {
    saveAppSettings(settings);
  }, [settings]);
  useEffect(() => {
    saveWardrobe(wardrobe);
  }, [wardrobe]);
  useEffect(() => {
    saveMomentum(momentum);
  }, [momentum]);
  useEffect(() => {
    saveTranscript(transcript);
  }, [transcript]);
  useEffect(() => {
    saveAwardedEvents(awardedIds);
  }, [awardedIds]);
  useEffect(() => {
    saveReminderSettings(reminderSettings);
  }, [reminderSettings]);
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme);
  }, [settings.theme]);

  const dismissRoast = useCallback(() => {
    setRoastToast(roastQueueRef.current.shift() ?? null);
  }, []);

  useEffect(() => {
    if (!roastToast) return;
    const id = window.setTimeout(dismissRoast, 8000);
    return () => window.clearTimeout(id);
  }, [roastToast, dismissRoast]);

  useEffect(() => {
    saveLedger(ledger);
  }, [ledger]);

  const pushLedger = useCallback((entry: Omit<LedgerEntry, "id">) => {
    const id = `${entry.unit}-${entry.at}-${Math.random().toString(36).slice(2, 7)}`;
    setLedger((prev) => [{ id, ...entry }, ...prev].slice(0, 60));
  }, []);

  useEffect(() => {
    if (!sessionShareVisible || packOpen || activeCard || cardQueue.length > 0) return;
    const frame = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-testid="session-share-card"]')?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sessionShareVisible, packOpen, activeCard, cardQueue.length]);

  /* honest data-source mode (server key vs BYOK vs mock) — refreshed on mount + when the tab regains focus */
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void getStatus()
        .then((st) => {
          if (alive) setServerMode(st.mode);
        })
        .catch(() => {
          if (alive) setServerMode((prev) => prev ?? "offline");
        });
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  /* persist the active Co-op room so a reload reconnects to the same squad (or offers a fresh one) */
  useEffect(() => {
    try {
      if (coopRoom && coopMemberId) {
        window.localStorage.setItem("lockin_coop_room_v1", JSON.stringify({ code: coopRoom.code, memberId: coopMemberId }));
      } else if (!coopRehydratingRef.current) {
        window.localStorage.removeItem("lockin_coop_room_v1");
      }
    } catch {
      /* storage blocked */
    }
  }, [coopRoom, coopMemberId]);

  useEffect(() => {
    if (url.roomCode) {
      coopRehydratingRef.current = false; // invite links join explicitly
      return;
    }
    let saved: { code: string; memberId: string } | null = null;
    try {
      const raw = window.localStorage.getItem("lockin_coop_room_v1");
      saved = raw ? (JSON.parse(raw) as { code: string; memberId: string }) : null;
    } catch {
      saved = null;
    }
    if (!saved?.code) {
      coopRehydratingRef.current = false;
      return;
    }
    void getCoopRoom(saved.code)
      .then((room) => {
        if (room.members.some((m) => m.id === saved!.memberId)) {
          setCoopRoom(room);
          setCoopMemberId(saved!.memberId);
          showPlainToast(`Reconnected to squad room ${room.code} 👥`);
        } else {
          setCoopNotice(`You were disconnected from ${room.code} (server restarted). Create a new room to keep going.`);
        }
      })
      .catch(() => {
        setCoopNotice(`Your last squad room ${saved!.code} expired on the server. Create a new room — friends just join with the new code.`);
      })
      .finally(() => {
        coopRehydratingRef.current = false;
      });
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const refresh = () => setPermission(browserNotificationPermission());
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  /* ------------------------------ state helpers ----------------------------- */
  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateCheckin = useCallback((next: CheckinState) => {
    checkinStateRef.current = next;
    setCheckinState(next);
  }, []);

  const logTranscript = useCallback((kind: TranscriptKind, text: string, at: number = Date.now()) => {
    setTranscript((prev) => appendTranscript(prev, { at, kind, text }));
  }, []);

  const applyMomentum = useCallback((type: MomentumEventType, note?: string, at: number = Date.now()) => {
    setMomentum((m) => applyMomentumEvent(m, { type, at, note }));
  }, []);

  const awardDrop = useCallback(
    (type: CardDropEventType, id: string, opts?: { at?: number; tier?: Tier; character?: Character }): Card | null => {
      const at = opts?.at ?? Date.now();
      const res = awardCard(
        {
          id,
          type,
          at,
          tier: opts?.tier ?? tierRef.current,
          character: opts?.character ?? characterRef.current,
          useCatalog: true,
        },
        awardedRef.current,
        Math.random,
        ownedCatalogRef.current,
      );
      if (!res.award) return null;
      awardedRef.current = res.awardedIds;
      setAwardedIds(res.awardedIds);
      const card = res.award.card;
      if (card.catalogId) ownedCatalogRef.current.add(card.catalogId);
      pushLedger({ at, unit: "momentum", amount: 0, label: `Card drop: ${card.rarity} “${card.name}”` });
      setProgress((p) => ({ ...p, cards: [card, ...p.cards] }));
      setCardQueue((q) => [...q, card]);
      return card;
    },
    [pushLedger],
  );

  /* -------------------------------- deep links ------------------------------ */
  // eslint-disable-next-line react-hooks/exhaustive-deps -- dismissRoast is stable (useCallback [] setState)
  const goToFocus = useCallback((action: ToastAction) => {
    dismissRoast();
    setTab("lockin");
    if (action === "teachback") {
      if (hasPlanRef.current) setTeachBackOpen(true);
      return;
    }
    if (action === "checkin") {
      if (checkinStateRef.current.pendingSince !== null) setCheckinDialogOpen(true);
      return;
    }
    window.setTimeout(() => {
      const target = action === "task" ? document.getElementById("task-input") : document.getElementById("focus-timer");
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    }, 80);
  }, []);

  const deliverReminder = useCallback(
    (reminder: Reminder, action: ToastAction = "timer") => {
      const id = ++toastSeqRef.current;
      const next = { ...reminder, id, action };
      setRoastToast((cur) => {
        if (cur) {
          roastQueueRef.current = [...roastQueueRef.current, next].slice(-5);
          return cur;
        }
        return next;
      });
      const native = showBrowserReminder(reminder, () => goToFocus(action));
      // No Notification API / blocked / no permission: use channels every phone has.
      if (!native) fireInTabAlert(reminder.title);
      return native;
    },
    [goToFocus],
  );

  /** Native notification only (no toast) — used when the check-in modal is the in-app surface. */
  const deliverNativeOnly = useCallback(
    (reminder: Reminder, action: ToastAction) => showBrowserReminder(reminder, () => goToFocus(action)),
    [goToFocus],
  );

  /* --------------------------- auto roast reminders ------------------------- */
  const tryAuto = useCallback(
    (scenario: ReminderScenario, dedupeKey: string): boolean => {
      if (deliveredKeysRef.current.has(dedupeKey)) return false;
      const ctx = autoCtxRef.current;
      const now = Date.now();
      const gate = autoGate(ctx.settings, historyRef.current, now);
      if (!gate.allowed) return false;

      deliveredKeysRef.current.add(dedupeKey);
      const nextHistory = [...historyRef.current, now].slice(-50);
      historyRef.current = nextHistory;
      setReminderHistory(nextHistory);
      saveReminderHistory(nextHistory);
      deliverReminder(
        buildReminder({
          scenario,
          tier: ctx.tier,
          character: ctx.character,
          task: ctx.activeTask,
          streak: ctx.streak,
          language: ctx.language,
        }),
        "timer",
      );
      return true;
    },
    [deliverReminder],
  );

  const handleTimerState = useCallback((started: boolean, running: boolean) => {
    setTimerStatus((prev) => (prev.started === started && prev.running === running ? prev : { started, running }));
    if (running) setLastActivityAt(Date.now());
  }, []);

  // Task delayed -> nudge immediately (subject to auto toggle, quiet hours and cap).
  useEffect(() => {
    if (delayed > prevDelayedRef.current) {
      delaySeqRef.current += 1;
      tryAuto("task_delayed", `delayed:${delaySeqRef.current}`);
    }
    prevDelayedRef.current = delayed;
  }, [delayed, tryAuto]);

  // Background watch while the tab is open: timer not started -> procrastinating -> streak dying.
  useEffect(() => {
    function tick() {
      if (!reminderSettings.autoEnabled) return;
      const now = Date.now();
      const hasTask = activeTask.trim().length > 0;

      if (
        hasTask &&
        planAt > 0 &&
        !timerStatus.started &&
        !timerStatus.running &&
        now - planAt >= AUTO_RULES.timerNotStartedMs
      ) {
        if (tryAuto("timer_not_started", `timer:${planAt}`)) return;
      }

      if (hasTask && planAt > 0 && !timerStatus.running && now - lastActivityAt >= AUTO_RULES.procrastinatingIdleMs) {
        if (tryAuto("procrastinating", `procrastinate:${planAt}:${lastActivityAt}`)) return;
      }

      const today = localDateKey(new Date(now));
      if (
        progress.streak > 0 &&
        progress.lastSessionDate !== today &&
        new Date(now).getHours() >= AUTO_RULES.streakDyingHour
      ) {
        tryAuto("streak_dying", `streak:${today}`);
      }
    }

    tick();
    const id = window.setInterval(tick, AUTO_RULES.checkIntervalMs);
    return () => window.clearInterval(id);
  }, [
    reminderSettings,
    activeTask,
    planAt,
    timerStatus.started,
    timerStatus.running,
    lastActivityAt,
    progress.streak,
    progress.lastSessionDate,
    tryAuto,
  ]);

  /* ------------------- foreground tick: momentum + check-ins ----------------- */
  useEffect(() => {
    function tick() {
      const now = Date.now();
      setNowTick(now);
      setMomentum((m) => resolveMomentum(m, now));

      const ctx = checkinCtxRef.current;
      let state = checkinStateRef.current;

      // An unanswered check-in past its 2-minute grace is closed; the pending -3 resolves above.
      if (state.pendingSince !== null && now - state.pendingSince > MOMENTUM_CONFIG.graceMs) {
        state = clearPendingCheckin(state);
        updateCheckin(state);
        setCheckinDialogOpen(false);
      }

      // Don't stack a fresh prompt on top of an open drawer/dialog/card reward.
      if (overlayOpenRef.current) return;

      const hasPlan = !!ctx.result && ctx.activeTask.trim().length > 0 && ctx.planAt > 0;
      const hasUnchecked = !!ctx.result && ctx.result.steps.length > 0 && ctx.checked.some((c) => !c);

      if (
        hasPlan &&
        state.pendingSince === null &&
        checkinDue({
          state,
          now,
          planAt: ctx.planAt,
          intervalMinutes: ctx.interval,
          hasPlan,
          hasUnchecked,
          running: ctx.running,
        })
      ) {
        state = markCheckinPrompt(state, now);
        updateCheckin(state);
        setCheckinDialogOpen(true);
        // Pending -3 with a 2-minute grace; answering clears it and gives +3.
        applyMomentum("checkin_ignored", "check-in waiting — answer within 2 min", now);
        const copy = checkinCopy(ctx.language);
        logTranscript("system", `Check-in: “${copy.checkin.title}”`, now);
        deliverNativeOnly(buildCopyReminder(copy.checkin, ctx), "checkin");
      } else if (hasPlan && checklistNudgeDue(state, now, ctx.planAt, hasUnchecked)) {
        state = markChecklistNudge(state, now);
        updateCheckin(state);
        const copy = checkinCopy(ctx.language);
        logTranscript("system", `Checklist nudge: ${copy.checklistNudge.title}`, now);
        deliverReminder(buildCopyReminder(copy.checklistNudge, ctx), "task");
      }

      if (teachBackDue(state, now, ctx.teachBackReadyAt, ctx.teachBackPassed)) {
        state = markTeachBackPrompt(state, now);
        updateCheckin(state);
        const copy = checkinCopy(ctx.language);
        logTranscript("system", `Teach Back prompt: ${copy.teachBack.title}`, now);
        deliverReminder(buildCopyReminder(copy.teachBack, ctx), "teachback");
      }
    }

    tick();
    const id = window.setInterval(tick, CHECKIN_CONFIG.tickMs);
    return () => window.clearInterval(id);
  }, [applyMomentum, deliverNativeOnly, deliverReminder, logTranscript, updateCheckin]);

  /* card pack queue: show drops one at a time, never on top of another modal */
  useEffect(() => {
    if (activeCard !== null || cardQueue.length === 0) return;
    if (teachBackOpen || checkinDialogOpen || bossFightOpen || drawerOpen) return;
    setActiveCard(cardQueue[0]);
    setCardQueue((q) => q.slice(1));
    setCardModalMode("drop");
    setPackOpen(false);
  }, [activeCard, cardQueue, teachBackOpen, checkinDialogOpen, bossFightOpen, drawerOpen]);

  /* deep link from a notification click while the tab was already open / reloaded */
  useEffect(() => {
    const target = url.focus;
    if (!target) return;
    if (target === "task") {
      setTab("lockin");
      window.setTimeout(() => {
        document.getElementById("task-input")?.focus({ preventScroll: true });
      }, 80);
    } else if (target === "teachback") {
      if (boot.result) {
        setTab("lockin");
        setTeachBackOpen(true);
      }
    } else if (target === "checkin") {
      if (checkinStateRef.current.pendingSince !== null) {
        setTab("lockin");
        setCheckinDialogOpen(true);
      }
    }
    const clean = new URL(window.location.href);
    clean.searchParams.delete("focus");
    window.history.replaceState(null, "", clean.toString());
    // Only on first mount: boot never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------------- actions -------------------------------- */
  function applyResult(res: TaskResponse, rawTask: string) {
    const at = Date.now();
    clearInfoToasts(); // the plan itself replaces "Heard …" / loading chatter
    setResult(res);
    setSessionShareVisible(false);
    setActiveTask(rawTask);
    setPlanAt(at);
    setLastActivityAt(at);
    setChecked(Array(res.steps.length).fill(false));
    setPrepChecked(Array(res.prep_items?.length ?? 0).fill(false));
    setCustomStepDraft("");
    setError(null);
    setTab("lockin");
    setTeachBackPassed(false);
    teachBackPassedRef.current = false;
    setTeachBackReadyAt(null);
    setTeachBackOpen(false);
    setBossFightRound(0);
    const fresh = createCheckinState();
    checkinStateRef.current = fresh;
    setCheckinState(fresh);
    setCheckinDialogOpen(false);
    logTranscript("bot_reply", res.roast, at);
    logTranscript("system", `Plan ready: ${res.steps.length} steps for “${rawTask}”.`, at + 1);
  }

  async function runText(override?: string) {
    const task = (override ?? taskInput).trim();
    if (!task) {
      setError("Type the task you keep delaying first.");
      return;
    }
    setLoading(true);
    setError(null);
    const at = Date.now();
    logTranscript("user_prompt", task, at);
    if (looksLikeExcuse(task)) {
      logTranscript("excuse_caught", `“${task}” — sounds like “later” with extra steps. Caught.`, at + 1);
    }
    try {
      const res = await submitTask({
        task,
        roast_intensity: roastIntensity,
        swear_filter: swearFilter,
        character,
        tasks_done: done,
        tasks_delayed: delayed,
        streak,
        language,
        roast_tier: roastTier,
        persona: personaFor(character),
      });
      applyResult(res, task);
      setTaskInput("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Backend unreachable — is it running on :8000?");
    } finally {
      setLoading(false);
    }
  }

  async function runVoice(blob: Blob) {
    setLoading(true);
    setError(null);
    const at = Date.now();
    try {
      const res = await submitVoice(blob, {
        roast_intensity: roastIntensity,
        swear_filter: swearFilter,
        character,
        tasks_done: done,
        tasks_delayed: delayed,
        streak,
        language,
        roast_tier: roastTier,
        persona: personaFor(character),
      });
      const heard = res.transcript?.trim();
      if (heard) {
        logTranscript("voice_task", heard, at);
        if (looksLikeExcuse(heard)) logTranscript("excuse_caught", `“${heard}” — voice note full of “later”. Caught.`, at + 1);
      }
      applyResult(res, res.transcript || taskInput.trim() || "that task");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Voice upload failed — try typing instead.");
    } finally {
      setLoading(false);
    }
  }

  async function toggleRecord() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!voiceBlobSupported()) {
      setError("Voice recording not supported in this browser — type your task instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        void runVoice(blob);
      };
      rec.start();
      setRecording(true);
      setError(null);
    } catch {
      setError("Mic blocked. Allow microphone access or just type your task.");
    }
  }

  async function playCoach() {
    if (playing) return;
    await speakText(result?.roast ?? bubbleText);
  }

  async function speakText(customText: string) {
    const text = customText.trim();
    if (playing || !text) return;
    setPlaying(true);
    setError(null);
    let spoke = false;
    try {
      const spoken = pronounceForTts(text);
      const v = await roastVoice(spoken, language, {
        character,
        persona: personaFor(character),
        roastTier,
        speaker: speakerFor(character, language),
      });
      // Real Bulbul audio (LIVE or BYOK) always wins — it is the natural male/female coach voice.
      if (v.source && v.source !== "mock") {
        await playBase64Wav(v.audio_base64);
        spoke = true;
      }
    } catch (e) {
      /* fall through to browser voice below */
      if (!(e instanceof Error)) setError("Could not play coach voice.");
    }
    if (!spoke) {
      // Mock / offline mode: speak with the best gender-matched voice the browser offers.
      await speakWithBrowser(pronounceForTts(text), bulbulLanguageCode(language), character);
    }
    {
      setPlaying(false);
    }
  }

  function completeSession(at: number) {
    const nextStreak = progress.streak + 1;
    const gain = tier === "good" ? 40 : tier === "mid" ? 25 : 15;
    // Central card-drop engine (rules for checklist_complete), id per session so reloads never duplicate.
    awardDrop("checklist_complete", `session:${progress.sessions + 1}`, { at });
    if (coopRoom && coopRoom.member_count >= 2) {
      awardDrop("coop_session", `coop:${coopRoom.code}:session:${progress.sessions + 1}`, { at: at + 1 });
    }
    if (nextStreak % STREAK_MILESTONE_EVERY === 0) {
      awardDrop("streak_milestone", `streak:${nextStreak}`, { at: at + 2 });
    }
    setProgress((p) => ({
      ...p,
      aura: p.aura + gain,
      streak: p.streak + 1,
      sessions: p.sessions + 1,
      lastSessionDate: localDateKey(new Date(at)),
    }));
    setDone((d) => d + 1);
    setStreak(nextStreak);
    setLastActivityAt(at);
    setLastAuraGain(gain);
    setSessionShareVisible(true);
    logTranscript("system", `Lock In session complete! +${gain} aura · streak ${nextStreak} 🔥 · +10 momentum.`, at);
    pushLedger({ at, unit: "aura", amount: gain, label: `Lock In session complete (${tier} mood)` });
    pushLedger({ at: at + 1, unit: "momentum", amount: 10, label: "Focus timer completed" });
  }

  function handleTimerComplete() {
    const at = Date.now();
    applyMomentum("timer_done", "timer done", at);
    logTranscript("system", "Focus timer completed — +10 momentum.", at);
    setTeachBackReadyAt((prev) => prev ?? at);
    completeSession(at);
  }

  function handleTimerStart() {
    applyMomentum("timer_started", "timer started");
    setSessionShareVisible(false);
    setLastActivityAt(Date.now());
  }

  function handleTimerPause() {
    applyMomentum("pause");
    setLastActivityAt(Date.now());
  }

  function handleTimerAbandon() {
    applyMomentum("abandon", "timer reset before finishing");
    applyMomentum("timer_reset");
    logTranscript("system", "Timer reset before finishing — abandon penalty pending (2-min grace).");
  }

  function toggleStep(index: number) {
    const at = Date.now();
    const next = checked.map((c, i) => (i === index ? !c : c));
    setChecked(next);
    setLastActivityAt(at);
    if (!next[index]) return;
    applyMomentum("task_checked", "task checked", at);
    const all =
      !!result && result.steps.length > 0 && next.length === result.steps.length && next.every(Boolean);
    if (all) {
      awardDrop("checklist_complete", `checklist:${planAt || at}`, { at });
      if (coopRoom && coopRoom.member_count >= 2) {
        awardDrop("coop_session", `coop:${coopRoom.code}:checklist:${planAt || at}`, { at: at + 1 });
      }
      setTeachBackReadyAt((prev) => prev ?? at);
      logTranscript("system", "All checklist steps done — card drop + Teach Back unlocked.", at);
    }
  }

  function addCustomPlanStep() {
    const clean = customStepDraft.trim();
    if (!clean || !result) return;
    setResult((prev) => (prev ? { ...prev, steps: [...prev.steps, clean] } : prev));
    setChecked((prev) => [...prev, false]);
    setCustomStepDraft("");
    setLastActivityAt(Date.now());
    logTranscript("system", `Added custom step to Lock In checklist: “${clean}”.`);
  }

  function togglePreflightItem(id: string) {
    setPreflightItems((prev) => prev.map((it) => (it.id === id ? { ...it, done: !it.done } : it)));
    setLastActivityAt(Date.now());
  }

  function addPreflightItem(text: string) {
    setPreflightItems((prev) => [...prev, { id: `pf-${Date.now()}`, text, done: false }]);
    setLastActivityAt(Date.now());
  }

  function resetPreflightItems() {
    setPreflightItems(DEFAULT_PREFLIGHT_ITEMS.map((i) => ({ ...i })));
  }

  function handleLaunchAgentPlan(plan: AgentPlanResponse, autoStartTimer: boolean) {
    const at = Date.now();
    logTranscript("user_prompt", plan.utterance, at);
    const taskRes: TaskResponse = {
      roast: plan.agent_reply,
      steps: plan.steps,
      first_step_done: plan.first_step_done,
      task_type: plan.category,
      bot_state: stateLabel,
      bot_tier: tier,
      score,
      source: plan.source,
      language: plan.language,
      prep_label: plan.prep_label,
      prep_items: plan.prep_items,
      plan_title: plan.title,
      recommended_timer_minutes: plan.recommended_timer_minutes,
    };
    applyResult(taskRes, plan.utterance);
    patchSettings({ timerMinutes: plan.recommended_timer_minutes });
    logTranscript(
      "system",
      `Agent built ${plan.category} plan “${plan.title}” (${plan.recommended_timer_minutes}m timer, ${plan.prep_items.length} prep items).`,
      at + 2,
    );
    if (autoStartTimer) {
      autoStartSeqRef.current += 1;
      setAutoStartCommand({ seq: autoStartSeqRef.current, minutes: plan.recommended_timer_minutes });
      logTranscript("system", `Agent started your ${plan.recommended_timer_minutes}-minute Focus Timer automatically.`, at + 3);
    }
    window.setTimeout(() => {
      document.querySelector(".result-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  }

  const handleCoopRoomChange = useCallback((nextRoom: CoopRoomResponse | null, nextMemberId: string | null) => {
    setCoopRoom(nextRoom);
    setCoopMemberId(nextMemberId);
    if (nextRoom) setCoopNotice(null);
  }, []);

  const handleCoopRoomExpired = useCallback(() => {
    const code = coopRoom?.code;
    setCoopRoom(null);
    setCoopMemberId(null);
    setCoopNotice(
      `Squad room ${code ?? ""} is no longer available on the server (it was reset). Create a new room — friends just join with the new code.`.trim(),
    );
    pushToast("Your squad room reset on the server — create a new one to keep locking in together.", "error");
  }, [coopRoom?.code, pushToast]);

  function handleClaimStarterPack() {
    const card = awardDrop("checklist_complete", "starter:pack");
    if (card) {
      logTranscript("system", `Free Starter Pack claimed — pulled ${card.rarity} “${card.name}”!`);
      showPlainToast(`🎁 Starter pack opened: ${card.rarity} “${card.name}” added to your binder!`);
    }
  }

  function answerCheckin(started: boolean) {
    const at = Date.now();
    const pendingAt = checkinStateRef.current.pendingSince ?? at;
    updateCheckin(markCheckinAnswered(checkinStateRef.current, at));
    setCheckinDialogOpen(false);
    applyMomentum("checkin_answered", "check-in answered", at);
    pushLedger({ at, unit: "momentum", amount: 3, label: "Check-in answered" });
    awardDrop("checkin_answered", `checkin:${pendingAt}`, { at });
    logTranscript("system", `Check-in answered: ${started ? "started!" : "not yet"} · +3 momentum.`, at);
    if (started) goToFocus("timer");
  }

  function handleTeachBackPass(prism?: PrismJudgeResponse) {
    if (teachBackPassedRef.current) return;
    teachBackPassedRef.current = true;
    const at = Date.now();
    setTeachBackPassed(true);
    applyMomentum("teach_back_pass", "Teach Back passed", at);
    pushLedger({ at, unit: "momentum", amount: 10, label: "Teach Back passed" });
    awardDrop("teach_back_pass", `teachback:${planAt || at}`, { at });
    const prismNote = prism
      ? ` (Sarvam Prism: ${prism.mastery_pct}% mastery · ${prism.card_boost.replace("_", " ")})`
      : "";
    logTranscript("bot_reply", `Teach Back passed — you actually understood it.${prismNote} +10 momentum.`, at);
  }

  const translateRef = useRef(handleTranslateActivePlan);
  translateRef.current = handleTranslateActivePlan;
  const prevLangRef = useRef<Language>(language);
  useEffect(() => {
    const prev = prevLangRef.current;
    prevLangRef.current = language;
    if (prev === language) return;
    // Language switched while a plan is on screen → translate the existing roast + steps (no re-plan).
    if (resultRef.current && (resultRef.current.language ?? prev) !== language) {
      void translateRef.current();
    }
  }, [language]);

  function startGuidedDemo() {
    closeTour();
    setTab("lockin");
    setChallenge(null);
    setTaskInput("Study RAG, I keep scrolling");
    window.setTimeout(() => {
      const input = document.getElementById("task-input");
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (input instanceof HTMLElement) input.focus({ preventScroll: true });
    }, 80);
  }

  useEffect(() => {
    if (challenge) document.title = `${challenge.from} challenged you on LOCK IN: ${challenge.task}`;
  }, [challenge]);

  function acceptChallenge() {
    if (!challenge) return;
    const task = challenge.task;
    setChallenge(null);
    setTab("lockin");
    void runText(task);
  }

  function challengeShareUrl(task: string): string {
    const u = new URL(window.location.origin + "/");
    u.searchParams.set("challenge", task.slice(0, 120));
    u.searchParams.set("from", "Zain");
    u.searchParams.set("tab", "lockin");
    return u.toString();
  }

  async function copyChallenge(task: string) {
    const url = challengeShareUrl(task);
    try {
      await navigator.clipboard.writeText(`I'm Locking In on “${task}” 🔒 Can you beat my focus? ${url}`);
      pushToast("Challenge link copied — send it to a friend!");
    } catch {
      pushToast(`Share this challenge link: ${url}`);
    }
  }

  async function handleTranslateActivePlan() {
    const result = resultRef.current;
    if (!result || translatingPlan) return;
    setTranslatingPlan(true);
    try {
      const prepCount = result.prep_items?.length ?? 0;
      const stepCount = result.steps.length;
      const batch = [
        result.roast,
        result.first_step_done,
        ...(result.prep_items ?? []),
        ...result.steps,
      ];
      const res = await translateBatchWithMayura({
        texts: batch,
        target_language: language,
      });
      const out = res.translations;
      const nextRoast = out[0] ?? result.roast;
      const nextFirst = out[1] ?? result.first_step_done;
      const nextPrep = prepCount > 0 ? out.slice(2, 2 + prepCount) : result.prep_items;
      const nextSteps = out.slice(2 + prepCount, 2 + prepCount + stepCount);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              roast: nextRoast,
              first_step_done: nextFirst,
              prep_items: nextPrep,
              steps: nextSteps.length ? nextSteps : prev.steps,
              language,
              source: `${prev.source} + mayura:v1`,
            }
          : prev,
      );
      showPlainToast(`Plan translated → ${LANGUAGE_NAME[language]} via Sarvam Mayura!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mayura translation failed.");
    } finally {
      setTranslatingPlan(false);
    }
  }

  function handleLaunchDictateChecklist(title: string, steps: string[]) {
    const now = Date.now();
    const cleanSteps = steps.length ? steps : [title];
    const nextResult: TaskResponse = {
      roast: "Sarvam Dictate stripped the filler words. Zero excuses — hit step 1 right now.",
      steps: cleanSteps,
      first_step_done: cleanSteps[0],
      task_type: "dictate",
      bot_state: stateLabel,
      bot_tier: tier,
      score,
      source: "sarvam-dictate",
      language,
      plan_title: `Dictated Sprint: ${title.slice(0, 48)}`,
    };
    setActiveTask(title);
    setTaskInput(title);
    setResult(nextResult);
    setChecked(cleanSteps.map(() => false));
    setPrepChecked([]);
    setPlanAt(now);
    setTeachBackPassed(false);
    teachBackPassedRef.current = false;
    setTab("lockin");
    logTranscript("system", `Loaded ${cleanSteps.length} steps from Sarvam Dictate into Lock In.`, now);
    showPlainToast(`Dictate checklist (${cleanSteps.length} steps) loaded into Lock In!`);
  }

  function handleBossFightComplete(answer: string) {
    const at = Date.now();
    const round = bossFightRound + 1;
    setBossFightRound(round);
    setBossFightOpen(false);
    awardDrop("boss_fight_revision_complete", `bossfight:${planAt || at}:${round}`, { at });
    logTranscript("user_prompt", `Boss Fight revision (round ${round}): ${answer}`, at);
    logTranscript("system", `Boss Fight revision round ${round} cleared — card drop triggered.`, at + 1);
  }

  function closeActiveCard() {
    setActiveCard(null);
    setPackOpen(false);
    setCardModalLocked(false);
    setLastAuraGain(0);
  }

  function inspectBinderCard(card: Card, opts?: { locked?: boolean }) {
    setLastAuraGain(0);
    setCardModalMode("inspect");
    setCardModalLocked(!!opts?.locked);
    setActiveCard(card);
    setPackOpen(true);
  }

  function handleSendDocTaskToLockIn(suggestedTask: string) {
    setTaskInput(suggestedTask);
    setTab("lockin");
    showPlainToast("Parsed study task loaded into composer — tap ➤ to Lock In!");
    window.setTimeout(() => {
      const el = document.getElementById("task-input");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLElement) el.focus({ preventScroll: true });
    }, 80);
  }

  async function enableAlerts() {
    setReminderSettings((prev) => ({ ...prev, autoEnabled: true }));
    if (permission === "default") {
      const next = await requestBrowserNotificationPermission();
      setPermission(next);
    }
  }

  /** Manual demo: always shows the in-app toast; also fires a browser alert if allowed. Bypasses cap/quiet. */
  function sendDemo(scenario: ReminderScenario): string {
    const reminder = buildReminder({
      scenario,
      tier,
      character,
      task: activeTask.trim() || "RAG notes",
      streak: progress.streak,
      language,
    });
    const nativeSent = deliverReminder(reminder, "timer");
    if (nativeSent) return "Sent: in-app toast + browser notification.";
    if (permission === "denied") return "Sent in-app toast only — browser alerts are blocked in browser settings.";
    if (permission === "unsupported") return "Sent in-app toast only — this browser has no Notification API.";
    return "Sent in-app toast only — click “Enable browser alerts” to add desktop pings.";
  }

  function resetReminderHistory() {
    historyRef.current = [];
    setReminderHistory([]);
    saveReminderHistory([]);
  }

  function cardShareText(card: Card) {
    return `I just pulled a ${card.rarity} "${card.name}" card on LOCK IN 🔒 (${card.type} type · ${card.hp} HP). Stop larping. Lock in. #SarvamAI @SarvamAI @SarvamForDevs`;
  }

  function resultShareText() {
    const r = result;
    return r
      ? `LOCK IN session complete · ${progress.aura} Aura · ${progress.streak} streak · ${stateLabel} bot. "${r.roast}" Stop larping. Lock in. ${window.location.origin}`
      : `LOCK IN · ${progress.aura} Aura · ${progress.streak} streak · ${stateLabel} bot. Stop larping. Lock in. ${window.location.origin}`;
  }

  async function copySessionResult() {
    try {
      await navigator.clipboard.writeText(resultShareText());
      showPlainToast("Session result copied — task details stay private.");
    } catch {
      showPlainToast("Copy blocked — long-press the result card text to copy it.");
    }
  }

  useDialogFocus(activeCard !== null, packPanelRef, closeActiveCard);

  /* ---------------------------------- render -------------------------------- */
  return (
    <div className={`app tab-${tab}`}>
      {/* ---------- TOP BAR ---------- */}
      <header className="topbar" ref={topbarRef}>
        <button
          type="button"
          className="brand brand-btn"
          onClick={() => setTab("home")}
          aria-label="LOCK IN Overview"
        >
          LOCK<span>IN</span>
        </button>
        <div className="top-stats">
          <ModeBadge
            mode={serverMode}
            byok={Boolean(getSessionSarvamKey())}
            testId="header-mode-badge"
          />
          <span className="pill pill-aura header-stat-pill" title="Aura" data-testid="header-aura">
            ⚡ {progress.aura}
          </span>
          <span className="pill pill-momentum header-stat-pill" title="Momentum" data-testid="header-momentum">
            💪 {score}
          </span>
          <span className="pill pill-streak header-stat-pill" title="Streak" data-testid="header-streak">
            🔥 {progress.streak}
          </span>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="header-guide-btn"
            onClick={() => setTourOpen(true)}
            aria-haspopup="dialog"
            data-testid="header-guide"
          >
            ? Guide
          </button>
          <button
            type="button"
            className="customize-btn"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            data-testid="open-drawer"
          >
            🎛 Customize Bot
          </button>
        </div>
      </header>

      {/* ---------- TABS ---------- */}
      <MiniTimer
        snap={timerSnap}
        visible={tab !== "lockin"}
        onOpen={() => setTab("lockin")}
        onTogglePause={() => {
          // App-level pause/resume so it works even while the Timer card is unmounted (other tabs).
          const stamp = Date.now();
          setTimerState((prev) => {
            if (prev.phase === "running") {
              handleTimerPauseRef.current();
              return pauseTimer(prev, stamp);
            }
            if (prev.phase === "paused") {
              handleTimerStartRef.current();
              return startTimer(prev, stamp);
            }
            return prev;
          });
        }}
      />

      <nav className="tabs" role="tablist" aria-label="LOCK IN sections">
        {(["home", "lockin", "squad", "cards", "labs", "roasts", "stats"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`tab ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t === "home"
              ? "✨ Overview"
              : t === "lockin"
                ? "🔒 Lock In"
                : t === "squad"
                  ? `👥 Squad${coopRoom ? ` ${coopRoom.member_count}` : ""}`
                  : t === "cards"
                    ? `🃏 Cards${progress.cards.length ? ` ${progress.cards.length}` : ""}`
                    : t === "labs"
                      ? "🧪 Labs"
                      : t === "roasts"
                        ? "🔔 Roasts"
                        : "📊 Stats"}
          </button>
        ))}
      </nav>


      {error && (
        <div className="error-banner" role="alert">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss error" type="button">
            ✕
          </button>
        </div>
      )}

      {/* ---------- LANDING / OVERVIEW TAB ---------- */}
      {tab === "home" && (
        <LandingPage
          language={language}
          character={character}
          customization={wardrobe[character]}
          tier={tier}
          cardsOwned={
            new Set(
              progress.cards
                .map((c) => c.catalogId ?? findCatalogTemplate(c)?.catalogId)
                .filter((id): id is string => Boolean(id)),
            ).size
          }
          onEnterWorkspace={(targetTab = "lockin") => setTab(targetTab)}
          onOpenCustomize={() => setDrawerOpen(true)}
        />
      )}
      {tab === "home" && (
        <details className="landing-about-details">
          <summary>About the maker</summary>
          <AboutMe />
        </details>
      )}

      {/* ---------- LOCK IN TAB ---------- */}
      {tab === "lockin" && (
        <div className="lockin-stack">
          {challenge && (
            <div className="challenge-banner" data-testid="challenge-banner" role="status">
              <span>
                ⚔️ <b>{challenge.from}</b> challenged you: “<b>{challenge.task}</b>” — beat their focus?
              </span>
              <div className="challenge-actions">
                <button type="button" className="btn btn-neon" onClick={acceptChallenge} data-testid="accept-challenge">
                  Accept &amp; Lock In →
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setChallenge(null)}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {coopRoom && (
            <div className="coop-banner-mini" data-testid="coop-live-banner">
              <span>
                👥 Co-op Room <b>{coopRoom.code}</b> · {coopRoom.member_count} locked in · ⚡ Squad Aura{" "}
                {coopRoom.squad_aura}
              </span>
              <button type="button" className="btn btn-ghost coop-banner-btn" onClick={() => setTab("squad")}>
                Open Squad →
              </button>
            </div>
          )}

          <div className="lockin-main">
          <section className={`stage tier-${tier} char-${character}`} data-testid="stage">
            <div className="state-badge">
              <span className={`tier-dot tier-dot-${tier}`} />
              {stateLabel} · <span data-testid="momentum-score">{score}</span> <small>/100</small>
            </div>
            {checkinState.pendingSince !== null && !checkinDialogOpen && (
              <button
                type="button"
                className="pending-checkin"
                onClick={() => setCheckinDialogOpen(true)}
                data-testid="pending-checkin"
              >
                ⏰ Check-in waiting: “{checkinCopyForLang.checkin.title}” — answer now (+3 momentum)
              </button>
            )}
            <div className="mascot-wrap">
              <Mascot
                tier={tier}
                character={character}
                customization={wardrobe[character]}
                animation={mascotAnimation}
              />
            </div>
            <div className={`bubble tier-${tier}`} aria-live="polite">
              {loading ? "Cooking your roast…" : bubbleText}
            </div>
            {result?.transcript && (
              <div className="heard">
                🎙 Heard: “{result.transcript}”{" "}
                <SourceBadge source={result.transcript_source} mode={serverMode} compact prefix="via" testId="heard-source" />
              </div>
            )}
          </section>
          </div>

          <div className="lockin-side">

          {result && !loading && (
            <section className="panel result-panel">
              <div className="result-head">
                <h2 className="section-title">{result.plan_title ? result.plan_title.toUpperCase() : "YOUR LOCK IN PLAN"}</h2>
                <div className="result-head-actions">
                  <button
                    className="btn btn-ghost mayura-plan-btn"
                    onClick={() => void handleTranslateActivePlan()}
                    disabled={translatingPlan}
                    type="button"
                    data-testid="translate-plan-btn"
                  >
                    {translatingPlan ? "🌐 Translating…" : `🌐 ${LANGUAGE_NAME[language]}`}
                  </button>
                  <button className="voice-btn" onClick={() => void playCoach()} disabled={playing} type="button">
                    {playing ? "🔊 Playing…" : "▶ Play roast voice"}
                  </button>
                </div>
              </div>

              {result.prep_items && result.prep_items.length > 0 && (
                <div className="plan-prep-box" data-testid="plan-prep-box">
                  <div className="plan-prep-label">{result.prep_label ?? "Prep & Ingredients"}</div>
                  <ul className="plan-prep-list">
                    {result.prep_items.map((item, idx) => (
                      <li key={idx} className={prepChecked[idx] ? "prep-done" : ""}>
                        <label>
                          <input
                            type="checkbox"
                            checked={!!prepChecked[idx]}
                            onChange={() =>
                              setPrepChecked((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                            }
                          />
                          <span>{item}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.steps.length > 0 && (
                <div className="steps-progress" aria-label="Checklist progress">
                  <div className="steps-progress-bar">
                    <div
                      className="steps-progress-fill"
                      style={{
                        width: `${Math.round((checked.filter(Boolean).length / result.steps.length) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="steps-progress-label">
                    {checked.filter(Boolean).length}/{result.steps.length} done
                  </span>
                </div>
              )}

              <ul className="steps">
                {result.steps.map((step, i) => (
                  <li key={i} className={checked[i] ? "step-done" : ""}>
                    <label>
                      <input type="checkbox" checked={!!checked[i]} onChange={() => toggleStep(i)} />
                      <span className="step-num">{i + 1}</span>
                      <span className="step-text">{step}</span>
                    </label>
                  </li>
                ))}
              </ul>

              <div className="checklist-add-row plan-add-step">
                <input
                  type="text"
                  className="checklist-add-input"
                  value={customStepDraft}
                  onChange={(e) => setCustomStepDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomPlanStep();
                    }
                  }}
                  placeholder="Add a custom step to this Lock In checklist…"
                  maxLength={140}
                  aria-label="Add custom step to plan"
                  data-testid="plan-add-step-input"
                />
                <button
                  type="button"
                  className="btn btn-ghost checklist-add-btn"
                  onClick={addCustomPlanStep}
                  disabled={!customStepDraft.trim()}
                  data-testid="plan-add-step-btn"
                >
                  + Step
                </button>
              </div>

              <div className="first-step">
                <div className="first-step-label">FIRST STEP — DO THIS RIGHT NOW</div>
                <div className="first-step-text">{result.first_step_done}</div>
                <span className="task-type">task type: {result.task_type}</span>
              </div>

              <div className="plan-actions">
                <button
                  type="button"
                  className={`btn ${teachBackPassed ? "btn-ghost" : "btn-neon"}`}
                  onClick={() => setTeachBackOpen(true)}
                  data-testid="open-teachback"
                >
                  🧠 {teachBackPassed ? "Teach Back passed ✓" : "Teach Back"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setBossFightOpen(true)}
                  data-testid="open-bossfight"
                >
                  ⚔️ Boss Fight Revision
                </button>
              </div>

              <div className="source-line" data-testid="result-source-line">
                <SourceBadge source={result.source} mode={serverMode} prefix="powered by" testId="result-source" /> ·{" "}
                {LANGUAGE_NAME[resultLanguage]}
              </div>

              <button
                type="button"
                className="btn btn-pink challenge-share-btn"
                onClick={() => void copyChallenge(activeTask || result.first_step_done)}
                data-testid="challenge-share"
              >
                ⚔️ Challenge a friend (share link)
              </button>
              {sessionShareVisible && (
                <section className="session-share-card" data-testid="session-share-card" aria-label="Session result card">
                  <div className="session-share-kicker">SESSION COMPLETE · SHARE CARD</div>
                  <div className="session-share-stats">
                    <div>
                      <span>⚡ Aura</span>
                      <strong>{progress.aura}</strong>
                    </div>
                    <div>
                      <span>🔥 Streak</span>
                      <strong>{progress.streak}</strong>
                    </div>
                    <div>
                      <span>🤖 Bot state</span>
                      <strong>{stateLabel}</strong>
                    </div>
                  </div>
                  <blockquote className="session-share-roast">“{result.roast}”</blockquote>
                  <a className="session-share-link" href={window.location.origin} target="_blank" rel="noreferrer">
                    {window.location.origin}
                  </a>
                  <div className="share-row session-share-actions">
                    <a
                      className="share-btn wa"
                      href={`https://wa.me/?text=${encodeURIComponent(resultShareText())}`}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="session-share-whatsapp"
                    >
                      WhatsApp
                    </a>
                    <a
                      className="share-btn x"
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(resultShareText())}`}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="session-share-x"
                    >
                      X
                    </a>
                    <button
                      className="share-btn"
                      onClick={() => void copySessionResult()}
                      type="button"
                      data-testid="session-share-copy"
                    >
                      Copy
                    </button>
                  </div>
                </section>
              )}
            </section>
          )}

          <FocusTimer
            initialMinutes={settings.timerMinutes}
            onComplete={handleTimerComplete}
            onEarlyDone={handleTimerComplete}
            onStart={handleTimerStart}
            onPause={handleTimerPause}
            onAbandon={handleTimerAbandon}
            onMinutesChange={(m) => patchSettings({ timerMinutes: m })}
            onStateChange={handleTimerState}
            onPhaseChange={setTimerPhase}
            autoStartCommand={autoStartCommand}
            onSnapshot={setTimerSnap}
            command={timerCmd}
            state={timerState}
            onTimerState={setTimerState}
          />

          {!result && !loading && (
            <LockInChecklist
              items={preflightItems}
              onToggle={togglePreflightItem}
              onAdd={addPreflightItem}
              onReset={resetPreflightItems}
            />
          )}

          {/* task composer — on mobile this sits right under the character and glows until a task is dropped */}
          <section
            className={`composer-wrap ${!result && !loading ? "composer-cta" : ""}`}
            data-testid="composer"
            data-cta={!result && !loading ? "on" : "off"}
          >
            <label className="composer-label" htmlFor="task-input">
              {recording ? "🎙 Listening… tap ■ to stop" : "Drop the task you keep delaying"}
              {!result && !loading ? <span className="composer-cta-hint">👇 type or tap 🎙 — start here</span> : null}
            </label>
            <div className="composer">
              <input
                id="task-input"
                className="task-input"
                data-testid="task-input"
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !loading) void runText();
                }}
                placeholder={recording ? "Listening to your voice…" : "e.g. study RAG embeddings, I keep scrolling"}
                disabled={loading}
                maxLength={500}
              />
              <button
                className="send-btn"
                onClick={() => void runText()}
                disabled={loading || !taskInput.trim()}
                aria-label="Lock in task"
                type="button"
              >
                {loading && !recording ? "…" : "➤"}
              </button>
              <button
                className={`mic-btn ${recording ? "recording" : ""}`}
                onClick={() => void toggleRecord()}
                disabled={loading}
                aria-label={recording ? "Stop recording" : "Record voice task"}
                type="button"
              >
                {recording ? "■" : "🎙"}
              </button>
            </div>
            {!taskInput.trim() && !loading && (
              <div className="quick-tasks" aria-label="Example tasks">
                {QUICK_TASKS.slice(0, 2).map((qt) => (
                  <button
                    key={qt}
                    type="button"
                    className="quick-task-chip"
                    onClick={() => setTaskInput(qt)}
                  >
                    {qt}
                  </button>
                ))}
              </div>
            )}
          </section>

          <AgenticPlanner
            character={character}
            language={language}
            roastTier={roastTier}
            botState={stateLabel}
            serverMode={serverMode}
            onLaunchPlan={handleLaunchAgentPlan}
            onToast={showPlainToast}
          />

          <TranscriptPanel entries={transcript} />
          </div>
        </div>
      )}

      {/* ---------- CO-OP SQUAD TAB ---------- */}
      {tab === "squad" && (
        <CoopRoomPanel
          room={coopRoom}
          memberId={coopMemberId}
          initialRoomCode={url.roomCode}
          character={character}
          language={language}
          tier={tier}
          score={score}
          activeTask={activeTask}
          stepsDone={result ? checked.filter(Boolean).length : preflightItems.filter((i) => i.done).length}
          stepsTotal={result ? result.steps.length : preflightItems.length}
          timerPhase={timerPhase}
          onRoomChange={handleCoopRoomChange}
          onToast={showPlainToast}
          onRoomExpired={handleCoopRoomExpired}
          notice={coopNotice}
          serverMode={serverMode}
          playing={playing}
          onSpeakText={(txt) => void speakText(txt)}
        />
      )}

      {/* ---------- CARDS TAB ---------- */}
      {tab === "cards" && (
        <CardBinder
          cards={progress.cards}
          onInspect={inspectBinderCard}
          starterClaimed={awardedIds.includes("starter:pack")}
          onClaimStarterPack={handleClaimStarterPack}
        />
      )}

      {/* ---------- SARVAM LABS TAB (DOCUMENT AI + VOICE AGENT SKELETONS) ---------- */}
      {tab === "labs" && (
        <SarvamLabsPanel
          character={character}
          language={language}
          roastTier={roastTier}
          botState={stateLabel}
          activeTask={activeTask}
          serverMode={serverMode}
          onSendTaskToLockIn={handleSendDocTaskToLockIn}
          onLaunchChecklist={handleLaunchDictateChecklist}
          onToast={showPlainToast}
        />
      )}

      {/* ---------- ROASTS / NOTIFICATIONS TAB ---------- */}
      {tab === "roasts" && (
        <RoastCenter
          settings={reminderSettings}
          onSettingsChange={setReminderSettings}
          permission={permission}
          onEnable={enableAlerts}
          history={reminderHistory}
          tier={tier}
          character={character}
          stateLabel={stateLabel}
          activeTask={activeTask}
          streak={progress.streak}
          language={language}
          onDemo={sendDemo}
          onResetHistory={resetReminderHistory}
        />
      )}

      {/* ---------- STATS TAB ---------- */}
      {tab === "stats" && (
        <section className="panel">
          <h2 className="section-title">YOUR STATS</h2>
          <div className="stats-mode-row">
            <span>Connection mode</span>
            <ModeBadge mode={serverMode} byok={Boolean(getSessionSarvamKey())} />
          </div>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-num">💪 {score}</span>
              <span className="stat-label">Momentum /100</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">⚡ {progress.aura}</span>
              <span className="stat-label">Aura</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🔥 {progress.streak}</span>
              <span className="stat-label">Streak</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🔒 {progress.sessions}</span>
              <span className="stat-label">Lock-ins done</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🃏 {progress.cards.length}</span>
              <span className="stat-label">Cards collected</span>
            </div>
            <div className="stat-card">
              <span className="stat-num">🧠 {awardedIds.length}</span>
              <span className="stat-label">Drops awarded</span>
            </div>
          </div>

          <h3 className="sub-title">AURA &amp; MOMENTUM LEDGER</h3>
          <div className="ledger-panel" data-testid="aura-ledger">
            {ledger.length === 0 ? (
              <p className="muted" data-testid="ledger-empty">
                No aura yet — finish a Lock In session, claim your starter pack or pass a Teach Back to log your first entry.
              </p>
            ) : (
              <ul className="ledger-list">
                {ledger.slice(0, 12).map((e) => (
                  <li key={e.id} className="ledger-row" data-testid="ledger-row">
                    <span className={`ledger-delta ${e.amount > 0 ? "plus" : e.unit === "aura" ? "unit-aura" : "zero"}`}>
                      {e.unit === "aura" ? "⚡" : "💪"} {e.amount > 0 ? `+${e.amount}` : e.amount === 0 ? "drop" : e.amount}
                    </span>
                    <span className="ledger-label">{e.label}</span>
                    <time className="ledger-time" dateTime={new Date(e.at).toISOString()}>
                      {formatClock(new Date(e.at))}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <h3 className="sub-title">MOMENTUM BREAKDOWN</h3>
          <div className="momentum-panel" data-testid="momentum-panel">
            <div className="momentum-now">
              <span className={`momentum-score-big mood-${tier}`}>{score}</span>
              <div>
                <div className="current-name">{stateLabel}</div>
                <div className="muted">
                  mood: {tier} · add: timer +10, task +5, Teach Back +10, check-in +3 · deduct: 3rd+ pause −2,
                  abandon −8, ignored check-in −3
                </div>
              </div>
            </div>
            {momentum.pending.length > 0 && (
              <ul className="pending-list">
                {momentum.pending.map((p) => {
                  const left = Math.max(0, Math.ceil((p.at + MOMENTUM_CONFIG.graceMs - nowTick) / 1000));
                  return (
                    <li key={`${p.kind}-${p.id}`} className="pending-item">
                      ⏳ {p.kind === "abandon" ? "Abandon penalty −8" : "Ignored check-in −3"} applies in {left}s unless
                      you {p.kind === "abandon" ? "start the timer again" : "answer the check-in"}.
                    </li>
                  );
                })}
              </ul>
            )}
            {momentum.eventLog.length === 0 ? (
              <p className="muted">No momentum events yet — start the timer or tick a checklist step.</p>
            ) : (
              <ul className="momentum-log">
                {momentumHistory(momentum, 12).map((ev) => (
                  <li key={ev.id} className="momentum-row">
                    <span
                      className={`momentum-delta ${ev.delta > 0 ? "plus" : ev.delta < 0 ? "minus" : "zero"}`}
                    >
                      {ev.delta > 0 ? `+${ev.delta}` : ev.delta === 0 ? "±0" : ev.delta}
                    </span>
                    <span className="momentum-reason">{ev.note ?? ev.type}</span>
                    <time className="momentum-time" dateTime={new Date(ev.at).toISOString()}>
                      {formatClock(new Date(ev.at))}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <h3 className="sub-title">CURRENT STATE</h3>
          <div className={`current-state tier-${tier}`}>
            <Mascot
              tier={tier}
              character={character}
              customization={wardrobe[character]}
              animation="idle"
              className="mini-mascot"
            />
            <div>
              <div className="current-name">{stateLabel}</div>
              <div className="muted">
                momentum {score}/100 · character: {character} · roast tier: {roastTier}
              </div>
            </div>
          </div>

          <h3 className="sub-title">EVOLUTION PATH</h3>
          <div className="evolution-row">
            {(["bad", "mid", "good"] as Tier[]).map((t) => (
              <div key={t} className={`evo-item ${t === tier ? "current" : ""}`}>
                <Mascot
                  tier={t}
                  character={character}
                  customization={wardrobe[character]}
                  animation="idle"
                  className="evo-mascot"
                />
                <span>{stateName(t, character)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------- PACK / CARD MODAL ---------- */}
      {activeCard && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeActiveCard();
          }}
        >
          <div
            ref={packPanelRef}
            className={`pack-modal ${packOpen ? "opened" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pack-title"
            tabIndex={-1}
          >
            {!packOpen ? (
              <div className="pack-sealed">
                <div className="pack-emoji" aria-hidden="true">
                  🎁
                </div>
                <h2 className="pack-title" id="pack-title">
                  NEW DROP!
                </h2>
                <p className="pack-sub">
                  {lastAuraGain > 0 ? `+${lastAuraGain} aura · ` : ""}
                  {activeCard.type} type · streak {progress.streak} 🔥
                </p>
                <button type="button" className="btn btn-gold pack-open-btn" onClick={() => setPackOpen(true)}>
                  TAP TO OPEN PACK
                </button>
                <button type="button" className="btn btn-ghost" onClick={closeActiveCard}>
                  Later
                </button>
              </div>
            ) : (
              <div className="pack-revealed">
                <div className={`pack-reveal rarity-${activeCard.rarity.toLowerCase()}`}>
                  <CardView card={activeCard} locked={cardModalLocked} interactive={!cardModalLocked} />
                </div>
                <h2 className={`pack-rarity-text rar-${activeCard.rarity.toLowerCase()}`} id="pack-title">
                  {cardModalLocked
                    ? `LOCKED · ${activeCard.rarity.toUpperCase()}`
                    : cardModalMode === "inspect"
                      ? `${activeCard.name.toUpperCase()} · ${activeCard.rarity.toUpperCase()}`
                      : `${activeCard.rarity.toUpperCase()} PULL!`}
                </h2>
                {cardModalLocked ? (
                  <div className="unlock-preview-box">
                    <div className="unlock-preview-kicker">HOW TO UNLOCK THIS CARD</div>
                    <p>{activeCard.unlockHint ?? "Complete Lock In sessions, checklists, Teach Back, or Co-op sprints."}</p>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className="voice-btn card-tts-btn"
                      onClick={() =>
                        void speakText(
                          `${activeCard.name}. ${activeCard.rarity} ${activeCard.type} card, ${activeCard.hp} HP. Moves: ${activeCard.moves.join(", ")}. ${activeCard.tagline}`,
                        )
                      }
                      disabled={playing}
                      data-testid="card-tts-btn"
                    >
                      {playing ? "🔊 Speaking Card…" : "🔊 Read Card Aloud"}
                    </button>
                    <ShareRow text={cardShareText(activeCard)} onToast={showPlainToast} />
                  </>
                )}
                <button type="button" className="btn btn-neon" onClick={closeActiveCard}>
                  {cardModalMode === "inspect" ? "BACK TO BINDER" : "ADD TO BINDER ✓"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------- DRAWER + DIALOGS ---------- */}
      <BotDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        onSettingsChange={patchSettings}
        tier={tier}
        wardrobe={wardrobe}
        onWardrobeChange={setWardrobe}
        roastIntensity={roastIntensity}
        onRoastIntensityChange={setRoastIntensity}
        playing={playing}
        onPreviewVoice={() => void playCoach()}
        onOpenGuide={openGuideFromCustomize}
        demo={{
          done,
          delayed,
          streak,
          onDone: setDone,
          onDelayed: setDelayed,
          onStreak: setStreak,
        }}
      />

      <CheckinDialog
        open={checkinDialogOpen}
        copy={checkinCopyForLang.checkin}
        onAnswer={answerCheckin}
        onLater={() => setCheckinDialogOpen(false)}
      />

      <TeachBackModal
        open={teachBackOpen}
        copy={checkinCopyForLang.teachBack}
        task={activeTask}
        steps={result?.steps ?? []}
        language={language}
        passed={teachBackPassed}
        serverMode={serverMode}
        onPass={handleTeachBackPass}
        onClose={() => setTeachBackOpen(false)}
      />

      <BossFightModal
        open={bossFightOpen}
        task={activeTask}
        steps={result?.steps ?? []}
        round={bossFightRound + 1}
        onComplete={handleBossFightComplete}
        onClose={() => setBossFightOpen(false)}
      />

      <OnboardingTour
        open={tourOpen}
        onClose={closeTour}
        onTryIt={startGuidedDemo}
      />

      {roastToast && (
        <RoastToast
          key={roastToast.id}
          reminder={roastToast}
          onClose={dismissRoast}
          onLockIn={() => goToFocus(roastToast.action ?? "timer")}
        />
      )}

      <ToastStack toasts={toasts} onDone={toastDone} />

      <footer className="footer">
        LOCK IN · Stop larping. Lock in. · 8/11 Sarvam AI Products ·{" "}
        {serverMode === "mock" ? "Demo mode (mock data)" : serverMode === "byok" ? "Live via your Sarvam key" : "Sarvam 105B + Saaras + Bulbul"}
        <VisitCounter />
      </footer>
    </div>
  );
}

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
import { BossFightModal } from "./components/BossFight";
import { BotDrawer } from "./components/BotDrawer";
import { ChallengeGate } from "./components/ChallengeGate";
import { CardBinder } from "./components/CardBinder";
import { CardView } from "./components/CardView";
import { CheckinDialog } from "./components/CheckinDialog";
import { CoopRoomPanel } from "./components/CoopRoomPanel";
import { LandingPage } from "./components/LandingPage";
import { MiniTimer, type TimerSnapshot } from "./components/MiniTimer";
import { Mascot, type MascotAnimation } from "./components/Mascot";
import { OnboardingTour } from "./components/OnboardingTour";
import { ResultCard } from "./components/ResultCard";
import { RoastCenter } from "./components/RoastCenter";
import { RoastToast, type ActiveRoastToast } from "./components/RoastToast";
import { SarvamLabsPanel } from "./components/SarvamLabsPanel";
import { Icon, type IconName } from "./components/icons";
import { SourceBadge } from "./components/SourceBadge";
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
import { CARD_CATALOG, awardCard, cardFromTemplate, findCatalogTemplate, getCollectionStats } from "./lib/cards";
import {
  CHALLENGE_TTL_MS,
  activeChallengeIsLive,
  buildChallengeUrl,
  challengeOutcome,
  newChallengeCode,
  parseUrlChallenge,
  type ActiveChallenge,
  type ChallengeParse,
} from "./lib/challenge";
import { LANGUAGE_NAME, bulbulLanguageCode, defaultBubble, normalizeLanguage, type Language } from "./lib/language";
import { MORE_SECTIONS, MORE_SECTION_LABEL, normalizeMoreSection, resolveTab, type MoreSection, type Tab } from "./lib/navigation";
import {
  TRY_IT_TASK,
  localOnboardingSeen,
  markOnboardingSeen,
  onboardingCopy,
} from "./lib/onboarding";
import { appBaseUrl, buildResultShareText } from "./lib/share";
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
  hasSavedLockInData,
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
import { createTimer, pauseTimer, resetTimer, startTimer, type TimerState } from "./lib/timer";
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

type CardModalMode = "drop" | "inspect";
type DemoKind = "cooked" | "performative" | "locked";
type ToastAction = "timer" | FocusTarget;

const QUICK_TASKS = [
  "Study RAG embeddings, I keep scrolling",
  "Finish DBMS assignment before midnight",
];

const PRIMARY_TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "cards", label: "Cards", icon: "cards" },
  { id: "squad", label: "Squad", icon: "squad" },
  { id: "more", label: "More", icon: "more" },
];

/* ------------------------------- bootstrap -------------------------------- */

function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const ACTIVE_CHALLENGE_KEY = "lockin_active_challenge_v1";

function loadActiveChallenge(): ActiveChallenge | null {
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_CHALLENGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveChallenge>;
    if (typeof parsed.from !== "string") return null;
    const expiresAt = typeof parsed.expiresAt === "number" ? parsed.expiresAt : null;
    if (expiresAt !== null && expiresAt <= Date.now()) return null;
    return {
      code: typeof parsed.code === "string" ? parsed.code : null,
      from: parsed.from.slice(0, 32),
      score: typeof parsed.score === "number" ? parsed.score : null,
      expiresAt,
      legacyTask: typeof parsed.legacyTask === "string" ? parsed.legacyTask : null,
    };
  } catch {
    return null;
  }
}

function readUrlInit() {
  const q = new URLSearchParams(window.location.search);
  const demo = q.get("demo");
  const tabParam = q.get("tab");
  const sectionParam = q.get("section");
  const roomParam = q.get("room")?.trim().toUpperCase() || null;
  const focus = parseFocusTarget(window.location.search);
  const challenge = parseUrlChallenge(window.location.search);
  const resolved = resolveTab(tabParam, { roomCode: roomParam, direct: true });
  const moreSection: MoreSection = resolved.tab === "more" ? normalizeMoreSection(sectionParam ?? resolved.moreSection) : "labs";
  return {
    demo: (demo === "cooked" || demo === "performative" || demo === "locked" ? demo : null) as DemoKind | null,
    languageParam: q.get("language"),
    characterParam: q.get("character"),
    tab: resolved.tab,
    moreSection,
    roomCode: roomParam,
    focus,
    seed: q.get("seed") === "1",
    challenge,
    /** First-visit auto-onboarding is only for the plain Home entry (or a challenge accepted there). */
    onboardingAllowed:
      !demo && !roomParam && !focus && !q.has("seed") && (!tabParam || challenge.kind !== "none"),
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
    moreSection: url.moreSection,
    focus: url.focus,
    onboardingAllowed: url.onboardingAllowed,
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
      onToast("Copied! Paste it anywhere");
    } catch {
      onToast("Copy blocked — long-press to copy manually");
    }
  }
  return (
    <div className="share-row">
      <button className="share-btn" onClick={copy} type="button">
        <Icon name="copy" size={16} /> Copy
      </button>
      <a className="share-btn wa" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer">
        <Icon name="whatsapp" size={16} /> WhatsApp
      </a>
      <a className="share-btn x" href={`https://twitter.com/intent/tweet?text=${enc}`} target="_blank" rel="noreferrer">
        <Icon name="x" size={16} /> X
      </a>
      <a className="share-btn li" href={`https://www.linkedin.com/shareArticle?mini=true&url=${repo}`} target="_blank" rel="noreferrer">
        <Icon name="linkedin" size={16} /> LinkedIn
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
  /** Captured before mount effects persist anything: true only for a genuinely fresh browser. */
  const firstVisitRef = useRef<boolean | null>(null);
  if (firstVisitRef.current === null) {
    firstVisitRef.current = !localOnboardingSeen() && !hasSavedLockInData();
  }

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
  const [activeTask, setActiveTask] = useState(boot.activeTask);
  const [planAt, setPlanAt] = useState(boot.planAt);
  const [done, setDone] = useState(boot.done);
  const [delayed, setDelayed] = useState(boot.delayed);
  const [streak, setStreak] = useState(boot.streak);
  const [roastIntensity, setRoastIntensity] = useState(boot.roastIntensity);
  const [tab, setTab] = useState<Tab>(boot.tab);
  const [moreSection, setMoreSection] = useState<MoreSection>(boot.moreSection);
  const [taskInput, setTaskInput] = useState("");
  const [startHint, setStartHint] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challengeGate, setChallengeGate] = useState<ChallengeParse>(() => urlRef.current!.challenge);
  const [activeChallenge, setActiveChallenge] = useState<ActiveChallenge | null>(() => loadActiveChallenge());
  const [challengeCard, setChallengeCard] = useState<{
    key: string;
    code: string;
    expiresAt: number;
    url: string;
    from: string;
    score: number;
  } | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => {
    const init = urlRef.current!;
    if (!init.onboardingAllowed || init.challenge.kind !== "none") return false;
    return Boolean(firstVisitRef.current);
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(() => Array(boot.result?.steps.length ?? 0).fill(false));
  const [prepChecked, setPrepChecked] = useState<boolean[]>([]);
  const [customStepDraft, setCustomStepDraft] = useState("");
  const [translatingPlan, setTranslatingPlan] = useState(false);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);

  /* timer + live tick */
  const [timerStatus, setTimerStatus] = useState<TimerStatus>({ started: false, running: false });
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
  const timerStateRef = useRef(timerState);
  timerStateRef.current = timerState;
  const startCtaRef = useRef<HTMLButtonElement | null>(null);
  const pendingAutoStartRef = useRef(false);
  const sessionAwardedRef = useRef(false);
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
  const [auraFlash, setAuraFlash] = useState(false);
  const [coopNotice, setCoopNotice] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationSupport>(() => browserNotificationPermission());
  const [checkinState, setCheckinState] = useState<CheckinState>(() => createCheckinState());
  const [checkinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [teachBackReadyAt, setTeachBackReadyAt] = useState<number | null>(null);
  const [teachBackPassed, setTeachBackPassed] = useState(false);
  const [teachBackOpen, setTeachBackOpen] = useState(false);
  const [bossFightOpen, setBossFightOpen] = useState(false);
  const [bossFightRound, setBossFightRound] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const appContentRef = useRef<HTMLDivElement | null>(null);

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
  const timerPhase = timerState.phase;
  const mascotAnimation: MascotAnimation =
    timerPhase === "running" ? "focus" : timerPhase === "paused" ? "paused" : "idle";
  const checkinCopyForLang = useMemo(() => checkinCopy(language), [language]);
  const collectionStats = useMemo(() => getCollectionStats(progress.cards), [progress.cards]);
  const firstUncheckedIndex = result ? checked.findIndex((c, i) => i < result.steps.length && !c) : -1;
  const sessionDone = timerPhase === "completed";
  const gateOpen = challengeGate.kind !== "none";
  const blockingOverlay = onboardingOpen || gateOpen;
  const timerRunning = timerPhase === "running";
  const timerPaused = timerPhase === "paused";
  const planLanguage = result?.language ?? resultLanguage;
  const publicRoast = onboardingCopy(resultLanguage).publicRoasts[tier];
  const liveChallenge = activeChallengeIsLive(activeChallenge, nowTick) ? activeChallenge : null;
  const activeOutcome = challengeOutcome(score, liveChallenge?.score ?? null);

  /* keep refs pointing at the latest render values */
  resultRef.current = result;
  tierRef.current = tier;
  characterRef.current = character;
  checkinStateRef.current = checkinState;
  hasPlanRef.current = !!result;
  overlayOpenRef.current = teachBackOpen || bossFightOpen || drawerOpen || activeCard !== null || packOpen || blockingOverlay;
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

  useEffect(() => {
    try {
      if (activeChallenge) window.sessionStorage.setItem(ACTIVE_CHALLENGE_KEY, JSON.stringify(activeChallenge));
      else window.sessionStorage.removeItem(ACTIVE_CHALLENGE_KEY);
    } catch {
      /* session storage is optional */
    }
  }, [activeChallenge]);

  // Stable room code + expiry for each finished session (also works for a timer restored without a plan).
  useEffect(() => {
    if (!sessionDone) return;
    const key = `session:${planAt || "restored"}`;
    setChallengeCard((prev) => {
      if (prev?.key === key) return prev;
      const expiresAt = Date.now() + CHALLENGE_TTL_MS;
      const code = newChallengeCode();
      const snap = Math.max(0, Math.min(100, Math.round(score)));
      return {
        key,
        code,
        expiresAt,
        from: "A friend",
        score: snap,
        url: buildChallengeUrl(window.location.origin, { code, from: "A friend", score: snap, expiresAt }),
      };
    });
  }, [sessionDone, planAt, score]);

  // Truly modal layers: make the app content inert and prevent stray toasts while onboarding/gate is open.
  useEffect(() => {
    const el = appContentRef.current;
    if (!el) return;
    if (blockingOverlay) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
    if (blockingOverlay) {
      clearInfoToasts();
      setRoastToast(null);
      roastQueueRef.current = [];
    }
  }, [blockingOverlay, clearInfoToasts]);

  // Track the mobile keyboard via the visual viewport so bottom chrome can get out of the way.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const shrunk = window.innerWidth <= 760 && window.innerHeight - vv.height > 120;
      document.documentElement.classList.toggle("keyboard-open", shrunk);
      if (shrunk) {
        const active = document.activeElement;
        if (active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
          window.setTimeout(() => active.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
        }
      }
    };
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    update();
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.documentElement.classList.remove("keyboard-open");
    };
  }, []);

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
    if (progress.aura <= 0) return;
    setAuraFlash(true);
    const id = window.setTimeout(() => setAuraFlash(false), 900);
    return () => window.clearTimeout(id);
  }, [progress.aura]);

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
  const goToFocus = useCallback((action: ToastAction) => {
    dismissRoast();
    setTab("home");
    if (action === "teachback") {
      if (hasPlanRef.current) setTeachBackOpen(true);
      return;
    }
    if (action === "checkin") {
      if (checkinStateRef.current.pendingSince !== null) setCheckinDialogOpen(true);
      return;
    }
    if (action === "task") setMoreOpen(true);
    window.setTimeout(() => {
      const target = action === "task" ? document.getElementById("task-input") : document.getElementById("focus-timer");
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    }, 80);
  }, [dismissRoast]);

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
      if (overlayOpenRef.current) return false;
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

  /* Card drops never auto-open a modal over the app. Rewards wait in the queue and surface
     as an in-flow "Open card drop" button on Home/Cards so Share/Translate stay reachable. */

  /* deep link from a notification click while the tab was already open / reloaded */
  useEffect(() => {
    const target = url.focus;
    if (!target) return;
    if (target === "task") {
      setTab("home");
      setMoreOpen(true);
      window.setTimeout(() => {
        document.getElementById("task-input")?.focus({ preventScroll: true });
      }, 80);
    } else if (target === "teachback") {
      if (boot.result) {
        setTab("home");
        setTeachBackOpen(true);
      }
    } else if (target === "checkin") {
      if (checkinStateRef.current.pendingSince !== null) {
        setTab("home");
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
    const wasCompleted = timerStateRef.current.phase === "completed";
    if (wasCompleted) {
      // A fresh plan after a finished session starts clean (and retires the old challenge target).
      const freshTimer = createTimer(settings.timerMinutes);
      timerStateRef.current = freshTimer;
      setTimerState(freshTimer);
      setActiveChallenge(null);
      setChallengeCard(null);
    }
    sessionAwardedRef.current = false;
    setResult(res);
    setActiveTask(rawTask);
    setPlanAt(at);
    setLastActivityAt(at);
    setChecked(Array(res.steps.length).fill(false));
    setPrepChecked(Array(res.prep_items?.length ?? 0).fill(false));
    setCustomStepDraft("");
    setError(null);
    setStartHint(false);
    setMoreOpen(false);
    setTab("home");
    setTeachBackPassed(false);
    teachBackPassedRef.current = false;
    setTeachBackReadyAt(null);
    setTeachBackOpen(false);
    setBossFightRound(0);
    setLastAuraGain(0);
    const fresh = createCheckinState();
    checkinStateRef.current = fresh;
    setCheckinState(fresh);
    setCheckinDialogOpen(false);
    logTranscript("bot_reply", res.roast, at);
    logTranscript("system", `Plan ready: ${res.steps.length} steps for “${rawTask}”.`, at + 1);
    if (pendingAutoStartRef.current) {
      pendingAutoStartRef.current = false;
      publishTimer(startTimer(createTimer(settings.timerMinutes), at));
      handleTimerStart();
    }
  }

  async function runText(override?: string) {
    const task = (override ?? taskInput).trim();
    if (!task) {
      pendingAutoStartRef.current = false;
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
      pendingAutoStartRef.current = false;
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
    logTranscript("system", `Lock In session complete! +${gain} aura · streak ${nextStreak} 🔥 · +10 momentum.`, at);
    pushLedger({ at, unit: "aura", amount: gain, label: `Lock In session complete (${tier} mood)` });
    pushLedger({ at: at + 1, unit: "momentum", amount: 10, label: "Focus timer completed" });
  }

  function handleTimerComplete() {
    if (sessionAwardedRef.current) return;
    sessionAwardedRef.current = true;
    const at = Date.now();
    applyMomentum("timer_done", "timer done", at);
    logTranscript("system", "Focus timer completed — +10 momentum.", at);
    setTeachBackReadyAt((prev) => prev ?? at);
    completeSession(at);
  }

  function handleTimerStart() {
    applyMomentum("timer_started", "timer started");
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

  /** Single write path for app-level timer state so the CTA works on every tab. */
  function publishTimer(next: TimerState) {
    timerStateRef.current = next;
    setTimerState(next);
    setTimerStatus((prev) => {
      const started = next.phase === "running" || next.phase === "paused" || next.phase === "completed";
      const running = next.phase === "running";
      return prev.started === started && prev.running === running ? prev : { started, running };
    });
    setNowTick(Date.now());
  }

  function syncTimerFromCard(next: TimerState) {
    publishTimer(next);
  }

  function pauseFromApp() {
    const prev = timerStateRef.current;
    if (prev.phase !== "running") return;
    publishTimer(pauseTimer(prev, Date.now()));
    handleTimerPauseRef.current();
  }

  function startOrResumeFromApp() {
    const prev = timerStateRef.current;
    if (prev.phase !== "idle" && prev.phase !== "paused") return;
    publishTimer(startTimer(prev, Date.now()));
    handleTimerStartRef.current();
  }

  function finishFromApp() {
    const prev = timerStateRef.current;
    if (prev.phase !== "running" && prev.phase !== "paused") return;
    handleTimerComplete();
    publishTimer({ ...prev, phase: "completed", remainingMs: 0, endsAt: null, pausedAt: null });
  }

  function resetTimerFromApp() {
    const prev = timerStateRef.current;
    if (prev.phase === "completed") return;
    const wasActive = prev.phase === "running" || prev.phase === "paused";
    sessionAwardedRef.current = false;
    publishTimer(resetTimer(prev));
    if (wasActive) handleTimerAbandon();
  }

  function startAnotherSession() {
    sessionAwardedRef.current = false;
    pendingAutoStartRef.current = false;
    setResult(null);
    setActiveTask("");
    setPlanAt(0);
    setChecked([]);
    setPrepChecked([]);
    setCustomStepDraft("");
    setMoreOpen(false);
    setActiveChallenge(null);
    setChallengeCard(null);
    setError(null);
    setStartHint(false);
    setLastAuraGain(0);
    setTeachBackPassed(false);
    teachBackPassedRef.current = false;
    setTeachBackReadyAt(null);
    setTeachBackOpen(false);
    setBossFightOpen(false);
    setBossFightRound(0);
    publishTimer(createTimer(settings.timerMinutes));
    setTab("home");
  }

  function openNextCard() {
    if (cardQueue.length === 0 || activeCard !== null) return;
    setActiveCard(cardQueue[0]);
    setCardQueue((q) => q.slice(1));
    setCardModalMode("drop");
    setPackOpen(false);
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
      publishTimer(startTimer(createTimer(plan.recommended_timer_minutes), at));
      handleTimerStart();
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
    setTab("home");
    setMoreOpen(false);
    pendingAutoStartRef.current = true;
    void runText(TRY_IT_TASK);
  }

  useEffect(() => {
    if (challengeGate.kind === "valid") {
      document.title = `${challengeGate.from} challenged you · LOCK IN`;
    }
  }, [challengeGate]);

  function stripChallengeParams() {
    const clean = new URL(window.location.href);
    for (const key of ["challenge", "code", "from", "score", "exp"]) clean.searchParams.delete(key);
    window.history.replaceState(null, "", clean.pathname + clean.search + clean.hash);
  }

  function acceptChallengeGate() {
    const gate = challengeGate;
    if (gate.kind === "none") return;
    setChallengeGate({ kind: "none" });
    stripChallengeParams();
    if (gate.kind === "valid") {
      setActiveChallenge({
        code: gate.code,
        from: gate.from,
        score: gate.score,
        expiresAt: gate.expiresAt,
        legacyTask: gate.legacyTask,
      });
      if (gate.legacyTask) setTaskInput(gate.legacyTask);
      setTab("home");
    }
    if (firstVisitRef.current) setOnboardingOpen(true);
  }

  function dismissChallengeGate() {
    setChallengeGate({ kind: "none" });
    stripChallengeParams();
    setTab("home");
  }

  function openGuide() {
    setDrawerOpen(false);
    setOnboardingOpen(true);
  }

  function finishOnboarding(status: "done" | "skipped") {
    markOnboardingSeen(status);
    setOnboardingOpen(false);
  }

  function tryItFromGuide() {
    markOnboardingSeen("done");
    setOnboardingOpen(false);
    setError(null);
    setTaskInput(TRY_IT_TASK);
    setStartHint(false);
    setTab("home");
    if (result && !sessionDone) {
      // Active session: never interrupt the timer. Hand the sample to the More options composer.
      setMoreOpen(true);
      window.setTimeout(() => {
        const el = document.getElementById("task-input");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        if (el instanceof HTMLElement) el.focus({ preventScroll: true });
      }, 140);
    } else {
      // A finished run has no fresh composer: reset to a clean Home (no timer started) first.
      if (sessionDone) {
        startAnotherSession();
        setTaskInput(TRY_IT_TASK);
      }
      window.setTimeout(() => {
        startCtaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        startCtaRef.current?.focus({ preventScroll: true });
      }, 140);
    }
  }

  function handleStartCta() {
    if (timerRunning) {
      pauseFromApp();
      return;
    }
    if (timerPaused) {
      finishFromApp();
      return;
    }
    if (timerPhase === "completed") {
      shareResultCta();
      return;
    }
    // Idle timer.
    if (result) {
      startOrResumeFromApp();
      return;
    }
    const task = taskInput.trim();
    if (!task) {
      setStartHint(true);
      window.setTimeout(() => {
        const el = document.getElementById("task-input");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        if (el instanceof HTMLElement) el.focus({ preventScroll: true });
      }, 30);
      return;
    }
    setStartHint(false);
    pendingAutoStartRef.current = true;
    void runText();
  }

  function handleCtaSecondary() {
    if (timerRunning) {
      finishFromApp();
      return;
    }
    if (timerPaused) {
      startOrResumeFromApp();
      return;
    }
    if (timerPhase === "completed") {
      startAnotherSession();
    }
  }

  function shareResultCta() {
    if (tab !== "home") setTab("home");
    window.setTimeout(() => {
      const target = document.getElementById("result-card-anchor") ?? document.getElementById("result-card");
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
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
    setTab("home");
    setMoreOpen(false);
    setStartHint(false);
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
    setTab("home");
    if (result) setMoreOpen(true);
    showPlainToast("Parsed study task loaded into composer — tap START LOCK IN!");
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

  useDialogFocus(activeCard !== null, packPanelRef, closeActiveCard);

  const byok = Boolean(getSessionSarvamKey());
  const hasPlanView = Boolean(result) || timerPhase !== "idle";
  const showCtaDock = tab === "home" || timerRunning || timerPaused || sessionDone;
  const primaryCtaIcon: IconName = timerRunning ? "pause" : timerPaused ? "check" : sessionDone ? "share" : "play";
  const primaryCtaLabel = timerRunning ? "Pause" : timerPaused ? "Finish" : sessionDone ? "Share result" : "START LOCK IN";
  const primaryCtaAction = timerRunning ? "pause" : timerPaused ? "finish" : sessionDone ? "share" : "start";
  const secondaryCtaLabel = timerRunning ? "Finish" : timerPaused ? "Resume" : sessionDone ? "Start another" : null;
  const challengeCardData = challengeCard ?? {
    key: "pending",
    code: "LOCK-····",
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
    url: appBaseUrl(),
    from: "A friend",
    score: Math.max(0, Math.min(100, Math.round(score))),
  };
  const resultShare = buildResultShareText({
    aura: progress.aura,
    auraGain: lastAuraGain,
    streak: progress.streak,
    stateLabel,
    score,
    roast: publicRoast,
    appUrl: appBaseUrl(),
  });

  const renderComposer = (inMore: boolean) => {
    const isFreshCta = !result && timerPhase === "idle" && !loading;
    return (
    <section
      className={`composer-wrap ${isFreshCta ? "composer-cta" : ""} ${startHint ? "composer-hint-on" : ""}`}
      data-testid="composer"
      data-cta={isFreshCta ? "on" : "off"}
    >
      <label className="composer-label" htmlFor="task-input">
        {recording ? "Listening… tap stop to finish" : inMore ? "New task — start another Lock In" : "Drop the task you keep delaying"}
        {!isFreshCta ? (
          <span className="composer-cta-hint">{startHint ? "Type or tap the mic first ↑" : "Type or tap the mic"}</span>
        ) : null}
      </label>
      <div className="composer">
        <input
          id="task-input"
          className="task-input"
          data-testid="task-input"
          value={taskInput}
          onChange={(e) => {
            setTaskInput(e.target.value);
            if (startHint && e.target.value.trim()) setStartHint(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !loading) {
              e.preventDefault();
              if (inMore) void runText();
              else handleStartCta();
            }
          }}
          placeholder={recording ? "Listening to your voice…" : "e.g. study RAG embeddings, I keep scrolling"}
          disabled={loading}
          maxLength={500}
          aria-label="Task you keep delaying"
          autoComplete="off"
        />
        <button
          className="send-btn"
          onClick={() => (inMore ? void runText() : handleStartCta())}
          disabled={loading || (isFreshCta && !taskInput.trim())}
          aria-label={inMore ? "Lock in new task" : "Lock in task"}
          type="button"
        >
          {loading && !recording ? "…" : <Icon name={inMore ? "check" : "play"} size={20} />}
        </button>
        <button
          className={`mic-btn ${recording ? "recording" : ""}`}
          onClick={() => void toggleRecord()}
          disabled={loading}
          aria-label={recording ? "Stop recording" : "Record voice task"}
          type="button"
        >
          {recording ? <span className="mic-stop-square" aria-hidden="true" /> : <Icon name="mic" size={20} />}
        </button>
      </div>
      {startHint && !taskInput.trim() && !loading && (
        <p className="composer-start-hint" role="status" data-testid="start-hint">
          Type a task first, then tap START LOCK IN.
        </p>
      )}
      {!taskInput.trim() && !loading && (
        <div className="quick-tasks" aria-label="Example tasks">
          {QUICK_TASKS.map((qt) => (
            <button
              key={qt}
              type="button"
              className="quick-task-chip"
              onClick={() => {
                setTaskInput(qt);
                setStartHint(false);
              }}
            >
              {qt}
            </button>
          ))}
        </div>
      )}
    </section>
    );
  };

  const renderTimer = () => (
    <FocusTimer
      initialMinutes={settings.timerMinutes}
      onComplete={handleTimerComplete}
      onEarlyDone={handleTimerComplete}
      onStart={handleTimerStart}
      onPause={handleTimerPause}
      onAbandon={handleTimerAbandon}
      onMinutesChange={(m) => patchSettings({ timerMinutes: m })}
      onStateChange={handleTimerState}
      onSnapshot={setTimerSnap}
      command={timerCmd}
      state={timerState}
      onTimerState={syncTimerFromCard}
      showActions={false}
    />
  );

  const renderCoopBanner = () =>
    coopRoom ? (
      <div className="coop-banner-mini" data-testid="coop-live-banner">
        <span>
          👥 Co-op Room <b>{coopRoom.code}</b> · {coopRoom.member_count} locked in · ⚡ Squad Aura {coopRoom.squad_aura}
        </span>
        <button type="button" className="btn btn-ghost coop-banner-btn" onClick={() => setTab("squad")}>
          Open Squad →
        </button>
      </div>
    ) : null;

  const renderCardDropCta = () =>
    cardQueue.length > 0 ? (
      <div className="card-drop-inflow" data-testid="card-drop-cta">
        <span>
          <b>Card drop ready!</b> {cardQueue.length === 1 ? "You earned a pull." : `${cardQueue.length} pulls waiting.`}
        </span>
        <button type="button" className="btn btn-gold" onClick={openNextCard} data-testid="open-card-drop">
          Open card drop{cardQueue.length > 1 ? ` (${cardQueue.length})` : ""}
        </button>
      </div>
    ) : null;

  /* ---------------------------------- render -------------------------------- */
  return (
    <>
      <div className={`app tab-${tab} ${auraFlash ? "aura-flash" : ""}`} ref={appContentRef}>
        {/* ---------- TOP BAR ---------- */}
        <header className="topbar" ref={topbarRef}>
          <button
            type="button"
            className="brand brand-btn"
            onClick={() => setTab("home")}
            aria-label="LOCK IN Home"
          >
            LOCK<span>IN</span>
          </button>
          <div className="top-actions">
            <span className="streak-pill" title="Streak" data-testid="streak-pill">
              <Icon name="flame" size={18} />
              <b>{progress.streak}</b>
            </span>
            <button
              type="button"
              className="customize-btn"
              onClick={() => setDrawerOpen(true)}
              aria-haspopup="dialog"
              aria-label="Customize bot"
              data-testid="open-drawer"
            >
              <Icon name="sliders" size={18} />
              <span>Customize</span>
            </button>
          </div>
        </header>
        <span className="sr-only" data-testid="momentum-score">
          {score}
        </span>

        <MiniTimer
          snap={timerSnap}
          visible={tab !== "home"}
          onOpen={() => setTab("home")}
          onTogglePause={() => {
            if (timerRunning) pauseFromApp();
            else if (timerPaused) startOrResumeFromApp();
          }}
        />

        <nav className="tabs main-tabs" role="tablist" aria-label="LOCK IN sections">
          {PRIMARY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab main-tab ${tab === t.id ? "active" : ""}`}
              onClick={() => setTab(t.id)}
              data-testid={`tab-${t.id}`}
            >
              <Icon name={t.icon} size={20} />
              <span className="tab-label">{t.label}</span>
              {t.id === "cards" && collectionStats.uniqueOwned > 0 && (
                <span
                  className="tab-count"
                  aria-label={`${collectionStats.uniqueOwned} of ${collectionStats.catalogTotal} cards collected`}
                >
                  {collectionStats.uniqueOwned}/{collectionStats.catalogTotal}
                </span>
              )}
              {t.id === "squad" && coopRoom && <span className="tab-count">{coopRoom.member_count}</span>}
            </button>
          ))}
        </nav>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss error" type="button">
              <Icon name="close" size={16} />
            </button>
          </div>
        )}

        {/* ---------- HOME TAB (merged Overview + Lock In) ---------- */}
        {tab === "home" && !hasPlanView && (
          <div className="home-view home-fresh" data-testid="home-fresh">
            <section className="home-hero-head">
              <p className="home-kicker">LOCK IN</p>
              <h1 className="home-title">
                Stop larping.
                <br />
                Lock in.
              </h1>
            </section>

            <section className={`stage home-stage tier-${tier} char-${character}`} data-testid="stage">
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
            </section>

            <div className="home-composer-slot">{renderComposer(false)}</div>

            {renderCoopBanner()}

            <div className="home-lang-row">
              <button
                type="button"
                className="lang-chip"
                onClick={() => setDrawerOpen(true)}
                data-testid="home-language-chip"
                aria-label={`Language: ${LANGUAGE_NAME[language]}. Open Customize`}
              >
                <span className="lang-chip-kicker">Language</span>
                <b>{LANGUAGE_NAME[language]}</b>
              </button>
            </div>

            <LandingPage
              cardsOwned={collectionStats.uniqueOwned}
              totalCards={collectionStats.catalogTotal}
              sessions={progress.sessions}
              aura={progress.aura}
              streak={progress.streak}
              serverMode={serverMode}
              byok={byok}
              onNavigate={(nextTab, section) => {
                setTab(nextTab);
                if (section) setMoreSection(section);
              }}
              onStartDemo={startGuidedDemo}
            />
          </div>
        )}

        {tab === "home" && hasPlanView && (
          <div className="home-view home-plan-view" data-testid="home-plan-view">
            <section className={`stage home-stage home-stage-compact tier-${tier} char-${character}`} data-testid="stage">
              <div className="state-badge">
                <span className={`tier-dot tier-dot-${tier}`} />
                {stateLabel} · <span>{score}</span> <small>/100</small>
              </div>
              {checkinState.pendingSince !== null && !checkinDialogOpen && (
                <button
                  type="button"
                  className="pending-checkin"
                  onClick={() => setCheckinDialogOpen(true)}
                  data-testid="pending-checkin"
                >
                  Check-in waiting: “{checkinCopyForLang.checkin.title}” — answer now (+3 momentum)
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
                  Heard: “{result.transcript}”{" "}
                  <SourceBadge source={result.transcript_source} mode={serverMode} compact prefix="via" testId="heard-source" />
                </div>
              )}
            </section>

            {result && !sessionDone && (
              <section className="panel result-panel plan-panel">
                {renderCoopBanner()}
                <div className="result-head">
                  <h2 className="section-title">
                    {result.plan_title ? result.plan_title.toUpperCase() : "YOUR LOCK IN PLAN"}
                  </h2>
                  <button
                    type="button"
                    className="lang-inline-chip"
                    onClick={() => setDrawerOpen(true)}
                    data-testid="plan-language"
                    aria-label={`Plan language: ${LANGUAGE_NAME[planLanguage]}. Open Customize`}
                  >
                    {LANGUAGE_NAME[planLanguage]}
                  </button>
                </div>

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

                {firstUncheckedIndex >= 0 && (
                  <div className="first-step" data-testid="first-step">
                    <div className="first-step-label">
                      {firstUncheckedIndex === 0 ? "FIRST STEP — DO THIS RIGHT NOW" : "NEXT STEP — DO THIS RIGHT NOW"}
                    </div>
                    <div className="first-step-text">
                      {firstUncheckedIndex === 0
                        ? result.first_step_done || result.steps[0]
                        : result.steps[firstUncheckedIndex]}
                    </div>
                    <span className="task-type">task type: {result.task_type}</span>
                  </div>
                )}

                {renderTimer()}

                {renderCardDropCta()}

                <details
                  className="more-options"
                  open={moreOpen}
                  onToggle={(e) => setMoreOpen(e.currentTarget.open)}
                  data-testid="more-options"
                >
                  <summary>
                    <span>More options</span>
                    <span className="more-options-hint">
                      Translate, Teach Back, Boss Fight, prep, edit steps, new task, transcript
                    </span>
                  </summary>
                  <div className="more-options-body">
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

                    <div className="plan-tools-row">
                      <button
                        className="btn btn-ghost mayura-plan-btn"
                        onClick={() => void handleTranslateActivePlan()}
                        disabled={translatingPlan}
                        type="button"
                        data-testid="translate-plan-btn"
                      >
                        <Icon name="spark" size={16} />
                        {translatingPlan ? "Translating…" : `Translate to ${LANGUAGE_NAME[language]}`}
                      </button>
                      <button className="btn btn-ghost voice-btn" onClick={() => void playCoach()} disabled={playing} type="button">
                        <Icon name="play" size={16} />
                        {playing ? "Playing…" : "Play roast voice"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setTeachBackOpen(true)}
                        data-testid="open-teachback"
                      >
                        {teachBackPassed ? "Teach Back passed ✓" : "Teach Back"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setBossFightOpen(true)}
                        data-testid="open-bossfight"
                      >
                        Boss Fight Revision
                      </button>
                      {(timerRunning || timerPaused) && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={resetTimerFromApp}
                          data-testid="reset-timer-btn"
                        >
                          Reset timer
                        </button>
                      )}
                    </div>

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

                    <div className="source-line" data-testid="result-source-line">
                      <SourceBadge source={result.source} mode={serverMode} prefix="powered by" testId="result-source" /> ·{" "}
                      {LANGUAGE_NAME[resultLanguage]}
                    </div>

                    <div className="more-composer-block">{renderComposer(true)}</div>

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
                </details>
              </section>
            )}

            {timerPhase !== "idle" && !result && !sessionDone && (
              <section className="panel restored-timer-panel" data-testid="restored-timer-panel">
                <h2 className="section-title">TIMER RESTORED</h2>
                <p className="muted">
                  Your focus timer is still going. Add a task below to get a fresh plan, or finish from the button above.
                </p>
                {renderTimer()}
                {renderComposer(true)}
              </section>
            )}

            {sessionDone && (
              <div id="result-card-anchor" className="result-card-anchor">
                <ResultCard
                  tier={tier}
                  stateLabel={stateLabel}
                  aura={progress.aura}
                  auraGain={lastAuraGain}
                  streak={progress.streak}
                  score={score}
                  roast={publicRoast}
                  appUrl={appBaseUrl()}
                  shareText={resultShare}
                  challengeCode={challengeCardData.code}
                  challengeExpiresAt={challengeCardData.expiresAt}
                  challengeUrl={challengeCardData.url}
                  challengeFrom={challengeCardData.from}
                  challengeOutcome={activeOutcome}
                  challengeTarget={liveChallenge?.score ?? null}
                  onToast={showPlainToast}
                />
                {renderCardDropCta()}
                <details className="more-options result-more-options" data-testid="result-more-options">
                  <summary>
                    <span>More options</span>
                    <span className="more-options-hint">Transcript &amp; Agentic Planner</span>
                  </summary>
                  <div className="more-options-body">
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
                </details>
              </div>
            )}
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
            stepsDone={result ? checked.filter(Boolean).length : 0}
            stepsTotal={result ? result.steps.length : 0}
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
          <div className="cards-view">
            {renderCardDropCta()}
            <CardBinder
              cards={progress.cards}
              onInspect={inspectBinderCard}
              starterClaimed={awardedIds.includes("starter:pack")}
              onClaimStarterPack={handleClaimStarterPack}
            />
          </div>
        )}

        {/* ---------- MORE TAB (Labs, Roasts, Stats) ---------- */}
        {tab === "more" && (
          <div className="more-view">
            <div className="more-subtabs" role="tablist" aria-label="More sections">
              {MORE_SECTIONS.map((section) => (
                <button
                  key={section}
                  type="button"
                  role="tab"
                  aria-selected={moreSection === section}
                  className={`more-subtab ${moreSection === section ? "active" : ""}`}
                  onClick={() => setMoreSection(section)}
                  data-testid={`more-tab-${section}`}
                >
                  {MORE_SECTION_LABEL[section]}
                </button>
              ))}
            </div>

            {moreSection === "labs" && (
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

            {moreSection === "roasts" && (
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

            {moreSection === "stats" && (
              <section className="panel stats-panel" data-testid="stats-panel">
                <h2 className="section-title">YOUR STATS</h2>
                <div className="stat-grid">
                  <div className="stat-card" data-testid="stats-momentum">
                    <span className="stat-num">{score}</span>
                    <span className="stat-label">Momentum /100</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-num">{progress.aura}</span>
                    <span className="stat-label">Aura</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-num">{progress.streak}</span>
                    <span className="stat-label">Streak</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-num">{progress.sessions}</span>
                    <span className="stat-label">Lock-ins done</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-num">
                      {collectionStats.uniqueOwned}/{collectionStats.catalogTotal}
                    </span>
                    <span className="stat-label">
                      Cards collected · {collectionStats.totalOwned} pull
                      {collectionStats.totalOwned === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-num">{awardedIds.length}</span>
                    <span className="stat-label">Drops awarded</span>
                  </div>
                </div>

                <h3 className="sub-title">AURA &amp; MOMENTUM LEDGER</h3>
                <div className="ledger-panel" data-testid="aura-ledger">
                  {ledger.length === 0 ? (
                    <p className="muted" data-testid="ledger-empty">
                      No aura yet — finish a Lock In session, claim your starter pack or pass a Teach Back to log your
                      first entry.
                    </p>
                  ) : (
                    <ul className="ledger-list">
                      {ledger.slice(0, 12).map((e) => (
                        <li key={e.id} className="ledger-row" data-testid="ledger-row">
                          <span
                            className={`ledger-delta ${e.amount > 0 ? "plus" : e.unit === "aura" ? "unit-aura" : "zero"}`}
                          >
                            {e.unit === "aura" ? "A" : "M"} {e.amount > 0 ? `+${e.amount}` : e.amount === 0 ? "drop" : e.amount}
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
                            ⏳ {p.kind === "abandon" ? "Abandon penalty −8" : "Ignored check-in −3"} applies in {left}s
                            unless you {p.kind === "abandon" ? "start the timer again" : "answer the check-in"}.
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {momentum.eventLog.length === 0 ? (
                    <p className="muted">
                      No momentum events yet — start the timer or tick a checklist step.
                    </p>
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
          </div>
        )}

        {/* ---------- STICKY CTA DOCK ---------- */}
        {showCtaDock && (
          <div className="cta-dock" data-testid="cta-dock" data-state={primaryCtaAction}>
            <div className="cta-dock-inner">
              <button
                ref={startCtaRef}
                type="button"
                className={`btn cta-primary ${
                  sessionDone ? "btn-gold" : timerRunning ? "btn-warn" : "btn-neon"
                }`}
                onClick={handleStartCta}
                data-testid="cta-primary"
                data-action={primaryCtaAction}
              >
                <Icon name={primaryCtaIcon} size={20} />
                <span>{primaryCtaLabel}</span>
              </button>
              {secondaryCtaLabel && (
                <button
                  type="button"
                  className="btn btn-ghost cta-secondary"
                  onClick={handleCtaSecondary}
                  data-testid="cta-secondary"
                >
                  {secondaryCtaLabel}
                </button>
              )}
            </div>
          </div>
        )}

        <footer className="footer">
          LOCK IN · Stop larping. Lock in. · Sarvam 105B + Saaras + Bulbul ·{" "}
          {serverMode === "mock" ? "Demo mode (mock data)" : serverMode === "byok" ? "Live via your Sarvam key" : "Sarvam AI"}
          <VisitCounter />
        </footer>
      </div>

      {/* ---------- PACK / CARD MODAL (user-triggered only) ---------- */}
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
                      {playing ? "Speaking Card…" : "Read Card Aloud"}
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
        serverMode={serverMode}
        byok={byok}
        aura={progress.aura}
        score={score}
        streak={progress.streak}
        onOpenGuide={openGuide}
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
        open={onboardingOpen}
        language={language}
        character={character}
        tier={tier}
        customization={wardrobe[character]}
        onSkip={() => finishOnboarding("skipped")}
        onTryIt={tryItFromGuide}
      />

      {challengeGate.kind !== "none" && (
        <ChallengeGate
          challenge={challengeGate}
          now={nowTick}
          onAccept={acceptChallengeGate}
          onStartOwn={dismissChallengeGate}
        />
      )}

      {roastToast && !blockingOverlay && (
        <RoastToast
          key={roastToast.id}
          reminder={roastToast}
          onClose={dismissRoast}
          onLockIn={() => goToFocus(roastToast.action ?? "timer")}
        />
      )}

      <ToastStack toasts={blockingOverlay ? [] : toasts} onDone={toastDone} />
    </>
  );
}

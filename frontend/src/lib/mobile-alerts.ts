/**
 * Mobile fallbacks for browsers without the Notification API (iOS Safari outside an installed
 * Home Screen app, in-app browsers, old WebViews). Instead of a dead "Unsupported" button we use
 * channels every phone has: vibration, a short Web Audio chime and a flashing tab title with an
 * unread count, plus honest "add to Home Screen" instructions for real system alerts.
 */

export type AlertFallbackKind = "installed" | "ios-add-to-home" | "android-install" | "in-tab";

export interface AlertFallback {
  kind: AlertFallbackKind;
  label: string;
  steps: string[];
}

function nav(): Navigator | null {
  return typeof navigator === "undefined" ? null : navigator;
}

export function isIOS(): boolean {
  const n = nav() as (Navigator & { standalone?: boolean; platform?: string }) | null;
  if (!n) return false;
  if (/iPad|iPhone|iPod/.test(n.userAgent)) return true;
  return n.platform === "MacIntel" && (n.maxTouchPoints ?? 0) > 1;
}

export function isStandalonePWA(): boolean {
  if (typeof window === "undefined") return false;
  const n = window.navigator as Navigator & { standalone?: boolean };
  return n.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

export function supportsVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/** What to tell a user whose browser has no Notification API. */
export function alertFallbackInfo(androidInstallable = false): AlertFallback {
  if (isIOS()) {
    if (isStandalonePWA()) {
      return {
        kind: "installed",
        label: "Installed app",
        steps: ["Reopen LOCK IN from your Home Screen icon.", "iOS 16.4+ shows the alert prompt after the app is added."],
      };
    }
    return {
      kind: "ios-add-to-home",
      label: "iPhone: add to Home Screen",
      steps: [
        "Tap the Share button (square with an arrow) in Safari.",
        "Choose “Add to Home Screen”, then open LOCK IN from the new icon.",
        "Tap “Enable browser alerts” there — iOS 16.4+ then sends real alerts.",
      ],
    };
  }
  if (androidInstallable) {
    return {
      kind: "android-install",
      label: "Android: install the app",
      steps: ["Open the browser menu (⋮) and tap “Install app” / “Add to Home screen”.", "Open LOCK IN from your app drawer and allow notifications."],
    };
  }
  return {
    kind: "in-tab",
    label: "In-tab alerts",
    steps: [
      "Keep this tab open: reminders arrive as toasts, vibration and a chime.",
      "The tab title shows the unread count when you switch away.",
    ],
  };
}

/* ------------------------------ chime ------------------------------ */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  return audioCtx;
}

/** Must be called from a user gesture once (iOS/Android autoplay policy). */
export function unlockChime(): void {
  const ctx = getCtx();
  if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}

/** Short two-note "ding-dong" so a phone on silent-with-vibration still gets a cue. */
export function playChime(): void {
  const ctx = getCtx();
  if (!ctx) return;
  void ctx.resume().catch(() => undefined);
  const t0 = ctx.currentTime;
  [880, 1174.66].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t0 + i * 0.16;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

export function vibrate(pattern: number | number[] = [140, 70, 140]): boolean {
  if (!supportsVibrate()) return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

/* --------------------------- title flash --------------------------- */

let unread = 0;
let flashTimer: number | null = null;
let baseTitle = "";
let listening = false;

function stopFlash(): void {
  if (flashTimer !== null) window.clearInterval(flashTimer);
  flashTimer = null;
  unread = 0;
  if (baseTitle) document.title = baseTitle;
}

/** Flashing "(N) message" tab title, only meaningful while the tab is hidden; cleared on return. */
export function flashUnreadTitle(message: string): void {
  if (typeof document === "undefined") return;
  if (!document.hidden) return; // visible tab already shows the toast
  if (flashTimer === null) baseTitle = document.title;
  unread += 1;
  if (!listening) {
    listening = true;
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) stopFlash();
    });
  }
  const on = `(${unread}) ${message}`;
  const off = baseTitle;
  if (flashTimer === null) {
    flashTimer = window.setInterval(() => {
      document.title = document.title.startsWith("(") ? off : on;
    }, 1200);
  }
  document.title = on;
}

/** One call per reminder: vibrate + chime + title count, used when no native notification went out. */
export function fireInTabAlert(message: string): { vibrated: boolean; chime: boolean } {
  const vibrated = vibrate();
  playChime();
  flashUnreadTitle(message);
  return { vibrated, chime: true };
}

/** Test helper. */
export function resetMobileAlertsForTests(): void {
  unread = 0;
  flashTimer = null;
  baseTitle = "";
  listening = false;
}

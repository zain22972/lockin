export interface PublicResult {
  aura: number;
  auraGain: number;
  streak: number;
  stateLabel: string;
  score: number;
  roast: string;
  appUrl: string;
}

/** Plain-text result share. Contains only public stats + a canned roast, never the task. */
export function buildResultShareText(r: PublicResult): string {
  const gain = r.auraGain > 0 ? ` (+${r.auraGain} this session)` : "";
  return `LOCK IN result: ${r.aura} aura${gain} · ${r.streak} streak · ${r.stateLabel} · ${r.score}/100. "${r.roast}" ${r.appUrl}`;
}

export function buildChallengeShareText(data: {
  code: string;
  score: number;
  url: string;
  from?: string;
}): string {
  return `${data.from ? `${data.from} locked in. ` : ""}Beat my ${data.score}/100 LOCK IN score — room ${data.code}. ${data.url}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function xShareUrl(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

export function linkedinShareUrl(appUrl: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(appUrl)}`;
}

/** Copy text with a synchronous fallback for browsers that block the async clipboard. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    el.style.pointerEvents = "none";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  } catch {
    return false;
  }
}

export function appBaseUrl(): string {
  if (typeof window === "undefined") return "https://lockin-ten-weld.vercel.app/";
  return `${window.location.origin}/`;
}

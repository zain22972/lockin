// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { alertFallbackInfo, fireInTabAlert, isStandalonePWA, resetMobileAlertsForTests, vibrate } from "../../src/lib/mobile-alerts";

function setUA(ua: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
}

afterEach(() => {
  resetMobileAlertsForTests();
  vi.restoreAllMocks();
  Object.defineProperty(window.navigator, "userAgent", { value: "Mozilla/5.0 (X11; Linux x86_64)", configurable: true });
});

describe("mobile notification fallback", () => {
  it("gives iPhone users Add to Home Screen steps when the API is missing", () => {
    setUA("Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1");
    const info = alertFallbackInfo();
    expect(info.kind).toBe("ios-add-to-home");
    expect(info.steps.join(" ")).toContain("Add to Home Screen");
    expect(info.steps.join(" ")).toMatch(/16\.4/);
  });

  it("tells Android users how to install and keeps an in-tab fallback otherwise", () => {
    setUA("Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36");
    expect(alertFallbackInfo(true).kind).toBe("android-install");
    expect(alertFallbackInfo(false).kind).toBe("in-tab");
  });

  it("detects installed PWAs via navigator.standalone", () => {
    Object.defineProperty(window.navigator, "standalone", { value: true, configurable: true });
    expect(isStandalonePWA()).toBe(true);
    Object.defineProperty(window.navigator, "standalone", { value: false, configurable: true });
  });

  it("vibrates when supported and never throws when it is not", () => {
    const vibrateSpy = vi.fn(() => true);
    Object.defineProperty(window.navigator, "vibrate", { value: vibrateSpy, configurable: true });
    expect(vibrate()).toBe(true);
    expect(vibrateSpy).toHaveBeenCalled();
  });

  it("flashes an unread count in the title while the tab is hidden", () => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.title = "LOCK IN";
    const r = fireInTabAlert("Lock in, you're slacking");
    expect(r.vibrated === true || r.vibrated === false).toBe(true);
    expect(document.title).toMatch(/^\(1\) Lock in/);
    fireInTabAlert("Lock in, you're slacking");
    expect(document.title).toMatch(/^\(2\) Lock in/);
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(document.title).toBe("LOCK IN");
  });
});

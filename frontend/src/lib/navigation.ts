export type Tab = "home" | "cards" | "squad" | "more";
export type MoreSection = "labs" | "roasts" | "stats";
export type PrimaryTab = Tab;

export const MORE_SECTIONS: readonly MoreSection[] = ["labs", "roasts", "stats"];

export const MORE_SECTION_LABEL: Record<MoreSection, string> = {
  labs: "Labs",
  roasts: "Roasts",
  stats: "Stats",
};

/** Map legacy `?tab=` values onto the four-tab navigation. */
export function resolveTab(
  tabParam: string | null,
  options: { roomCode?: string | null; direct?: boolean } = {},
): { tab: Tab; moreSection: MoreSection } {
  if (tabParam === "cards" || tabParam === "squad" || tabParam === "more") {
    return { tab: tabParam, moreSection: "labs" };
  }
  if (tabParam === "labs" || tabParam === "roasts" || tabParam === "stats") {
    return { tab: "more", moreSection: tabParam };
  }
  if (tabParam === "home" || tabParam === "lockin" || tabParam === "overview" || tabParam === "landing") {
    return { tab: "home", moreSection: "labs" };
  }
  if (options.roomCode) return { tab: "squad", moreSection: "labs" };
  return { tab: "home", moreSection: "labs" };
}

export function normalizeMoreSection(value: string | null): MoreSection {
  return value === "roasts" || value === "stats" || value === "labs" ? value : "labs";
}

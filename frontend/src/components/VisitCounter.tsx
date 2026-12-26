import { useEffect, useState } from "react";
import { getVisitStats, recordVisit } from "../api";
import type { VisitStats } from "../types";

const VISITOR_KEY = "lockin_visitor_id";
/** One page view per tab session: a refresh in the same tab doesn't double-count. */
const SESSION_KEY = "lockin_visit_recorded";

function visitorId(): string {
  try {
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function fmt(n: number): string {
  return n.toLocaleString("en-IN");
}

/** Footer visitor counter: page views, unique visitors, today, and a 7-day sparkline. */
export function VisitCounter() {
  const [stats, setStats] = useState<VisitStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const id = visitorId();
    let recorded = false;
    try {
      recorded = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      /* ignore */
    }
    const load = recorded ? getVisitStats() : recordVisit(id);
    load
      .then((s) => {
        if (!alive) return;
        setStats(s);
        if (!recorded) {
          try {
            window.sessionStorage.setItem(SESSION_KEY, "1");
          } catch {
            /* ignore */
          }
        }
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  if (failed) return null;
  if (!stats) {
    return (
      <div className="visit-counter" data-testid="visit-counter" aria-busy="true">
        👀 counting visits…
      </div>
    );
  }
  const days = stats.last_7_days;
  const peak = Math.max(1, ...days.map((d) => d.views));
  return (
    <div className="visit-counter" data-testid="visit-counter" title="Counted without cookies, IPs or personal data">
      <span className="visit-total">👀 {fmt(stats.total_views)} visits</span>
      <span className="visit-dot">·</span>
      <span>{fmt(stats.unique_visitors)} people</span>
      <span className="visit-dot">·</span>
      <span>{fmt(stats.today_views)} today</span>
      <span className="visit-spark" aria-hidden="true">
        {days.map((d) => (
          <i key={d.date} style={{ height: `${Math.max(15, Math.round((d.views / peak) * 100))}%` }} title={`${d.date}: ${d.views}`} />
        ))}
      </span>
    </div>
  );
}

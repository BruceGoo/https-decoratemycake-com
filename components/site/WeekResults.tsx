"use client";

import { useEffect, useState } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

// What really happened on the site in the last 7 days (GET /api/_site/stats):
// the count is read from the stored events, never written into the page.
export default function WeekResults() {
  const [stats, setStats] = useState<{ results: number; truncated: boolean } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/_site/stats", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && d.ok) setStats({ results: Number(d.results) || 0, truncated: Boolean(d.truncated) }); })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  // No number from the feed (null) or a zero count renders nothing: a zero is not proof.
  if (!stats || !(stats.results > 0)) return null;
  const raw = stats.truncated ? ui.weekResultsMore : stats.results === 1 ? ui.weekResultsOne : ui.weekResults;
  const [before, after] = raw.split("{count}");
  return (
    <p className="tier-proof" data-tool-output="week-results">
      {before}<strong>{stats.results}</strong>{after}
    </p>
  );
}

"use client";

import { useEffect, useState } from "react";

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
  if (!stats) return null;
  return (
    <p className="tier-proof" data-tool-output="week-results">
      {stats.truncated ? "More than" : ""} <strong>{stats.results}</strong> {stats.results === 1 ? "cake was" : "cakes were"} made and saved here in the last 7 days.
    </p>
  );
}

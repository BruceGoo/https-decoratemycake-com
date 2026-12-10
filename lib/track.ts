// The one typed entry the site's pages use to report a key action
// (owner-accounts.md, Events): window.__shipsiteEvents, then POST /api/_site/events.
import { installFunnel } from "./funnel.js";

export type Props = Record<string, string | number | boolean | null | undefined>;
export type Track = (name: string, props?: Props) => void;

// Names only the Worker's own server side may write (a browser-sent one is refused).
const SERVER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed", "checkout_expired"]);

const sent = new Set<string>();
let attempt = "";
let taskStarted = false;

// "production" only in a production build; a preview build never says so.
const ENVIRONMENT = process.env.NEXT_PUBLIC_BUILD_ENV === "production" ? "production" : "preview";

/** Reports one event: fire-and-forget, never throws, never waits on the page. */
export function track(name: string, props: Props = {}): void {
  if (typeof window === "undefined") return;
  if (SERVER_ONLY.has(name)) return;
  try {
    // Every task event carries one in-memory attempt id for this page load (no storage).
    if (name === "task_start" || name === "task_complete" || name === "task_error") {
      if (!attempt) attempt = "att_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
      const retry = name === "task_start" && taskStarted;
      if (name === "task_start") taskStarted = true;
      props = { ...props, attempt_id: attempt, retry };
    }
    const at = new Date().toISOString();
    const w = window as unknown as { __shipsiteEvents?: unknown[] };
    if (w.__shipsiteEvents) w.__shipsiteEvents.push({ name, path: location.pathname, at });
    // The page sends one envelope per event, as owner-accounts.md's snippet does.
    const body = JSON.stringify({ name, path: location.pathname, at, environment: ENVIRONMENT, props });
    // A burst (typing, taps) may not send the same event twice within a few seconds.
    if (sent.has(body)) return;
    sent.add(body);
    setTimeout(() => sent.delete(body), 5000);
    const url = "/api/_site/events";
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(url, { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body })
      .then((response) => { void response.body?.cancel().catch(() => {}); })
      .catch(() => {});
  } catch {}
}

/** Called once per page load: page_view, then the key actions through track(). */
export function installEvents(): void {
  if (typeof window === "undefined") return;
  if (window.__shipsiteTrack) return;
  const w = window as unknown as { __shipsiteEvents?: unknown[] };
  w.__shipsiteEvents = w.__shipsiteEvents || [];
  window.__shipsiteTrack = track;
  installFunnel((name, props) => track(name as never, (props ?? {}) as never));
  const ref = document.referrer ? (() => { try { return new URL(document.referrer).hostname; } catch { return null; } })() : null;
  let source: string | null = null;
  try { source = new URLSearchParams(location.search).get("utm_source"); } catch {}
  // A visit opens when the referrer is empty or another host and the page was not reloaded.
  let reloaded = false;
  try { reloaded = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload"; } catch {}
  const entrance = !reloaded && (!document.referrer || ref !== location.hostname);
  track("page_view", { entrance, referrer: ref, utm_source: source });
}


// The plan's funnel names: a click on a paid CTA is upgrade_click (trigger + tier id).
(function installUpgradeClick(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  document.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    const el = target?.closest?.("[data-shipsite-cta],[data-shipsite-checkout],a[href*='/api/pay']");
    if (!el) return;
    track("upgrade_click", { trigger: el.getAttribute("data-trigger") || el.textContent?.trim().slice(0, 40) || "cta", tier_id: el.getAttribute("data-shipsite-cta") || el.getAttribute("data-tier") || null });
  }, true);
})();

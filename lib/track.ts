// The site's pages report a key action through the site's one event helper,
// lib/shipsite-events.ts (owner-accounts.md, Events): the in-page record, the
// analytics platforms and POST /api/_site/events, at the moment the action happens.
// This file only adds what the cake tool attaches to its own task events.
import { pageView, track as report } from "./shipsite-events";

export type Props = Record<string, string | number | boolean | null | undefined>;
export type Track = (name: string, props?: Props) => void;

// Names only the Worker's own server side may write (a browser-sent one is refused).
const SERVER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed", "checkout_expired"]);

let taskStarted = false;

/** Reports one event at the moment it happens: fire-and-forget, never throws, never waits on the page. */
export function track(name: string, props: Props = {}): void {
  if (typeof window === "undefined") return;
  if (SERVER_ONLY.has(name)) return;
  try {
    // Every task event says whether this is the visitor's second start on this page load.
    const sent: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(props)) if (value !== undefined && value !== null) sent[key] = value as string | number | boolean;
    if (name === "task_start") {
      sent.retry = taskStarted;
      taskStarted = true;
    }
    report(name, sent);
  } catch {}
}

/** Called once by a page the measurement kit does not mount on (the gift page): page_view, then the key actions through track(). */
export function installEvents(): void {
  if (typeof window === "undefined") return;
  if (window.__shipsiteTrack) return;
  window.__shipsiteTrack = track;
  pageView();
}

"use client";

// Installs the site's event helper once per page (page_view on load, the key
// actions through track() when they happen) and, on the production site only,
// the owner's analytics tags read from lib/site-config.json (analyticsTags).
import { useEffect } from "react";
import siteConfig from "@/lib/site-config.json";
import { installEvents, track } from "@/lib/track";

type Tags = { ga4?: string; clarity?: string; cloudflare?: string; gtm?: string; plausible?: { src: string; domain: string } };

function addScript(src: string, attrs: Record<string, string> = {}) {
  const s = document.createElement("script");
  s.src = src; s.async = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

function loadAnalytics(tags: Tags) {
  if (tags.gtm) {
    const w = window as unknown as { dataLayer: unknown[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
  }
  if (tags.ga4) {
    const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () { w.dataLayer.push(arguments); };
    w.gtag("js", new Date());
    w.gtag("config", tags.ga4);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
  }
  if (tags.clarity) {
    const w = window as unknown as { clarity: { q: unknown[]; push: (...a: unknown[]) => void } };
    const c: { q: unknown[]; push: (...a: unknown[]) => void } = { q: [], push(...args: unknown[]) { (c.q as unknown[]).push(args); } };
    w.clarity = c;
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
  }
  if (tags.plausible?.src) {
    addScript(tags.plausible.src, { "data-domain": tags.plausible.domain || "" });
  }
  if (tags.cloudflare) {
    addScript("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) });
  }
}

// Reports one event when a page that is not the tool mounts (the pricing page
// is seen), at mount and not before.
export function TrackMount({ name, props = {} }: { name: string; props?: Record<string, string> }) {
  "use client";
  useEffect(() => { track(name, props); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function SiteEvents() {
  useEffect(() => {
    installEvents();
    const production = process.env.NEXT_PUBLIC_BUILD_ENV === "production";
    if (!production) return;
    const tags = ((siteConfig as { analyticsTags?: Tags }).analyticsTags || {}) as Tags;
    if (Object.keys(tags).length) loadAnalytics(tags);
  }, []);
  return null;
}

"use client";
// The site's analytics (owner-accounts.md, Analytics): read from lib/site-config.json
// analyticsTags, which Shipsite keeps current from the owner's settings, so the script
// turns on by itself once the owner has a Plausible id. Loaded on the production site
// only, on every page; with no id nothing loads. lib/shipsite-events.ts sends each
// key action to it.
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

const PLAUSIBLE_SRC = "https://plausible.io/js/script.js";

export function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const plausible = siteConfig.analyticsTags?.plausible;
    const domain = typeof plausible?.domain === "string" ? plausible.domain.trim() : "";
    const src = typeof plausible?.src === "string" ? plausible.src.trim() : "";
    if (!domain && !src) return;
    // One copy: a visitor navigating between pages keeps the page's head.
    if (document.head.querySelector("script[data-shipsite-plausible]")) return;
    const script = document.createElement("script");
    if (src) script.src = src;
    else { script.src = PLAUSIBLE_SRC; script.defer = true; }
    if (domain) script.dataset.domain = domain;
    script.dataset.shipsitePlausible = "";
    document.head.appendChild(script);
  }, []);
  return null;
}

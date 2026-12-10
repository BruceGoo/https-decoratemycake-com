"use client";
// The site's own one-shot report: sends one event when the component mounts.
import { useEffect } from "react";
import { track } from "../../lib/shipsite-events";

export function TrackMount({ name, props = {} }: { name: string; props?: Record<string, string> }) {
  useEffect(() => { track(name, props); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

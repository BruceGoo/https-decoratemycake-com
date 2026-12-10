// Types for the window state the site's event helpers install (lib/track.ts, lib/funnel.js).
interface ShipsiteFunnelState {
  version: string;
  ref: string;
  events: { name: string; props: Record<string, unknown>; at: string }[];
}

interface Window {
  __shipsiteFunnel?: ShipsiteFunnelState;
  __shipsiteTrack?: (name: string, props?: Record<string, string | number | boolean | null | undefined>) => void;
}

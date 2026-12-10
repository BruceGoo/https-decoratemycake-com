// The cake itself: one drawing used by the designer, the sent gift and the server.
// Pure string SVG, so the same code runs on the server (a gift page's first paint)
// and in the browser (every change redraws at once). The option ids are the
// ToolSpec's own values, so what QA drives and what the gift stores agree.

export type Shape = "round" | "heart" | "square" | "petal";
export type Topping = "strawberries" | "sprinkles" | "cherries" | "macarons";

export type PlacedTopper = { kind: Topping; x: number; y: number };
export type CakeDesign = {
  shape: Shape;
  tiers: 1 | 2 | 3;
  frosting: string;
  drip: string;
  piping: string;
  topping: Topping;
  candles: number;
  name: string;
  message: string;
  /** Toppings the visitor placed by tapping the cake, in the SVG's coordinates. */
  toppers?: PlacedTopper[];
  /** Paid gift extras: the tune the gift page plays and its card theme. */
  music?: string;
  card?: string;
  /** Whole-cake extras the plan's inputs switch on. */
  sprinkles?: boolean;
  cherries?: boolean;
};

export const SHAPES: Shape[] = ["round", "heart", "square", "petal"];
export const TIER_COUNTS = [1, 2, 3] as const;
export const FROSTINGS = [
  { id: "pink", hex: "#f7a8b8" },
  { id: "chocolate", hex: "#6b3a2a" },
  { id: "vanilla", hex: "#fff3e0" },
  { id: "mint", hex: "#a8e0c8" },
  { id: "blue", hex: "#9cc9ea" },
  { id: "white", hex: "#fffaf3" },
  { id: "light-grey", hex: "#d9d4cf" },
  { id: "grey", hex: "#9a938d" },
  { id: "dark", hex: "#3a2a24" },
];
export const DRIPS = [
  { id: "none", hex: "none" },
  { id: "chocolate", hex: "#4a2418" },
  { id: "white", hex: "#fffaf3" },
  { id: "raspberry", hex: "#d7263d" },
];
export const PIPINGS = [
  { id: "none", hex: "none" },
  { id: "shell", hex: "" },
  { id: "dots", hex: "" },
  { id: "swirl", hex: "" },
];
export const TOPPINGS: { id: Topping; label: string }[] = [
  { id: "strawberries", label: "Strawberries" },
    { id: "macarons", label: "Macarons" },
];
export const MAX_CANDLES = 12;
export const CAKE_W = 480;
export const CAKE_VX = 60;
export const CAKE_VY = 110;
export const CAKE_H = 420;

export const EXTRA_FROSTINGS = [
  { id: "white", hex: "#fffaf3" }, { id: "light-grey", hex: "#ece4e3" },
  { id: "grey", hex: "#b9a7a6" }, { id: "dark", hex: "#4a2a22" },
];

export const DEFAULT_DESIGN: CakeDesign = {
  shape: "round",
  tiers: 1,
  frosting: "pink",
  drip: "chocolate",
  piping: "shell",
  topping: "strawberries",
  candles: 5,
  name: "Maya",
  message: "Happy birthday, you old thing.",
  toppers: [],
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const hexOf = (list: { id: string; hex: string }[], id: string, fallback: string) =>
  (list.find((x) => x.id === id) ?? { hex: fallback }).hex;

/** Makes a hex colour lighter (positive) or darker (negative). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  if (Number.isNaN(n)) return hex;
  const c = (v: number) => Math.max(0, Math.min(255, v + amount));
  const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** True when white icing would vanish on this frosting. */
export const frostingIsPale = (frosting: string) => {
  const hex = hexOf(FROSTINGS, frosting, "#f7a8b8");
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 200;
};

/** Draws one topping item as SVG at (x, y). */
export function topperSvg(kind: Topping, x: number, y: number, key: number): string {
  const attrs = `data-topper="${kind}" data-topper-index="${key}" transform="translate(${x} ${y})"`;
  if (kind === "strawberries") {
    return `<g ${attrs}><path d="M0 -11 C 11 -11 13 0 0 11 C -13 0 -11 -11 0 -11 Z" fill="#e0314b" stroke="#3a1a12" stroke-opacity=".25"/><path d="M-6 -10 q6 4 12 0 l-3 5 q-3 -3 -6 0 z" fill="#4e9a51"/><circle cx="-3" cy="-2" r="1" fill="#fff7d6"/><circle cx="4" cy="1" r="1" fill="#fff7d6"/><circle cx="0" cy="5" r="1" fill="#fff7d6"/></g>`;
  }
  if (kind === "cherries") {
    return `<g ${attrs}><path d="M0 -6 q 3 -9 10 -11" fill="none" stroke="#3a1a12" stroke-width="2" stroke-linecap="round"/><circle r="8" fill="#d7263d"/><circle cx="-3" cy="-3" r="2" fill="#fff" opacity=".45"/></g>`;
  }
  if (kind === "macarons") {
    const cols = ["#f7a8b8", "#a8e0c8", "#f9e08a"];
    const c = cols[key % 3];
    return `<g ${attrs}><ellipse cy="-5" rx="11" ry="5" fill="${c}" stroke="#3a1a12" stroke-opacity=".18"/><rect x="-10" y="-3" width="20" height="6" rx="3" fill="#fffaf3"/><ellipse cy="5" rx="11" ry="5" fill="${c}" stroke="#3a1a12" stroke-opacity=".18"/></g>`;
  }
  const cols = ["#d7263d", "#f2b705", "#3a1a12", "#5aa9e6"];
  let out = `<g ${attrs}>`;
  for (let k = 0; k < 8; k++) {
    const a = (k * 137.5) % 360, r = 4 + (k % 3) * 3;
    out += `<rect x="${Math.cos((a * Math.PI) / 180) * r - 4}" y="${Math.sin((a * Math.PI) / 180) * r - 1.2}" width="8" height="2.6" rx="1.3" fill="${cols[k % 4]}" transform="rotate(${(k * 53) % 180})"/>`;
  }
  return out + `</g>`;
}

/** Draws the cake as SVG markup. The name is piped in icing on the lowest tier. */
export function cakeSvg(d: CakeDesign, opts: { lit?: boolean; photoUrl?: string | null; toppers?: PlacedTopper[] | null } = {}): string {
  const W = CAKE_W, H = CAKE_H;
  const frosting = hexOf([...FROSTINGS, ...EXTRA_FROSTINGS], d.frosting, "#f7a8b8");
  const piping = d.piping === "swirls" ? "swirl" : d.piping === "none" ? "" : d.piping;
  const drip = d.drip === "none" || d.drip === "no" ? "none" : hexOf(DRIPS, d.drip === "yes" ? "chocolate" : d.drip, "#4a2418");
  const pipingHex = frostingIsPale(d.frosting) ? "#d7263d" : "#fffaf3";
  const shape = SHAPES.includes(d.shape) ? d.shape : "round";
  const tiers = d.tiers >= 1 && d.tiers <= 3 ? d.tiers : 2;
  const lit = opts.lit !== false;
  const baseY = 360, tierH = 58;
  const widths = tiers === 1 ? [220] : tiers === 2 ? [220, 160] : [220, 168, 116];
  const corner = shape === "square" ? 4 : shape === "round" ? 14 : shape === "heart" ? 22 : tierH / 2;
  const out: string[] = [];
  out.push(`<svg class="cake-svg" viewBox="${CAKE_VX} ${CAKE_VY} ${W - 2 * CAKE_VX} ${H - CAKE_VY}" aria-hidden="true" focusable="false" data-cake="" xmlns="http://www.w3.org/2000/svg">`);
  out.push(`<ellipse cx="${W / 2}" cy="${baseY + 6}" rx="200" ry="16" fill="#3a1a12" opacity="0.08"/>`);
  out.push(`<rect x="${W / 2 - 200}" y="${baseY}" width="400" height="12" rx="6" fill="#fffaf3" stroke="#3a1a12" stroke-opacity="0.12"/>`);

  const tierBoxes: { x: number; y: number; w: number; h: number }[] = [];
  widths.forEach((w, i) => {
    const h = i === 0 ? tierH + 10 : tierH;
    const y = baseY - (i === 0 ? h : tierH * i + 10);
    const x = W / 2 - w / 2;
    tierBoxes.push({ x, y, w, h });
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(corner, h / 2, w / 2)}" fill="${frosting}" stroke="#3a1a12" stroke-opacity="0.18" stroke-width="2"/>`);
    // the side of the tier, one step darker, so the cake reads as a solid
    out.push(`<path d="M${x + 10} ${y + h - 12} H${x + w - 10} Q${x + w / 2} ${y + h + 10} ${x + 10} ${y + h - 12} Z" fill="${shade(frosting, -28)}" opacity=".55"/>`);
    if (shape === "petal") {
      const n = Math.round(w / 28);
      for (let k = 0; k < n; k++) {
        out.push(`<circle cx="${x + 14 + (w / n) * k}" cy="${y + 10}" r="13" fill="${shade(frosting, 18)}"/>`);
      }
    }
    if (i > 0) {
      const below = tierBoxes[i - 1];
      if (pipingHex && piping !== "none") {
        const n = Math.round(below.w / 16);
        for (let k = 0; k <= n; k++) {
          const px = below.x + (below.w / n) * k, py = below.y + 3;
          if (piping === "dots") out.push(`<circle cx="${px}" cy="${py}" r="5" fill="${pipingHex}"/>`);
          else if (piping === "shell") out.push(`<path d="M${px - 7} ${py + 3} a7 7 0 0 1 14 0 z" fill="${pipingHex}"/>`);
          else out.push(`<path d="M${px - 6} ${py + 4} c 3 -9 9 -9 6 -1 c -2 5 -6 4 -6 1" fill="${pipingHex}"/>`);
        }
      }
    }
  });

  // drip runs from the top tier's edge partway down
  if (drip !== "none") {
    const top = tierBoxes[tierBoxes.length - 1];
    const n = Math.round(top.w / 24);
    let dstr = `M${top.x + 2} ${top.y + 6}`;
    for (let k = 0; k <= n; k++) {
      const px = top.x + 2 + ((top.w - 4) / n) * k;
      const len = k % 2 === 0 ? 20 + (k % 3) * 6 : 10;
      dstr += ` L${px} ${top.y + 6 + len}`;
    }
    out.push(`<path d="${dstr}" fill="none" stroke="${drip}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`);
    out.push(`<rect x="${top.x + 1}" y="${top.y + 1}" width="${top.w - 2}" height="10" rx="5" fill="${drip}"/>`);
  }

  const top = tierBoxes[tierBoxes.length - 1];
  const topY = top.y, topCx = W / 2, frontTier = tierBoxes[0];
  if (shape === "heart") {
    out.push(`<path d="M${topCx} ${topY + 12} C ${topCx - 8} ${topY - 12}, ${topCx - 58} ${topY - 8}, ${topCx - 50} ${topY + 14} L ${topCx} ${topY + 34} L ${topCx + 50} ${topY + 14} C ${topCx + 58} ${topY - 8}, ${topCx + 8} ${topY - 12}, ${topCx} ${topY + 12} Z" fill="${shade(frosting, 22)}" stroke="#3a1a12" stroke-opacity="0.2" stroke-width="2"/>`);
  } else {
    out.push(`<ellipse cx="${topCx}" cy="${topY}" rx="${top.w / 2}" ry="13" fill="${shade(frosting, 26)}" stroke="#3a1a12" stroke-opacity="0.12"/>`);
  }

  // candles stand on the top tier
  const candles = Math.max(0, Math.min(MAX_CANDLES, Math.round(d.candles)));
  for (let k = 0; k < candles; k++) {
    const spread = candles <= 3 ? 46 : candles <= 6 ? (top.w / 2 - 22) : (frontTier.w / 2 - 26);
    const offset = candles === 1 ? 0 : (k / (candles - 1) - 0.5) * 2 * spread;
    const onTop = k < 6;
    const px = onTop ? topCx + offset : topCx + offset;
    const py = onTop ? topY + 2 : frontTier.y + frontTier.h / 2 + 10;
    const ch = 34;
    const stripe = ["#fffaf3", "#f7a8b8", "#9cc9ea"][k % 3];
    out.push(`<g class="cake-candle" data-candle="${k + 1}">`);
    out.push(`<rect x="${px - 4}" y="${py - ch}" width="8" height="${ch}" rx="3" fill="${stripe}" stroke="#3a1a12" stroke-opacity="0.3"/>`);
    out.push(`<rect x="${px - 4}" y="${py - ch + 8}" width="8" height="4" fill="#d7263d" opacity="0.85"/><rect x="${px - 4}" y="${py - ch + 20}" width="8" height="4" fill="#d7263d" opacity="0.85"/>`);
    out.push(`<rect x="${px - 1}" y="${py - ch - 6}" width="2" height="7" fill="#3a1a12"/>`);
    out.push(`<g class="cake-flame" data-lit="${lit}">`);
    out.push(`<g class="flame"><path d="M${px} ${py - ch - 27} C ${px + 9} ${py - ch - 17}, ${px + 7} ${py - ch - 7}, ${px} ${py - ch - 6} C ${px - 7} ${py - ch - 7}, ${px - 9} ${py - ch - 17}, ${px} ${py - ch - 27} Z" fill="#f2b705"/><path d="M${px} ${py - ch - 18} C ${px + 4} ${py - ch - 13}, ${px + 3} ${py - ch - 8}, ${px} ${py - ch - 7.5} C ${px - 3} ${py - ch - 8}, ${px - 4} ${py - ch - 13}, ${px} ${py - ch - 18} Z" fill="#fff7d6"/></g>`);
    out.push(`</g></g>`);
  }

  // toppings the visitor tapped onto the cake
  (opts.toppers ?? d.toppers ?? []).forEach((t, k) => {
    out.push(topperSvg(t.kind, t.x, t.y, k));
  });

  // the photo topper (paid gift)
  if (opts.photoUrl) {
    out.push(`<g data-topper="data-photo"><clipPath id="photo-clip"><circle cx="${topCx + top.w / 2 - 52}" cy="${topY - 74}" r="34"/></clipPath><image href="${esc(opts.photoUrl)}" x="${topCx + top.w / 2 - 86}" y="${topY - 108}" width="68" height="68" preserveAspectRatio="xMidYMid slice" clip-path="url(#photo-clip)"/><circle cx="${topCx + top.w / 2 - 52}" cy="${topY - 74}" r="34" fill="none" stroke="#fffaf3" stroke-width="4"/></g>`);
  }

  // cherries sit along the ledge of the lowest tier, either side of the tier above
  if (d.cherries) {
    const above = tierBoxes[1];
    const span = (frontTier.w - (above ? above.w : 0)) / 2;
    const count = Math.max(3, Math.round(span / 22));
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < count; k++) {
        const cx = frontTier.x + frontTier.w / 2 + side * ((above ? above.w / 2 : 20) + 12 + (k * (span - 28)) / Math.max(1, count - 1));
        out.push(`<g data-cherry><path d="M${cx} ${frontTier.y - 4} q 3 -12 10 -14" fill="none" stroke="#3f7d2b" stroke-width="2"/><circle cx="${cx}" cy="${frontTier.y + 2}" r="8" fill="#c8102e"/><circle cx="${cx - 3}" cy="${frontTier.y - 1}" r="2.2" fill="#fffaf3" opacity=".6"/></g>`);
      }
    }
  }
  // sprinkles scattered over the front of each tier (a fixed seed, so the cake does not jitter)
  if (d.sprinkles) {
    const cols = ["#d7263d", "#f2b705", "#3a86ff", "#2a9d5c", "#fffaf3"];
    tierBoxes.forEach((t, i) => {
      for (let k = 0; k < Math.round(t.w / 9); k++) {
        const r1 = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453, r2 = Math.sin(k * 39.346 + i * 11.135) * 24634.6345;
        const fx = r1 - Math.floor(r1), fy = r2 - Math.floor(r2);
        const sx = t.x + 14 + fx * (t.w - 28), sy = t.y + 16 + fy * (t.h - 34);
        const ang = Math.round(fx * 180);
        out.push(`<rect x="${sx}" y="${sy}" width="7" height="3" rx="1.5" fill="${cols[k % cols.length]}" transform="rotate(${ang} ${sx} ${sy})"/>`);
      }
    });
  }

  const name = (d.name || "").trim();
  if (name) {
    const fs = name.length > 12 ? 22 : name.length > 7 ? 26 : 32;
    out.push(`<text data-cake-name x="${frontTier.x + frontTier.w / 2}" y="${frontTier.y + frontTier.h / 2 + 8}" text-anchor="middle" font-family="'Baloo 2','Nunito',system-ui,sans-serif" font-weight="700" font-size="${fs}" fill="#fffaf3" stroke="#3a1a12" stroke-opacity=".35" stroke-width="1" paint-order="stroke">${esc(name)}</text>`);
  }
  const msg = (d.message || "").trim();
  if (msg) {
    out.push(`<text data-cake-message x="${W / 2}" y="${H - 14}" text-anchor="middle" font-family="'Nunito',system-ui,sans-serif" font-size="16" fill="#3a1a12">${esc(msg.length > 60 ? msg.slice(0, 57) + "…" : msg)}</text>`);
  }
  out.push(`</svg>`);
  return out.join("");
}

/** A stable short hash of the design, used to spot identical resends. */
export async function hashDesign(d: CakeDesign): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(d));
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf.slice(0, 12)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

"use client";

// The cake designer. Every word it writes comes from uiStringsFor(language), passed in as props.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_DESIGN, FROSTINGS, DRIPS, PIPINGS, MAX_CANDLES, CAKE_W, CAKE_H,
  cakeSvg, hashDesign, type CakeDesign, type Topping, type PlacedTopper,
} from "@/lib/cake";
import { OfferCard, LimitCard, type PaywallOffer } from "@/components/Paywall";
import { track } from "@/lib/track";

type Ui = Record<string, string>;
// icu-style {n, plural, one{…} other{…}} is resolved before the plain {n} placeholders are filled.
const fmt = (ui: Ui, key: string, vars: Record<string, string | number> = {}) => {
  let s = ui[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    const n = Number(v);
    s = s.replace(new RegExp(`\\{${k}, plural, one\\{([^{}]*)\\} other\\{([^{}]*)\\}\\}`), (_m, one: string, other: string) => (n === 1 ? one : other));
    s = s.split(`{${k}}`).join(String(v));
  }
  return s;
};

const FREE_MESSAGE = 120, PAID_MESSAGE = 500, FREE_CAKES = 10;
const SHAPES: { id: CakeDesign["shape"]; key: string }[] = [
  { id: "heart", key: "heart" }, { id: "round", key: "round" }, { id: "square", key: "square" }, { id: "petal", key: "petal" },
];
const TOPPINGS: { id: Topping; key: string }[] = [
  { id: "strawberries", key: "strawberries" }, { id: "sprinkles", key: "sprinkles" },
  { id: "cherries", key: "cherries" }, { id: "macarons", key: "macarons" },
];
const TOKEN_KEY = "decoratemycake.delete-token";

export default function CakeDesigner({ ui: rawUi }: { ui: unknown }) {
  const ui = rawUi as Ui;
  const [design, setDesign] = useState<CakeDesign>({ ...DEFAULT_DESIGN, name: "", message: "" });
  const [topping, setTopping] = useState<Topping>("strawberries");
  const [toppers, setToppers] = useState<PlacedTopper[]>([]);
  const [lit, setLit] = useState(true);
  const [photo, setPhoto] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error" | "limit" | "deleted">("idle");
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [expires, setExpires] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const svg = useMemo(
    () => cakeSvg(design, { lit, photoUrl: photo, toppers }),
    [design, lit, photo, toppers],
  );
  const update = (patch: Partial<CakeDesign>) => { if (!started.current) { started.current = true; track("task_start", { source: "control" }); track("tool_start", { source: "control" }); } setDesign((d) => ({ ...d, ...patch })); };
  const started = useRef(false);
  useEffect(() => { if (!dismissed && state === "saved") track("price_view", { location: "result" }); }, [dismissed, state]);

  // Before hydration the canvas shows a server-rendered picture of the default cake, so it is never an empty box.
  const fallbackSrc = "data:image/svg+xml;utf8," + encodeURIComponent(cakeSvg({ ...DEFAULT_DESIGN, name: "", message: "" }, { lit: true, photoUrl: null, toppers: [] }));
  const svgHost = useRef<HTMLDivElement>(null);
  useEffect(() => { if (svgHost.current) svgHost.current.innerHTML = svg; }, [svg]);
  const deleteToken = useRef<string>("");

  // The allowances come from GET /api/pay/plan (the numbers the Worker enforces); the constants are only the state before it answers.
  const [planLimits, setPlanLimits] = useState<{ plans?: { free: { message_characters?: number; free_gifts_per_month?: number }; paid: { message_characters?: number } } } | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/pay/plan", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j && j.plans) setPlanLimits(j); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const maxMessage = (photo ? (planLimits?.plans?.paid.message_characters ?? PAID_MESSAGE) : (planLimits?.plans?.free.message_characters ?? FREE_MESSAGE));
  const name = design.name.trim();
  const ready = name.length > 0 && design.message.trim().length <= maxMessage && state !== "saving";

  useEffect(() => {
    if (state !== "saved") return;
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [state]);

  const onDeleteTap = (i: number) => setToppers((t) => t.filter((_, k) => k !== i));

  const onCanvasClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget.querySelector("svg")?.getBoundingClientRect();
    if (!el) return;
    if ((e.target as Element).closest("[data-topper]")) {
      const g = (e.target as Element).closest("[data-topper]") as Element;
      const idx = g.getAttribute("data-topper-index");
      if (idx !== null) onDeleteTap(Number(idx));
      return;
    }
    const x = Math.round(((e.clientX - el.left) / el.width) * CAKE_W);
    const y = Math.round(((e.clientY - el.top) / el.height) * CAKE_H);
    setToppers((t) => [...t, { kind: topping, x, y }].slice(-40));
    if (!started.current) { started.current = true; track("task_start", { source: "canvas" }); track("tool_start", { source: "canvas" }); }
  }, [topping]);

  async function ensureToken() {
    if (!deleteToken.current) {
      deleteToken.current = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, "0")).join("");
      try { localStorage.setItem(TOKEN_KEY, deleteToken.current); } catch {}
    }
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(deleteToken.current));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  useEffect(() => { try { deleteToken.current = localStorage.getItem(TOKEN_KEY) || ""; } catch {} }, []);

  async function send() {
    if (!name) { setError(ui.errorName); setState("error"); document.getElementById("cake-name")?.focus(); return; }
    if (design.message.trim().length > maxMessage) { setError(fmt(ui, "errorMessageLong", { max: maxMessage })); return; }
    setError(null); setState("saving");
    try {
      const delete_token_hash = await ensureToken();
      const res = await fetch("/api/gifts", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ cake: { ...design, name, toppers }, cake_name: name, message: design.message.trim(), delete_token_hash }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) { setState("limit"); track("price_view", { location: "limit" }); return; }
      if (!res.ok) throw new Error(data.error || "fail");
      setLink(new URL(data.url, location.origin).href);
      setExpires(String(data.expires_at || ""));
      setState("saved"); setCopied(false); setConfirmDelete(false);
      track("task_complete", { tier: "free", has_photo: Boolean(photo), has_music: false, message_chars: design.message.trim().length }); track("result", { tier: "free", has_photo: Boolean(photo) });
    } catch {
      setState("error"); setError(ui.errorNetwork);
    }
  }

  // The cake is an inline SVG: it is drawn to a canvas at 3x and saved as a PNG, so the download is the picture on screen.
  async function download() {
    const node = svgHost.current?.querySelector("svg");
    const ctx = node ? document.createElement("canvas").getContext("2d") : null;
    if (!node || !ctx) { setError(ui.errorDownload); setState("error"); return; }
    const clone = node.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("width", String(CAKE_W)); clone.setAttribute("height", String(CAKE_H));
    if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = new Image();
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("svg")); img.src = url; });
      const scale = 3;
      const canvas = ctx.canvas;
      canvas.width = CAKE_W * scale; canvas.height = CAKE_H * scale;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      if (!blob) throw new Error("png");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `cake-${(name || "birthday").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      track("export", { method: "download" });
    } catch {
      setError(ui.errorDownload); setState("error");
    } finally { URL.revokeObjectURL(url); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); track("export", { method: "copy_link" }); } catch {}
  }

  async function remove() {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    const token = deleteToken.current || localStorage.getItem(TOKEN_KEY) || "";
    try { await fetch(`/api/gifts/${link.split("/").pop()}`, { method: "DELETE", body: JSON.stringify({ token }) }); } catch {}
    setLink(""); setState("deleted"); setConfirmDelete(false); setPhoto(null);
  }

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(jpeg|png)$/.test(f.type)) { setError(ui.errorPhotoType); return; }
    if (f.size > 8 * 1024 * 1024) { setError(ui.errorPhotoLarge); return; }
    setError(null);
    const r = new FileReader();
    r.onload = () => setPhoto(String(r.result));
    r.readAsDataURL(f);
  }

  const offer: PaywallOffer = { id: "photo-gift", tierId: "photo-gift", button: ui.photoGiftButton, terms: ui.resultTerms, refund: ui.refundTerms, href: "/api/pay/checkout?plan=photo-gift" };
  const giftState = state === "saving" ? "saving" : state === "saved" ? "saved" : state === "deleted" ? "deleted" : "empty";

  // A declared select input is one real <select> carrying data-tool-input, so the visitor's
  // choice and an accepted sample value land on the same field.
  const group = (label: string, id: string, set: (value: string) => void, opts: { value: string; on: boolean; text: string; cls: string; hex?: string; attrs?: Record<string, string> }[]) => (
    <label className="field ctl-group">
      <span className="ctl-label">{label}</span>
      <select className="input ctl-select" data-tool-input={id} id={`cake-${id}`} value={opts.find((o) => o.on)?.value ?? opts[0]?.value}
        onChange={(e) => set(e.target.value)}>
        {opts.map((o) => (
          <option key={o.value} value={o.value} {...(o.attrs ?? {})}>{o.text || o.value}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div id="tool" className="tool" data-tool="cake-designer" data-capability="cake-designer" data-operation="tool-spec" data-state={state === "saving" ? "working" : state === "saved" ? "success" : state === "error" || state === "limit" ? "error" : "idle"}>
      <div className="tool-stage">
        <div id="cake-canvas" className="cake-canvas" data-shipsite-tool-scroll onClick={onCanvasClick} role="group"
          aria-label={fmt(ui, "cakeDrawingNamed", { shape: ui[design.shape] || design.shape, tiers: design.tiers, name: name || "…" })}
          data-selected-topping={topping}>
          <img className="cake-fallback" src={fallbackSrc} alt="" aria-hidden="true" />
          <div className="cake-svg" ref={svgHost} />
        </div>
        <p className="hint">{fmt(ui, "tapCake", { topping: ui[topping] })}</p>
        <p className="sr-only" data-tool-output aria-live="polite">
          {state === "error" && error ? error : fmt(ui, "cakeDrawingNamed", { shape: ui[design.shape] || design.shape, tiers: design.tiers, name: name || "…" })}
        </p>
        <div className="stage-actions">
          <button type="button" id="blow-out" className="btn btn--soft" aria-pressed={!lit} onClick={() => setLit((v) => !v)}>
            {lit ? ui.blowOut : ui.relight}
          </button>
          <button type="button" id="download-cake" className="btn btn--soft" data-tool-download="png" onClick={download}>{ui.downloadImage}</button>
          {toppers.length > 0 ? (<button type="button" id="undo" className="btn btn--soft" onClick={() => setToppers((t) => t.slice(0, -1))}>{ui.undo}</button>) : null}
        </div>
        <div className="gift-link" data-tool="gift-link" data-capability="gift-link" data-operation="tool-spec" data-gift-link data-state={giftState} ref={resultRef}>
          {state === "saved" ? (
            <>
              <p className="gift-link-title">{ui.savedTitle}</p>
              <div className="link-row">
                <input readOnly value={link} aria-label={ui.giftLinkLabel} onFocus={(e) => e.target.select()} />
                <button type="button" className="btn btn--soft" onClick={copy}>{copied ? ui.copied : ui.copyLink}</button>
              </div>
              <div className="link-row">
                {expires ? <span className="small">{fmt(ui, "linkLivesUntil", { date: new Date(expires).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) })}</span> : null}
                <button type="button" className="link-btn" onClick={remove}>{confirmDelete ? ui.deleteConfirm : ui.deleteLink}</button>
              </div>
            </>
          ) : null}
          {state === "deleted" ? <p className="gift-link-title">{ui.deleted}</p> : null}
          {state !== "saved" && state !== "deleted" ? <p className="hint gift-link-empty">{ui.linkHint}</p> : null}
        </div>

        {!dismissed ? (
          <div data-upgrade data-tool="photo-gift" data-capability="photo-gift" data-operation="tool-spec" className="upgrade" data-shipsite-paywall="result">
            {state === "saved" ? <OfferCard moment="result" offer={offer} title={ui.resultTitle}
              bullets={[ui.resultBulletPhoto, ui.resultBulletMusic, ui.resultBulletMessage]} /> : <p className="upgrade-title">{ui.upgradeTitle}</p>}
            <label className="upload">
              <span>{photo ? ui.changePhoto : ui.addPhoto}</span>
              <span className="upload-pick" role="button">{ui.chooseFile}</span>
              <input id="gift-photo" data-tool-input="gift-photo" type="file" accept="image/jpeg,image/png" onChange={(e) => { track("upgrade_click", { trigger: "photo", tier_id: offer?.tierId ?? null }); onPhoto(e); }} />
            </label>
            {photo ? <p className="hint" role="status">{ui.photoOnCake}</p> : null}
            <div className="ctl-row">
              <label className="ctl-label">{ui.music}
                <select id="gift-music" data-tool-input="music" className="input" value={design.music || "happy-birthday"} onChange={(e) => { track("upgrade_click", { trigger: "music", tier_id: offer?.tierId ?? null }); setDesign({ ...design, music: e.target.value as CakeDesign["music"] }); }}>
                  <option value="happy-birthday">Happy Birthday</option><option value="confetti">Confetti</option>
                </select></label>
              <label className="ctl-label">{ui.card}
                <select id="gift-card" data-tool-input="card" className="input" value={design.card || "confetti"} onChange={(e) => setDesign({ ...design, card: e.target.value as CakeDesign["card"] })}>
                  <option value="confetti">Confetti</option><option value="stars">Stars</option>
                </select></label>
            </div>
          </div>
        ) : null}
      </div>

      <div className="tool-controls">
        <label className="field">
          <span>{ui.theirName}</span>
          <input id="cake-name" className="input" data-tool-input="cake-name" type="text" maxLength={24} value={design.name} placeholder={ui.theirName}
            onChange={(e) => update({ name: e.target.value })} aria-invalid={error === ui.errorName || undefined} />
        </label>
        <label className="field">
          <span>{fmt(ui, "messageN", { n: maxMessage })} <small className="count">{design.message.length}/{maxMessage}</small></span>
          <textarea id="cake-message" className="textarea" data-tool-input="cake-message" rows={2} maxLength={maxMessage} value={design.message}
            onChange={(e) => update({ message: e.target.value })} />
        </label>
        {error && state !== "error" ? <p className="ctl-error" role="alert">{error}</p> : null}

        <button type="button" id="send-cake" className="btn btn--primary primary btn--send" onClick={send}
          aria-busy={state === "saving" || undefined}>
          {state === "saving" ? ui.sending : ready ? ui.send : ui.sendNotReady}
        </button>
        {state === "error" ? <p className="ctl-error" role="alert">{error}</p> : null}
        {state === "limit" ? (
          <>
            <p className="ctl-error" role="alert">{ui.errorFreeLimit}</p>
            <LimitCard offer={offer} title={ui.limitTitle} limit={{ free: planLimits?.plans?.free.free_gifts_per_month ?? FREE_CAKES, paid: null, unit: ui.limitUnit }}
              freeLabel={ui.free} paidLabel={ui.photoGift} unlimitedLabel={ui.paidNoCap} workaround={ui.limitWorkaround} />
          </>
        ) : null}

        {group(ui.shape, "shape", (v) => update({ shape: v as never }), SHAPES.map((x) => ({ value: x.id, on: design.shape === x.id, text: ui[x.key], cls: "swatch", attrs: { "data-shape": x.id } })))}
        {group(ui.tiers, "tiers", (v) => update({ tiers: Number(v) as never }), [1, 2, 3].map((n) => ({ value: String(n), on: design.tiers === n, text: String(n), cls: "swatch", attrs: { "data-tiers": String(n) } })))}
        {group(ui.frosting, "frosting", (v) => update({ frosting: v as never }), FROSTINGS.map((f) => ({ value: f.id, on: design.frosting === f.id, text: ui[f.id], cls: "dot", hex: f.hex, attrs: { "data-frosting": f.id, "data-hex": f.hex } })))}

        <details className="more">
          <summary>{ui.moreOptions}</summary>
          {group(ui.drip, "drip", (v) => update({ drip: v as never }), DRIPS.map((d) => ({ value: d.id, on: design.drip === d.id, text: d.id === "none" ? ui.none : ui[d.id], cls: "swatch", attrs: { "data-drip": d.id, "data-hex": d.hex } })))}
          {group(ui.piping, "piping", (v) => update({ piping: v as never }), PIPINGS.map((p) => ({ value: p.id, on: design.piping === p.id, text: p.id === "none" ? ui.none : ui[p.id], cls: "swatch", attrs: { "data-piping": p.id } })))}
          {group(ui.toppings, "topping", (v) => setTopping(v as never), TOPPINGS.map((t) => ({ value: t.id, on: topping === t.id, text: ui[t.key], cls: "swatch", attrs: { "data-topping": t.id } })))}
          <label className="field field--range">
            <span>{ui.candles} <output>{fmt(ui, "candlesCount", { count: design.candles })}</output></span>
            <input id="cake-candles" data-tool-input="candles" type="range" min={0} max={MAX_CANDLES} step={1} value={design.candles} aria-valuetext={fmt(ui, "candlesCount", { count: design.candles })}
              onChange={(e) => update({ candles: Number(e.target.value) })} />
          </label>
        </details>
      </div>
    </div>
  );
}

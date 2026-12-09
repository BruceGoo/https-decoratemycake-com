"use client";

// The cake designer. Every word it writes comes from uiStringsFor(language), passed in as props.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_DESIGN, FROSTINGS, DRIPS, PIPINGS, MAX_CANDLES, CAKE_W, CAKE_H,
  cakeSvg, hashDesign, type CakeDesign, type Topping, type PlacedTopper,
} from "@/lib/cake";
import { OfferCard, LimitCard, type PaywallOffer } from "@/components/Paywall";

type Ui = Record<string, string>;
const fmt = (ui: Ui, key: string, vars: Record<string, string | number> = {}) => {
  let s = ui[key] ?? key;
  let plural = "other";
  for (const [k, v] of Object.entries(vars)) {
    if (k === `${Object.keys(vars)[0]}, plural`) continue;
    const n = Number(v);
    s = s.split(`{${k}}`).join(String(v));
    const m = s.match(new RegExp(`\\{${k}, plural, one\\{([^}]*)\\} other\\{([^}]*)\\}\\}`));
    if (m) s = s.split(m[0]).join(n === 1 ? m[1] : m[2]);
    if (m) plural = n === 1 ? "one" : "other";
  }
  void plural;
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
  const svgHost = useRef<HTMLDivElement>(null);
  const svg = useMemo(
    () => cakeSvg(design, { lit, photoUrl: photo, toppers }),
    [design, lit, photo, toppers],
  );
  const update = (patch: Partial<CakeDesign>) => setDesign((d) => ({ ...d, ...patch }));

  useEffect(() => {
    const host = svgHost.current;
    if (!host) return;
    const svgEl = new DOMParser().parseFromString(svg, "text/html").querySelector("svg");
    if (svgEl) host.replaceChildren(host.ownerDocument.importNode(svgEl, true));
  }, [svg]);
  const deleteToken = useRef<string>("");

  const maxMessage = photo ? PAID_MESSAGE : FREE_MESSAGE;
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
      if (res.status === 429) { setState("limit"); return; }
      if (!res.ok) throw new Error(data.error || "fail");
      setLink(new URL(data.url, location.origin).href);
      setExpires(String(data.expires_at || ""));
      setState("saved"); setCopied(false); setConfirmDelete(false);
    } catch {
      setState("error"); setError(ui.errorNetwork);
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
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

  const offer: PaywallOffer = { id: "photo-gift", tierId: "photo-gift", button: ui.photoGiftButton, terms: ui.resultTerms, href: "/api/pay/checkout?plan=photo-gift" };
  const giftState = state === "saving" ? "saving" : state === "saved" ? "saved" : state === "deleted" ? "deleted" : "empty";

  const group = (label: string, id: string, children: React.ReactNode) => (
    <div className="ctl-group" role="group" aria-label={label} data-tool-input={id}>
      <span className="ctl-label">{label}</span>
      <div className="ctl-row">{children}</div>
    </div>
  );
  const pick = (on: boolean) => `swatch${on ? " is-on" : ""}`;

  return (
    <div className="tool" data-tool="cake-designer" data-capability="cake-designer" data-operation="tool-spec" data-state={state === "saving" ? "working" : state === "saved" ? "success" : state === "error" || state === "limit" ? "error" : "idle"}>
      <div className="tool-stage">
        <div id="cake-canvas" className="cake-canvas" data-shipsite-tool-scroll onClick={onCanvasClick} role="group"
          aria-label={fmt(ui, "cakeDrawingNamed", { shape: ui[design.shape] || design.shape, tiers: design.tiers, name: name || "…" })}
          data-selected-topping={topping}>
          <div className="cake-svg" ref={svgHost} />
        </div>
        <p className="hint">{fmt(ui, "tapCake", { topping: ui[topping] })}</p>
        <div className="stage-actions">
          <button type="button" id="blow-out" className="btn btn--soft" aria-pressed={!lit} onClick={() => setLit((v) => !v)}>
            {lit ? ui.blowOut : ui.relight}
          </button>
          <button type="button" id="undo" className="btn btn--soft" onClick={() => setToppers((t) => t.slice(0, -1))} disabled={toppers.length === 0}>
            {ui.undo}
          </button>
        </div>
      </div>

      <div className="tool-controls">
        <label className="field">
          <span>{ui.theirName}</span>
          <input id="cake-name" className="input" data-tool-input="cake-name" type="text" maxLength={24} value={design.name} placeholder={ui.theirName}
            onChange={(e) => update({ name: e.target.value })} aria-invalid={error === ui.errorName || undefined} />
        </label>
        <label className="field">
          <span>{photo ? ui.message500 : ui.message120} <small className="count">{design.message.length}/{maxMessage}</small></span>
          <textarea id="cake-message" className="textarea" data-tool-input="cake-message" rows={2} maxLength={maxMessage} value={design.message}
            onChange={(e) => update({ message: e.target.value })} />
        </label>
        {error && state !== "error" ? <p className="ctl-error" role="alert">{error}</p> : null}

        {group(ui.shape, "shape", SHAPES.map((s) => (
          <button key={s.id} type="button" data-shape={s.id} aria-pressed={design.shape === s.id}
            className={pick(design.shape === s.id)} onClick={() => update({ shape: s.id })}>{ui[s.key]}</button>
        )))}
        {group(ui.tiers, "tiers", [1, 2, 3].map((n) => (
          <button key={n} type="button" data-tiers={n} aria-pressed={design.tiers === n}
            className={pick(design.tiers === n)} onClick={() => update({ tiers: n as 1 | 2 | 3 })}>{n}</button>
        )))}
        {group(ui.frosting, "frosting", FROSTINGS.map((f) => (
          <button key={f.id} type="button" data-frosting={f.id} data-hex={f.hex} aria-pressed={design.frosting === f.id}
            className={`dot${design.frosting === f.id ? " is-on" : ""}`} style={{ background: f.hex }} title={ui[f.id]} aria-label={ui[f.id]}
            onClick={() => update({ frosting: f.id })} />
        )))}

        <details className="more">
          <summary>{ui.moreOptions}</summary>
          {group(ui.drip, "drip", DRIPS.map((d) => (
            <button key={d.id} type="button" data-drip={d.id} data-hex={d.hex} aria-pressed={design.drip === d.id}
              className={pick(design.drip === d.id)} onClick={() => update({ drip: d.id })}>{d.id === "none" ? ui.none : ui[d.id]}</button>
          )))}
          {group(ui.piping, "piping", PIPINGS.map((p) => (
            <button key={p.id} type="button" data-piping={p.id} aria-pressed={design.piping === p.id}
              className={pick(design.piping === p.id)} onClick={() => update({ piping: p.id })}>{p.id === "none" ? ui.none : ui[p.id]}</button>
          )))}
          {group(ui.toppings, "toppings", TOPPINGS.map((t) => (
            <button key={t.id} type="button" data-topping={t.id} aria-pressed={topping === t.id}
              className={pick(topping === t.id)} onClick={() => setTopping(t.id)}>{ui[t.key]}</button>
          )))}
          <label className="field field--range">
            <span>{ui.candles} <output>{fmt(ui, "candlesCount", { count: design.candles })}</output></span>
            <input id="cake-candles" data-tool-input="candles" type="range" min={0} max={MAX_CANDLES} step={1} value={design.candles} aria-valuetext={fmt(ui, "candlesCount", { count: design.candles })}
              onChange={(e) => update({ candles: Number(e.target.value) })} />
          </label>
        </details>

        <button type="button" id="send-cake" className="btn btn--primary primary btn--send" onClick={send}
          aria-disabled={!ready || undefined} aria-busy={state === "saving" || undefined}>
          {state === "saving" ? ui.sending : ready ? ui.send : ui.sendNotReady}
        </button>
        {state === "error" ? <p className="ctl-error" role="alert">{error}</p> : null}
        {state === "limit" ? (
          <>
            <p className="ctl-error" role="alert">{ui.errorFreeLimit}</p>
            <LimitCard offer={offer} title={ui.limitTitle} limit={{ free: FREE_CAKES, paid: null, unit: ui.limitUnit }}
              freeLabel={ui.free} paidLabel={ui.photoGift} unlimitedLabel={ui.unlimited} workaround={ui.limitWorkaround} />
          </>
        ) : null}

        <div className="gift-link" data-gift-link data-state={giftState} ref={resultRef}>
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
        </div>

        {state === "saved" && !dismissed ? (
          <div data-upgrade className="upgrade" data-shipsite-paywall="result">
            <OfferCard moment="result" offer={offer} title={ui.resultTitle}
              bullets={[ui.resultBulletPhoto, ui.resultBulletMusic, ui.resultBulletMessage]} />
            <label className="upload">
              <span>{photo ? ui.changePhoto : ui.addPhoto}</span>
              <span className="upload-pick" aria-hidden="true">{ui.chooseFile}</span>
              <input id="gift-photo" type="file" accept="image/jpeg,image/png" onChange={onPhoto} />
            </label>
            {photo ? <p className="hint" role="status">{ui.photoOnCake}</p> : null}
            <div className="ctl-row">
              <label className="ctl-label">{ui.music}
                <select id="gift-music" data-tool-input="music" className="input" value={design.music || "happy-birthday"} onChange={(e) => setDesign({ ...design, music: e.target.value as CakeDesign["music"] })}>
                  <option value="happy-birthday">Happy Birthday</option><option value="silent-night">Silent Night</option><option value="deck-the-halls">Deck the Halls</option>
                </select></label>
              <label className="ctl-label">{ui.card}
                <select id="gift-card" data-tool-input="card" className="input" value={design.card || "confetti"} onChange={(e) => setDesign({ ...design, card: e.target.value as CakeDesign["card"] })}>
                  <option value="silent-night">Silent Night</option><option value="deck-the-halls">Deck the Halls</option><option value="stars">Stars</option>
                </select></label>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

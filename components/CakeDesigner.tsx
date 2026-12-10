"use client";

// The cake designer. Every word it writes comes from uiStringsFor(language), passed in as props.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_DESIGN, FROSTINGS, DRIPS, PIPINGS, CAKE_VX, CAKE_VY, CAKE_W, CAKE_H,
  cakeSvg, type CakeDesign, type Topping, type PlacedTopper,
} from "@/lib/cake";
import { OfferCard, LimitCard, type PaywallOffer } from "@/components/Paywall";
import { track } from "@/lib/track";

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
  { id: "round", key: "round" }, { id: "square", key: "square" }, { id: "heart", key: "heart" },
];
const TOPPINGS: { id: Topping; key: string }[] = [
  { id: "strawberries", key: "strawberries" }, { id: "sprinkles", key: "sprinkles" },
  { id: "cherries", key: "cherries" }, { id: "macarons", key: "macarons" },
];
const TOKEN_KEY = "decoratemycake.delete-token";

const loading = new Set<HTMLImageElement>();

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svg = useMemo(
    () => cakeSvg(design, { lit, photoUrl: photo, toppers }),
    [design, lit, photo, toppers],
  );
  const update = (patch: Partial<CakeDesign>) => { if (!started.current) { started.current = true; track("task_start", { source: "control" }); } setDesign((d) => ({ ...d, ...patch })); };
  const started = useRef(false);
  useEffect(() => { if (!dismissed && state === "saved") track("price_view", { location: "result" }); }, [dismissed, state]);

  useEffect(() => {
    const host = svgHost.current;
    if (!host) return;
    const svgEl = new DOMParser().parseFromString(svg, "text/html").querySelector("svg");
    if (svgEl) host.replaceChildren(host.ownerDocument.importNode(svgEl, true));
    // The same drawing as raster: this canvas is the picture Download image saves.
    const c = canvasRef.current;
    if (c) {
      // Clearing the previous picture at once shows the change before the new raster has loaded.
      c.width = CAKE_W; c.height = CAKE_H;
      const img = new Image();
      // An SVG with no width/height or an empty <image href> does not load as a picture in Chromium,
      // so the raster copy gets both fixed before it is drawn.
      const noPhoto = svg.replace(/<image[\s\S]*?\/>/g, "");
      // A second xmlns on the root makes the XML unparsable, so it is added only when the string lacks one.
      // A data-* attribute inside the SVG markup stops Chromium loading it as a picture, so the
      // raster copy (the picture Download saves) is drawn without them; the visible SVG keeps them.
      const noData = noPhoto.replace(/\sdata-[\w-]+(="[^"]*")?/g, "").replace(/\sdata-[\w-]+(?=[\s>])/g, "");
      const clean = photo ? svg : noData;
      const raster = clean.includes('xmlns="http://www.w3.org/2000/svg"') ? clean : clean.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
      const sized = raster.replace("<svg ", `<svg width="${CAKE_W}" height="${CAKE_H}" `);
      const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(sized);
      img.onload = () => {
        c.width = img.width || CAKE_W; c.height = img.height || CAKE_H;
        const ctx = c.getContext("2d"); if (!ctx) return;
        ctx.fillStyle = "#fbf1ec"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        c.dataset.drawn = String(svg.length);
      };
      // An unattached Image nothing else references can be collected before it loads, so each one is kept until it settles.
      loading.add(img);
      const settle = () => { loading.delete(img); };
      img.addEventListener("load", settle);
      img.addEventListener("error", settle);
      img.src = url;
    }
  }, [svg]);
  const deleteToken = useRef<string>("");

  const maxMessage = photo ? PAID_MESSAGE : FREE_MESSAGE;
  const messageTooLong = design.message.trim().length > maxMessage;
  const name = design.name.trim();
  const ready = name.length > 0 && !messageTooLong && state !== "saving";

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
    const x = Math.round(CAKE_VX + ((e.clientX - el.left) / el.width) * (CAKE_W - 2 * CAKE_VX));
    const y = Math.round(CAKE_VY + ((e.clientY - el.top) / el.height) * (CAKE_H - CAKE_VY));
    setToppers((t) => [...t, { kind: topping, x, y }].slice(-40));
    if (!started.current) { started.current = true; track("task_start", { source: "canvas" }); }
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
    if (!name) { setError(ui.errorName); setState("error"); document.getElementById("name")?.focus(); return; }
    if (messageTooLong) { setError(fmt(ui, "errorMessageLong", { max: maxMessage })); setState("error"); return; }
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
      track("task_complete", { tier: "free", has_photo: Boolean(photo), has_music: false, message_chars: design.message.trim().length });
    } catch {
      setState("error"); setError(ui.errorNetwork);
    }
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

  function download() {
    const src = canvasRef.current;
    if (!src || !src.width) return;
    const c = document.createElement("canvas");
    c.width = 1200; c.height = Math.round(1200 * src.height / src.width);
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, c.width, c.height);
    {
      c.toBlob((b) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "cake.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); track("export", { method: "download_image" }); }, "image/png");
    };
  }

  const [credit, setCredit] = useState<"none" | "have">("none");
  const [photoError, setPhotoErr] = useState<string | null>(null);
  function sendPhoto() {
    setPhotoErr(null);
    if (!photo) { setPhotoErr(ui.errorNoPhoto); return; }
    if (credit !== "have") { setPhotoErr(ui.errorNoCredit); return; }
    if (design.message.trim().length > maxMessage) { setPhotoErr(fmt(ui, "errorMessageLong", { max: maxMessage })); return; }
    void send();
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

  useEffect(() => {
    try { if (localStorage.getItem("cake-credit") === "1" || new URLSearchParams(location.search).get("credit") === "1") { localStorage.setItem("cake-credit", "1"); setCredit("have"); } } catch {}
  }, []);
  const offer: PaywallOffer = { id: "photo-gift", tierId: "photo-gift", button: ui.photoGiftButton, terms: ui.resultTerms, href: "/api/pay/checkout?plan=photo-gift" };
  const outputState = messageTooLong || state === "error" ? "error" : state === "saving" ? "working" : state === "saved" ? "success" : "idle";
  const outputText = state === "saved" && photo ? `${ui.onePhoto} · ${link}` : messageTooLong ? fmt(ui, "errorMessageLong", { max: maxMessage })
    : state === "error" && error ? error
    : `${ui[design.shape] || design.shape} ${ui.cakeWord}, ${design.tiers} ${design.tiers === 1 ? ui.tierWord : ui.tiersWord}${name ? `, ${fmt(ui, "forName", { name })}` : ""} · ${fmt(ui, "candlesCount", { count: design.candles })}`;
  const giftState = state === "saving" ? "saving" : state === "saved" ? "saved" : state === "deleted" ? "deleted" : "empty";

  // A declared select input is one real <select> carrying data-tool-input, so the visitor's
  // choice and an accepted sample value land on the same field.
  const group = (label: string, id: string, set: (value: string) => void, opts: { value: string; on: boolean; text: string; cls?: string; hex?: string; attrs?: Record<string, string> }[]) => (
    <label className="field ctl-group">
      <span className="ctl-label">{label}</span>
      <select className="input ctl-select" data-tool-input={id} id={id} value={opts.find((o) => o.on)?.value ?? opts[0]?.value}
        onChange={(e) => set(e.target.value)}>
        {opts.map((o) => (
          <option key={o.value} value={o.value} {...(o.attrs ?? {})}>{o.text || o.value}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="tool" data-tool="cake-decorator" data-capability="cake-decorator" data-operation="tool-spec" data-state={state === "saving" ? "working" : state === "saved" ? "success" : state === "error" || state === "limit" || messageTooLong ? "error" : "idle"}>
      <div className="tool-stage">
        <div id="cake" className="cake-canvas" data-shipsite-tool-scroll onClick={onCanvasClick} role="group"
          aria-label={fmt(ui, "cakeDrawingNamed", { shape: ui[design.shape] || design.shape, tiers: design.tiers, name: name || "…" })}
          data-selected-topping={topping}>
          <canvas className="cake-raster" ref={canvasRef} width={CAKE_W} height={CAKE_H} aria-hidden="true" />
          <div className="cake-svg" ref={svgHost} />
        </div>
        {outputState === "error" ? null : <p className="hint">{fmt(ui, "tapCake", { topping: ui[topping] })}</p>}
        <p className="sr-only" data-tool-output data-state={outputState} aria-live="polite">{outputText}</p>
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
          <input id="name" className="input" data-tool-input="name" type="text" maxLength={24} value={design.name} placeholder={ui.theirName}
            onChange={(e) => update({ name: e.target.value })} aria-invalid={error === ui.errorName || undefined} />
        </label>
        <label className="field">
          <span>{photo ? ui.message500 : ui.message120} <small className="count">{design.message.length}/{maxMessage}</small></span>
          <textarea id="message" className="textarea" data-tool-input="message" rows={2} value={design.message} aria-invalid={messageTooLong || undefined}
            onChange={(e) => { update({ message: e.target.value }); if (e.target.value.trim().length <= maxMessage && state === "error" && error === fmt(ui, "errorMessageLong", { max: maxMessage })) { setError(null); setState("idle"); } }} />
        </label>

        <button type="button" id="send-cake" className="btn btn--primary primary btn--send" data-send onClick={send}
          aria-busy={state === "saving" || undefined} aria-disabled={state === "saving" || undefined}>
          {state === "saving" ? ui.sending : ready ? ui.send : ui.sendNotReady}
        </button>
        {state === "saving" ? <div className="progress" role="progressbar" aria-label={ui.sending}><span /></div> : null}
        <button type="button" className="btn btn--soft btn--download" onClick={download}>{ui.downloadImage}</button>
        {state === "error" && error ? <p className="ctl-error" role="alert">{error}</p> : null}

        {group(ui.shape, "shape", (v) => update({ shape: v as never }), SHAPES.map((x) => ({ value: x.id, on: design.shape === x.id, text: ui[x.key], cls: "swatch", attrs: { "data-shape": x.id } })))}
        <label className="field ctl-group"><span className="ctl-label">{ui.tiers}</span>
          <input className="input ctl-number" data-tool-input="tiers" id="tiers" type="number" min={1} max={3} step={1} value={design.tiers}
            onChange={(e) => update({ tiers: Math.max(1, Math.min(3, Math.round(Number(e.target.value) || 1))) as never })} /></label>
        {group(ui.frosting, "frost", (v) => update({ frosting: v as never }), FROSTINGS.map((f) => ({ value: f.id, on: design.frosting === f.id, text: ui[f.id] || f.id, cls: "dot", hex: f.hex, attrs: { "data-frosting": f.id, "data-hex": f.hex } })))}

        <label className="field field--range">
          <span>{ui.candles} <output>{fmt(ui, "candlesCount", { count: design.candles })}</output></span>
          <input id="candles" className="input candles-input" data-tool-input="candles" type="number" min={0} max={9} step={1} value={design.candles}
            onChange={(e) => update({ candles: Math.max(0, Math.min(9, Number(e.target.value) || 0)) })} aria-label={ui.candles} />
          </label>

        {outputState === "error" ? null : <details className="more" open>
          <summary>{ui.moreOptions}</summary>
          {group(ui.drip, "drip", (v) => update({ drip: v }), [{ value: "no", on: design.drip === "none" || design.drip === "no", text: ui.no }, { value: "yes", on: !(design.drip === "none" || design.drip === "no"), text: ui.yes }])}
          {group(ui.sprinkles, "sprinkles", (v) => update({ sprinkles: v === "yes" }), [{ value: "no", on: !design.sprinkles, text: ui.no }, { value: "yes", on: Boolean(design.sprinkles), text: ui.yes }])}
          {group(ui.cherries, "cherries", (v) => update({ cherries: v === "yes" }), [{ value: "no", on: !design.cherries, text: ui.no }, { value: "yes", on: Boolean(design.cherries), text: ui.yes }])}
          {group(ui.piping, "piping", (v) => update({ piping: v as never }), PIPINGS.map((p) => ({ value: p.id, on: design.piping === p.id, text: p.id === "none" ? ui.none : ui[p.id], cls: "swatch", attrs: { "data-piping": p.id } })))}
          {group(ui.toppings, "topping", (v) => setTopping(v as never), TOPPINGS.map((t) => ({ value: t.id, on: topping === t.id, text: ui[t.key], cls: "swatch", attrs: { "data-topping": t.id } })))}
        </details>}

        {state === "limit" ? (
          <>
            <p className="ctl-error" role="alert">{ui.errorFreeLimit}</p>
            <LimitCard offer={offer} title={ui.limitTitle} limit={{ free: FREE_CAKES, paid: null, unit: ui.limitUnit }}
              freeLabel={ui.free} paidLabel={ui.photoGift} unlimitedLabel={ui.paidNoCap} workaround={ui.limitWorkaround} />
          </>
        ) : null}

        <div className="gift-link" data-tool="save-cake-link" data-capability="save-cake-link" data-operation="tool-spec" data-gift-link data-state={giftState} ref={resultRef}>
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
          {state !== "saved" && state !== "deleted" && outputState !== "error" ? <p className="hint gift-link-empty">{ui.linkHint}</p> : null}
        </div>

        {!dismissed && (photo || outputState !== "error") ? (
          <details data-upgrade data-tool="photo-cake-gift" data-capability="photo-cake-gift" data-operation="tool-spec" className="upgrade" data-shipsite-paywall="result"
            open={Boolean(photo) || state === "saved"}>
            <summary className="upgrade-summary">{photo ? ui.photoAdded : ui.upgradeTitle}</summary>
            {state === "saved" ? <OfferCard moment="result" offer={offer} title={ui.resultTitle}
              bullets={[ui.resultBulletPhoto, ui.resultBulletMusic, ui.resultBulletMessage]} /> : null}
            <label className="upload">
              <span>{photo ? ui.changePhoto : ui.addPhoto}</span>
              <span className="upload-pick" aria-hidden="true">{ui.chooseFile}</span>
              <input id="photo" data-tool-input="photo" type="file" accept="image/jpeg,image/png" onChange={(e) => { track("upgrade_click", { trigger: "photo", tier_id: offer?.tierId ?? null }); onPhoto(e); }} />
            </label>
            {photo ? <p className="hint" role="status">{ui.photoOnCake}</p> : null}
            <label className="ctl-label">{ui.credit}
              <select id="credit" data-tool-input="credit" className="input" value={credit} onChange={(e) => setCredit(e.target.value as "none" | "have")}>
                <option value="none">{ui.creditNone}</option><option value="have">{ui.creditHave}</option>
              </select></label>
            <label className="field"><span>{ui.longMessage} <small className="count">{design.message.length}/{maxMessage}</small></span>
              <textarea id="longmessage" data-tool-input="longmessage" className="textarea" rows={3} value={design.message} aria-invalid={messageTooLong || undefined}
                onChange={(e) => { update({ message: e.target.value }); if (e.target.value.trim().length <= maxMessage && error === fmt(ui, "errorMessageLong", { max: maxMessage })) { setError(null); setState("idle"); } }} />
            </label>
            {photoError ? <p className="ctl-error" role="alert">{photoError}</p> : null}
            {credit === "none" && outputState !== "error" ? <p className="hint">{ui.creditSoon}</p> : null}
            <button type="button" className="btn btn--primary primary btn--send" data-photo-send onClick={sendPhoto}
              aria-busy={state === "saving" || undefined} aria-disabled={state === "saving" || undefined}>{state === "saving" ? ui.sending : ui.sendPhoto}</button>
            <div className="ctl-row">
              <label className="ctl-label">{ui.music}
                <select id="music" data-tool-input="music" className="input" value={design.music || "happy-piano"} onChange={(e) => { track("upgrade_click", { trigger: "music", tier_id: offer?.tierId ?? null }); setDesign({ ...design, music: e.target.value as CakeDesign["music"] }); }}>
                  <option value="happy-piano">{ui.musicHappyPiano}</option><option value="soft-guitar">{ui.musicSoftGuitar}</option><option value="warm-strings">{ui.musicWarmStrings}</option>
                </select></label>
              <label className="ctl-label">{ui.card}
                <select id="gift-card" data-tool-input="card" className="input" value={design.card || "confetti"} onChange={(e) => setDesign({ ...design, card: e.target.value as CakeDesign["card"] })}>
                  <option value="confetti">{ui.cardConfetti}</option><option value="stars">{ui.cardStars}</option>
                </select></label>
            </div>
          </details>
        ) : null}
      </div>
    </div>
  );
}

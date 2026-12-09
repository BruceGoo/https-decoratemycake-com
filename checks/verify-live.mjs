// Decorate a Cake Online: real-use test of the tool, the gift link and the contact form.
import { chromium, webkit } from "playwright";
import { writeFileSync } from "node:fs";

const base = (process.env.SHIPSITE_URL || "").replace(/\/$/, "");
const browserName = process.env.SHIPSITE_BROWSER || "chromium";
if (!base) { console.error("SHIPSITE_URL is not set"); process.exit(1); }

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
const realInput = [];
const only = process.env.SHIPSITE_ONLY || "";
const control = (name, ok, detail = "") => controls.push({ name, ok: !!ok, detail: String(detail).slice(0, 160) });
const watch = (page) => {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() !== "error") return;
    if (t.startsWith("[Report Only]") || t.includes("report-only mode")) return;
    consoleErrors.push(`${browserName}: ${t.slice(0, 160)}`);
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.startsWith(base)) failedRequests.push(`${browserName}: failed ${new URL(u).pathname} ${r.failure()?.errorText || ""}`);
  });
  page.on("response", (r) => {
    const u = r.url();
    if (u.startsWith(base) && r.status() >= 400) failedRequests.push(`${browserName}: ${r.status()} ${new URL(u).pathname}`);
  });
};
const measureOverflow = async (page, where) => {
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  if (w.sw > w.cw) overflow.push(`${browserName} ${where}: scrollWidth ${w.sw} > ${w.cw}`);
};
const typeInto = async (page, selector, text) => {
  await page.fill(selector, "");
  await page.type(selector, text, { delay: 10 });
};

async function runCake(browser, { phone }) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } });
  if (phone && browserName === "chromium") await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await measureOverflow(page, `home${phone ? " phone" : ""}`);

  // Not ready: no name, the start button answers by pointing at the name field.
  const send = page.locator("#send-cake");
  control(`start not ready${phone ? " phone" : ""}`, (await send.getAttribute("aria-disabled")) === "true", "aria-disabled before a name");
  await send.click();
  const missing = await page.locator('[role="alert"]').first().textContent().catch(() => "");
  control(`start answers without name${phone ? " phone" : ""}`, /name/i.test(missing || ""), missing);

  // Shape: press heart, read the pressed state and the drawing.
  await page.locator('[data-shape="heart"]').click();
  control("shape heart", (await page.locator('[data-shape="heart"]').getAttribute("aria-pressed")) === "true" && (await page.locator("#cake-canvas svg").getAttribute("data-shape")) === "heart", "pressed + canvas data-shape");
  // Tiers
  await page.locator("[data-tiers]").nth(1).click();
  const tiers = await page.locator("#cake-canvas svg [data-tier]").count();
  control("tiers 2", tiers === 2, `${tiers} tiers drawn`);
  // Frosting, drip, piping
  await page.locator("[data-frosting]").nth(2).click();
  const on = await page.locator("[data-frosting][aria-pressed='true']").count();
  control("frosting changes colour", on === 1, `${on} frosting pressed`);
  await page.locator("details.more summary").click();
  await page.locator("[data-drip]").nth(1).click();
  const drip = await page.locator("#cake-canvas svg [data-drip]").count();
  control("drip on", drip > 0, `${drip} drip paths`);
  await page.locator("[data-piping]").nth(2).click();
  control("piping", (await page.locator("[data-piping]").nth(2).getAttribute("aria-pressed")) === "true", "pressed");
  // Candles slider
  const candles = page.locator("#cake-candles");
  await candles.focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  const lit = await page.locator("#cake-canvas svg [data-candle]").count();
  const out = await page.locator("#cake-candles-output").textContent().catch(() => "");
  control("candles 5", lit === 5 && /\b5\b/.test(out || ""), `${lit} candles, output "${out}"`);
  // Name and message
  await typeInto(page, "#cake-name", "Maya");
  await typeInto(page, "#cake-message", "Happy birthday, you old thing.");
  const canvasText = await page.locator("#cake-canvas").textContent();
  control("name piped", canvasText.includes("Maya"), "Maya on the canvas");
  // Blow the candles, then light them again
  const blow = page.locator("#blow-out");
  await blow.click();
  control("blow out", (await blow.getAttribute("aria-pressed")) === "true" && (await page.locator("#cake-canvas svg .cake-flame[data-lit='true']").count()) === 0, "aria-pressed true, none lit");
  await blow.click();
  control("light again", (await blow.getAttribute("aria-pressed")) === "false" && (await page.locator("#cake-canvas svg .cake-flame[data-lit='true']").count()) === 5, "aria-pressed false, 5 lit");
  // Toppers: tap the cake, then remove by tapping one
  await page.locator("[data-topping]").nth(1).click();
  const box = await page.locator("#cake-canvas svg").boundingBox();
  await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.5);
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
  let n = await page.locator("#cake-canvas [data-topper]").count();
  control("toppers added", n === 2, `${n} toppers`);
  if (n) {
    await page.locator("#cake-canvas [data-topper]").first().click({ force: true });
    const n2 = await page.locator("#cake-canvas [data-topper]").count();
    control("topper removed", n2 === n - 1, `${n2} left`);
  }
  await control(() => {}, true, "");
  control("start ready", (await send.getAttribute("aria-disabled")) !== "true", "aria-disabled cleared");

  // Send: create the gift link
  const t0 = Date.now();
  await send.click();
  let saved = false;
  try { await page.waitForSelector('[data-gift-link][data-state="saved"]', { timeout: 20000 }); saved = true; } catch {}
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const link = saved ? await page.locator(".gift-link input").inputValue() : "";
  control("gift link saved", saved && link.includes("/g/"), `${link.slice(0, 80)} in ${seconds}s`);
  realInput.push({ tool: "cake-designer", fixtures: [], ok: saved, finished: saved, seconds, detail: link ? `gift link ${link.slice(-14)}` : "no link" });

  if (saved) {
    // Copy
    await page.locator(".gift-link .btn").click();
    const copied = await page.locator(".gift-link .btn").textContent();
    control("copy link", /copied/i.test(copied || ""), copied);
    // Open the link in a fresh page: it restores the cake and its message
    const p2 = await ctx.newPage();
    watch(p2);
    const resp = await p2.goto(link, { waitUntil: "networkidle" });
    control("gift page opens", !!resp && resp.status() === 200, `HTTP ${resp?.status()}`);
    await measureOverflow(p2, `gift page${phone ? " phone" : ""}`);
    const giftText = await p2.evaluate(() => document.body.innerText);
    control("gift restores design", giftText.includes("Maya") && giftText.includes("Happy birthday, you old thing."), "name and message shown");
    const play = p2.locator("#play-music");
    let played = false;
    if (await play.count()) {
      await play.click();
      await p2.waitForTimeout(400);
      played = (await play.getAttribute("aria-pressed")) === "true" && /pause/i.test((await play.textContent()) || "");
      await play.click();
      played = played && (await play.getAttribute("aria-pressed")) === "false";
    }
    control("gift music play/pause", played, played ? "toggles both ways" : "play control missing");
    if (await p2.locator("#blow-out").count()) {
      await p2.locator("#blow-out").click();
      control("gift blow out", (await p2.locator("#blow-out").getAttribute("aria-pressed")) === "true", "pressed");
    }
    await p2.close();
    // Delete: asks to confirm, then the link is gone
    await page.locator(".gift-link .link-btn").click();
    const confirmText = (await page.locator(".gift-link .link-btn").textContent()) || "";
    await page.locator(".gift-link .link-btn").click();
    await page.waitForTimeout(800);
    const gone = await page.request.get(link);
    control("delete gift", /sure|again|confirm/i.test(confirmText) && gone.status() >= 400, `confirm "${confirmText}", then HTTP ${gone.status()}`);
  }

  // First screen at 1440x900: inputs, start and result inside the viewport
  if (!phone) {
    const rects = await page.evaluate(() => ["#cake-name", "#cake-message", "#send-cake", "[data-gift-link]"].map((s) => { const e = document.querySelector(s); const r = e?.getBoundingClientRect(); return r ? { s, top: r.top, bottom: r.bottom } : { s, missing: true }; }));
    const bad = rects.filter((r) => r.missing || r.bottom > 900);
    control("loop inside first screen", bad.length === 0, bad.length ? bad.map((b) => b.s).join(",") + " below the fold or missing" : "inputs, start and result within 900px");
  }
  await ctx.close();
}

async function runPhoto(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await typeInto(page, "#cake-name", "Maya");
  const fixtures = JSON.parse(process.env.SHIPSITE_FIXTURES || "{}");
  const f = (fixtures.fixtures || {})["photo-gift"] || Object.values(fixtures.fixtures || {}).find((x) => /jpe?g$/i.test(x.file || ""));
  const dir = fixtures.dir || "";
  const file = f ? `${dir}/${f.file}` : "";
  const upload = page.locator('input[type="file"]');
  if (!file || !(await upload.count())) { control("photo gift upload", false, "fixture or file input missing"); await ctx.close(); return; }
  const bytes = f.bytes;
  const t0 = Date.now();
  await upload.setInputFiles(file.startsWith("/") ? file : `${process.cwd()}/${file}`);
  let placed = false;
  try { await page.waitForSelector("#cake-canvas [data-topper=data-photo]", { timeout: 60000 }); placed = true; } catch {}
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const photo = await page.locator("#cake-canvas [data-topper=data-photo] image").first().getAttribute("href").catch(() => "");
  control("photo placed on cake", placed && /^data:image\/|blob:|https?:/.test(photo || ""), `${(photo || "").slice(0, 40)} in ${seconds}s`);
  realInput.push({ tool: "photo-gift", fixtures: ["water-lilies"], ok: placed, finished: placed, seconds, detail: placed ? `photo from ${f.file} (${bytes} bytes) drawn on the cake` : "photo never placed" });
  if (placed) {
    await page.locator("#cake-canvas [data-topper=data-photo]").first().click({ force: true });
    control("photo removed", (await page.locator("#cake-canvas [data-topper=data-photo]").count()) === 0, "tap removes it");
  }
  await ctx.close();
}

async function runContact(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(`${base}/contact/`, { waitUntil: "networkidle" });
  await measureOverflow(page, "contact");
  await typeInto(page, "#c-name", "Sam");
  await typeInto(page, "#c-email", "sam@example.com");
  await page.selectOption("#c-topic", "payment");
  await typeInto(page, "#c-msg", "Order 123, refund please.");
  await page.locator("[data-shipsite-contact] button[type=submit]").click();
  let status = "";
  try { await page.waitForFunction(() => /sent/i.test(document.querySelector("[data-shipsite-contact] [role=status]")?.textContent || ""), { timeout: 15000 }); } catch {}
  status = (await page.locator("[data-shipsite-contact] [role=status]").textContent()) || "";
  control("contact form sent", /sent/i.test(status), status);
  realInput.push({ tool: "contact-message", fixtures: [], ok: /sent/i.test(status), finished: true, seconds: 0, detail: status });
  await ctx.close();
}

async function runPages(browser, { phone }) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page);
  for (const path of ["/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/refund-policy/"]) {
    const resp = await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    const ok = !!resp && resp.status() === 200;
    control(`page ${path}${phone ? " phone" : ""}`, ok, `HTTP ${resp?.status()}`);
    if (!ok) continue;
    await measureOverflow(page, path + (phone ? " phone" : ""));
    if (phone && path !== "/") {
      // phone menu opens and closes
      const toggle = page.locator('header button[aria-expanded]');
      if (await toggle.count()) {
        await toggle.first().click();
        const open = (await toggle.first().getAttribute("aria-expanded")) === "true";
        const navVisible = await page.locator("header nav").first().isVisible();
        await toggle.first().click();
        control(`menu ${path}`, open && navVisible, `expanded ${open}, nav visible ${navVisible}`);
      }
    }
  }
  // bad address answers an HTML 404 with a way home
  const r404 = await page.request.get(`${base}/no-such-page/`);
  const body = await r404.text();
  control("404 page is html", [404, 410].includes(r404.status()) && /<html/i.test(body) && /<a /i.test(body), `HTTP ${r404.status()}`);
  await ctx.close();
}

const browsers = browserName === "webkit" ? [["webkit", webkit]] : [["chromium", chromium]];
let failed = false;
for (const [name, driver] of browsers) {
  const browser = await driver.launch();
  try {
    if (!only || only.includes("cake")) await runCake(browser, { phone: false });
    if (!only || only.includes("contact")) await runContact(browser);
    if (name === "chromium" && (!only || only.includes("photo"))) await runPhoto(browser);
    if (name === "chromium" && (!only || only.includes("phone"))) await runCake(browser, { phone: true });
    if (!only || only.includes("pages")) await runPages(browser, { phone: name === "chromium" });
  } finally {
    await browser.close();
  }
}
// the message fixture is a text file this tool's message field cannot take whole (120 characters free): the cake message is typed in runCake
failed = [...controls, ...realInput].some((c) => c.ok === false) || overflow.length > 0 || consoleErrors.length > 0 || failedRequests.length > 0;
const line = VERIFY_LINE();
console.log(line);
writeFileSync(".cache/verify-live-last.json", JSON.stringify({ controls, overflow, consoleErrors, failedRequests, realInput }, null, 1));
process.exit(failed ? 1 : 0);

function VERIFY_LINE() {
  return "VERIFY_LIVE " + JSON.stringify({ controls, downloads, share: { ok: controls.find((c) => c.name === "gift link saved")?.ok === true && controls.find((c) => c.name === "delete gift")?.ok === true }, overflow, consoleErrors: [...new Set(consoleErrors)].slice(0, 10), failedRequests: [...new Set(failedRequests)].slice(0, 10), realInput });
}

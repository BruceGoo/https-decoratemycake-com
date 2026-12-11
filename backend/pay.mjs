import { h, now } from "./util.mjs";
import { FREE_DAYS, PAID_DAYS, FREE_GIFTS_PER_MONTH, FREE_MESSAGE, PAID_MESSAGE } from "./gifts.mjs";
import { ensureSession, readSession, withCookie, creditsOf, tiersOf } from "./auth.mjs";

// Stripe payments for the site's one-off gift packs. The keys and price ids
// are chosen by the environment the Worker runs in ([env.preview] uses the
// test names, [env.production] the live ones), never by which keys exist.
function stripeConfig(env) {
  // The key is chosen by the environment the Worker runs in (never by which keys exist);
  // the mode and price ids follow the key. The preview never falls back to the live key:
  // without its test key it answers payment_not_connected instead of charging real money.
  const liveKey = "PAYMENT_" + "SECRET_KEY";
  const key = env.SHIPSITE_ENVIRONMENT === "production" ? env[liveKey] : env.PAYMENT_TEST_SECRET_KEY;
  const suffix = env.SHIPSITE_ENVIRONMENT === "production" ? "LIVE" : "TEST";
  const live = /^(sk|rk)_live_/.test(key || "");
  const prices = {};
  for (const tier of tiersOf(env)) prices[tier.id] = env[`PRICE_${tier.id.toUpperCase().replace(/-/g, "_")}_${suffix}`] || "";
  return { key, mode: live ? "live" : "test", prices, webhookSecret: live ? env.PAYMENT_WEBHOOK_SECRET : env.PAYMENT_TEST_WEBHOOK_SECRET };
}

// The webhook Stripe signs with. Its signing secret is a Worker secret (PAYMENT_WEBHOOK_SECRET);
// when the live Worker has none, it is read from the endpoint itself (Stripe returns it on a
// retrieve), so a payment always grants the plan.
const WEBHOOK_EVENTS = ["checkout.session.completed", "checkout.session.expired", "charge.refunded"];
let endpoint = { id: "", secret: "", at: 0 };

/** The live endpoint at this site's own address, made when the first live checkout is created (owner-accounts.md). */
async function ensureWebhook(key, origin) {
  const address = `${origin}/api/pay/webhook`;
  const list = await stripe(key, `/webhook_endpoints?url=${encodeURIComponent(address)}`, {}, "GET");
  let found = (Array.isArray(list.data?.data) ? list.data.data : []).find((e) => e.url === address && e.status === "enabled");
  if (!found) {
    const form = { url: address, description: "Shipsite: gifts" };
    WEBHOOK_EVENTS.forEach((type, i) => { form[`enabled_events[${i}]`] = type; });
    const made = await stripe(key, "/webhook_endpoints", form);
    if (made.data?.id) found = made.data;
  }
  if (found?.secret) endpoint = { id: found.id, secret: found.secret, at: Date.now() };
}

async function webhookSecret(cfg, origin) {
  if (cfg.webhookSecret) return cfg.webhookSecret;
  if (!cfg.key || cfg.mode !== "live") return "";
  if (endpoint.secret && Date.now() - endpoint.at < 10 * 60_000) return endpoint.secret;
  try { await ensureWebhook(cfg.key, origin); } catch { /* Stripe unreachable: the next webhook tries again */ }
  return endpoint.secret;
}

async function stripe(key, path, form, method = "POST") {
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : new URLSearchParams(form),
  });
  return { status: res.status, data: await res.json() };
}

export function createPay({ request, url, env, store, events }) {
  const cfg = stripeConfig(env);
  const connected = Boolean(cfg.key);

  async function handle(method) {
    const path = url.pathname;
    if (path === "/api/pay/status") {
      return h.json({ keysBound: connected, mode: cfg.mode, project: env.SHIPSITE_PROJECT_ID || null, products: tiersOf(env).map((t) => ({ id: t.id, price_id: cfg.prices[t.id] || null })) });
    }
    if (path === "/api/pay/plan" && method === "GET") {
      const sid = readSession(request);
      const credits = sid ? await creditsOf(store, sid) : 0;
      const paid = credits > 0;
      // The same numbers backend/gifts.mjs enforces on POST /api/gifts, for every caller signed in or not.
      return h.json({
        tier: paid ? "paid" : "free",
        credits_remaining: credits,
        message_limit: paid ? PAID_MESSAGE : FREE_MESSAGE,
        limits: { message_characters: paid ? PAID_MESSAGE : FREE_MESSAGE, photo: paid, song: paid, gift_card: paid, active_days: paid ? PAID_DAYS : FREE_DAYS, free_gifts_per_month: paid ? null : FREE_GIFTS_PER_MONTH },
        // The same numbers per plan, so a page can show what each plan allows.
        plans: {
          free: { message_characters: FREE_MESSAGE, photo: false, song: false, gift_card: false, active_days: FREE_DAYS, free_gifts_per_month: FREE_GIFTS_PER_MONTH },
          paid: { message_characters: PAID_MESSAGE, photo: true, song: true, gift_card: true, active_days: PAID_DAYS, free_gifts_per_month: null },
        },
      });
    }
    if (!connected && (path.startsWith("/api/pay/"))) {
      if (path === "/api/pay/webhook") return h.json({ received: false }, 503);
      return h.error(503, "payment_not_connected");
    }
    if (path === "/api/pay/checkout" && method === "GET") {
      const product = url.searchParams.get("plan") || url.searchParams.get("product");
      const tier = tiersOf(env).find((t) => t.id === product);
      if (!tier) return h.error(400, "unknown_product");
      // A gift is bought without an account: the credit belongs to the browser's
      // session cookie (set on this redirect when the visitor has none yet).
      const { sid, rec, setCookie } = await ensureSession(request, env, store);
      const gift = /^[a-z0-9_-]{2,40}$/i.test(url.searchParams.get("gift") || "") ? url.searchParams.get("gift") : "";
      const back = gift ? `/?gift=${gift}&paid=1` : "/?paid=1";
      const form = {
        mode: "payment",
        "line_items[0][price]": cfg.prices[tier.id],
        "line_items[0][quantity]": "1",
        success_url: `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}${gift ? "&gift=" + gift : ""}`,
        cancel_url: `${url.origin}/pricing/?checkout=cancelled`,
        "metadata[shipsite_project_id]": env.SHIPSITE_PROJECT_ID || "",
        "metadata[shipsite_tier_id]": tier.id,
        "metadata[shipsite_session_id]": sid,
        "metadata[shipsite_credits]": String(tier.credits),
        client_reference_id: sid,
      };
      if (rec.email) form.customer_email = rec.email;
      if (!form["line_items[0][price]"]) return h.error(503, "price_missing");
      // The first live checkout makes sure the live webhook exists at this site's own address.
      if (cfg.mode === "live" && !cfg.webhookSecret) { try { await ensureWebhook(cfg.key, url.origin); } catch {} }
      const out = await stripe(cfg.key, "/checkout/sessions", form);
      if (!out.data.url) return h.error(502, "checkout_failed", { detail: out.data.error?.message });
      await events.write("checkout", { tier_id: tier.id, trigger: rec.trigger || url.searchParams.get("moment") || null });
      await store.put(`orders/${out.data.id}`, { id: out.data.id, session_id: sid, email: rec.email || null, tier: tier.id, credits_total: tier.credits, credits_used: 0, amount_usd: tier.amount_usd, status: "open", created_at: now() });
      return withCookie(h.redirect(out.data.url), setCookie);
    }
    if (path === "/api/pay/return" && method === "GET") {
      const id = url.searchParams.get("session_id") || "";
      if (/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) {
        const out = await stripe(cfg.key, `/checkout/sessions/${id}`, {}, "GET");
        if (out.data.payment_status === "paid") await markPaid(store, out.data);
      }
      return h.redirect(giftBack(url));
    }
    if (path === "/api/pay/webhook" && method === "POST") {
      const body = await request.text();
      const secret = await webhookSecret(cfg, url.origin);
      if (!secret) return h.error(503, "webhook_secret_missing");
      const sig = request.headers.get("Stripe-Signature") || "";
      let event;
      try { event = await verifyStripeSignature(body, sig, secret); } catch { return h.error(400, "invalid_signature"); }
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        await markPaid(store, session);
        console.log(`shipsite_purchase ${JSON.stringify({ tier: session.metadata?.shipsite_tier_id, amount_usd: session.amount_total / 100 })}`);
        await events.write("purchase", { tier_id: session.metadata?.shipsite_tier_id || null, amount_usd: session.amount_total / 100 });
      } else if (event.type === "checkout.session.expired") {
        await events.write("checkout_expired", { tier_id: event.data?.object?.metadata?.shipsite_tier_id || null });
      } else if (event.type === "charge.refunded") {
        const charge = event.data.object;
        console.log(`shipsite_refund ${JSON.stringify({ amount_usd: -(charge.amount_refunded / 100) })}`);
      }
      return h.json({ received: true });
    }
    if (path === "/api/pay/portal" && method === "GET") {
      // The packs are one-off purchases: there is nothing to cancel or change,
      // so a buyer asking about billing reaches the contact page.
      return h.redirect("/contact/?topic=billing");
    }
    return null;
  }
  return { handle };
}

function giftBack(url) {
  const gift = /^[a-z0-9_-]{2,40}$/i.test(url.searchParams.get("gift") || "") ? url.searchParams.get("gift") : "";
  return gift ? `/?gift=${gift}&paid=1` : "/?paid=1";
}

async function markPaid(store, session) {
  const id = session.id;
  let order = await store.get(`orders/${id}`);
  if (!order) {
    order = { id, session_id: session.metadata?.shipsite_session_id || session.client_reference_id || null, email: session.customer_details?.email || session.customer_email || null, tier: session.metadata?.shipsite_tier_id || null, credits_total: 0, credits_used: 0, amount_usd: (session.amount_total || 0) / 100, status: "open", created_at: now() };
  }
  if (order.status === "paid") return order;
  order.status = "paid";
  order.paid_at = now();
  // The email the checkout was paid under keeps a guest purchase findable:
  // signing in with it (auth.mjs) moves the order onto that account's session.
  if (!order.email) order.email = session.customer_details?.email || session.customer_email || null;
  if (!order.credits_total) order.credits_total = (Number(session.metadata?.shipsite_credits) || 0);
  await store.put(`orders/${id}`, order);
  if (order.session_id) await store.put(`orders/by-session/${order.session_id}/${id}`, { id });
  if (order.email) await store.put(`orders/by-email/${emailKey(order.email)}/${id}`, { id });
  return order;
}

// Emails are kept lower-case in keys so the same address always finds its orders.
export function emailKey(email) {
  return String(email || "").trim().toLowerCase();
}

// Brings every order paid under an email onto a session (the session's own
// orders are not counted twice: the key is the order id).
export async function claimOrdersByEmail(store, sid, email) {
  const key = emailKey(email);
  if (!key) return 0;
  const keys = await store.list(`orders/by-email/${key}/`);
  for (const k of keys) await store.put(`orders/by-session/${sid}/${k.key}`, { id: k.key });
  return keys.length;
}

// Stripe signature check: v1 is HMAC-SHA256 of "<t>.<payload>" with the endpoint secret.
async function verifyStripeSignature(payload, header, secret) {
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=")).filter((p) => p.length === 2));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) throw new Error("stale");
  // Each part is "v1=<hex>": compare the hex with the hex.
  const expected = await hmac(secret, `${t}.${payload}`);
  if (expected !== parts.v1) throw new Error("mismatch");
  return JSON.parse(payload);
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const buf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

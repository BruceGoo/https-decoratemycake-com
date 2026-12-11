import { h, sha256, randomHex, now, parseCookie } from "./util.mjs";
import { claimOrdersByEmail } from "./pay.mjs";

const COOKIE = "shipsite_sid";
const SESSION_DAYS = 30;
const HINT_COOKIE = "shipsite_session_hint";
const HINT_MAX_AGE = 2592000;

// Where the Google sign-in returns the visitor: a path on this site only, never another host.
function safeNext(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/?signed_in=1";
}

export function readSession(request) {
  return parseCookie(request.headers.get("Cookie"))[COOKIE] || null;
}

export function sessionCookie(sid) {
  const expires = new Date(Date.now() + SESSION_DAYS * 86400e3).toUTCString();
  return `${COOKIE}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${expires}`;
}

// The visitor's session record, made on demand (an anonymous session can buy
// credits and own paid gifts; signing in with Google attaches an identity).
export async function ensureSession(request, env, store) {
  const sid = readSession(request);
  if (sid) {
    const rec = await store.get(`sessions/${sid}`);
    if (rec && rec.expires_at > now()) return { sid, rec, setCookie: null };
  }
  const newSid = randomHex(16);
  const rec = { created_at: now(), expires_at: new Date(Date.now() + SESSION_DAYS * 86400e3).toISOString(), google_sub: null, email: null };
  await store.put(`sessions/${newSid}`, rec);
  return { sid: newSid, rec, setCookie: sessionCookie(newSid) };
}

export function withCookie(res, setCookie) {
  if (!setCookie) return res;
  const headers = new Headers(res.headers);
  headers.append("Set-Cookie", setCookie);
  return new Response(res.body, { status: res.status, headers });
}

export function tiersOf(env) {
  try { const t = JSON.parse(env.SHIPSITE_TIERS || "[]"); return Array.isArray(t) ? t : []; } catch { return []; }
}

// Credits the session still holds: paid orders' total minus what was used.
export async function creditsOf(store, sid) {
  let total = 0;
  for (const k of await store.list(`orders/by-session/${sid}/`)) {
    const o = await store.get(`orders/${k.key}`);
    if (o && o.status === "paid") total += Math.max(0, (o.credits_total || 0) - (o.credits_used || 0));
  }
  return total;
}

// Uses one credit on the oldest paid order that still has one.
export async function useCredit(store, sid) {
  const keys = (await store.list(`orders/by-session/${sid}/`)).map((k) => k.key).sort();
  for (const id of keys) {
    const o = await store.get(`orders/${id}`);
    if (o && o.status === "paid" && (o.credits_used || 0) < (o.credits_total || 0)) {
      o.credits_used = (o.credits_used || 0) + 1;
      await store.put(`orders/${id}`, o);
      return true;
    }
  }
  return false;
}

function originOf(request) {
  return new URL(request.url).origin;
}

export function createAuth({ env, store }) {
  async function handle(request, url, method) {
    const path = url.pathname;
    if (path === "/api/auth/config") {
      return h.json({ sign_in_ready: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) });
    }
    if (path === "/api/auth/me") {
      const sid = readSession(request);
      const rec = sid ? await store.get(`sessions/${sid}`) : null;
      if (!rec || rec.expires_at <= now()) return h.json({ signed_in: false, email: null, credits_remaining: 0 });
      return h.json({ signed_in: Boolean(rec.google_sub), email: rec.email || null, credits_remaining: await creditsOf(store, sid) });
    }
    if (path === "/api/auth/google/start" && method === "GET") {
      if (!env.GOOGLE_CLIENT_ID) return h.error(409, "google_auth_not_configured");
      const state = randomHex(16);
      const next = safeNext(url.searchParams.get("next") || url.searchParams.get("returnTo"));
      const params = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        redirect_uri: `${originOf(request)}/api/auth/google/callback`,
        response_type: "code",
        scope: "openid email profile",
        state,
        prompt: "select_account",
      });
      const res = h.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
      const headers = new Headers(res.headers);
      headers.set("Set-Cookie", `shipsite_oauth=${state}|${encodeURIComponent(next)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
      return new Response(null, { status: 303, headers });
    }
    if (path === "/api/auth/google/callback" && method === "GET") {
      const cookie = parseCookie(request.headers.get("Cookie")).shipsite_oauth || "";
      const [state, rawNext] = cookie.split("|");
      const next = safeNext(rawNext ? decodeURIComponent(rawNext) : null);
      const code = url.searchParams.get("code");
      if (!code || !state || url.searchParams.get("state") !== state) return h.redirect("/?sign_in=failed");
      if (!env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CLIENT_ID) return h.redirect("/?sign_in=failed");
      const token = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${originOf(request)}/api/auth/google/callback`, grant_type: "authorization_code" }),
      }).then((r) => r.json());
      if (!token.id_token) return h.redirect("/?sign_in=failed");
      const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${token.access_token}` } }).then((r) => r.json());
      // A signed-in visitor keeps using their current session; a returning one
      // gets their earlier session back when they had signed in on it.
      let { sid, setCookie } = await ensureSession(request, env, store);
      if (!info.sub) return h.redirect("/?sign_in=failed");
      const rec = await store.get(`sessions/${sid}`);
      if (rec.google_sub && rec.google_sub !== info.sub) {
        const existing = await store.get(`sessions/by-sub/${info.sub}`);
        if (existing && existing.sid) { sid = existing.sid; rec.google_sub = info.sub; }
      }
      rec.google_sub = info.sub;
      rec.email = info.email || null;
      await store.put(`sessions/${sid}`, rec);
      await store.put(`sessions/by-sub/${info.sub}`, { sid });
      // A guest purchase paid under this email moves to the account that signs in with it.
      if (rec.email) await claimOrdersByEmail(store, sid, rec.email);
      const res = h.redirect(next);
      const headers = new Headers(res.headers);
      if (setCookie) headers.append("Set-Cookie", setCookie);
      // Readable by the page: it asks /api/auth/me only while this cookie exists.
      headers.append("Set-Cookie", `${HINT_COOKIE}=1; Path=/; Secure; SameSite=Lax; Max-Age=${HINT_MAX_AGE}`);
      return new Response(res.body, { status: res.status, headers });
    }
    if (path === "/api/auth/logout" && method === "POST") {
      const sid = readSession(request);
      const rec = sid ? await store.get(`sessions/${sid}`) : null;
      if (rec) {
        if (rec.google_sub) await store.delete(`sessions/by-sub/${rec.google_sub}`);
        rec.google_sub = null;
        rec.email = null;
        await store.put(`sessions/${sid}`, rec);
      }
      const res = h.json({ signed_out: true });
      const headers = new Headers(res.headers);
      headers.append("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
      headers.append("Set-Cookie", `${HINT_COOKIE}=; Path=/; Secure; SameSite=Lax; Max-Age=0`);
      return new Response(res.body, { status: res.status, headers });
    }
    return null;
  }
  return { handle };
}

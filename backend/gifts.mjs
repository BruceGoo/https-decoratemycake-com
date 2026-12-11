import { h, sha256, randomHex, now } from "./util.mjs";
import { ensureSession, readSession, creditsOf, useCredit, withCookie } from "./auth.mjs";
import { clientIp } from "./store.mjs";

export const FREE_DAYS = 90;
export const PAID_DAYS = 365;
export const FREE_GIFTS_PER_MONTH = 10;
export const FREE_MESSAGE = 120;
export const PAID_MESSAGE = 500;
const MAX_PHOTO = 8 * 1024 * 1024;
const SHAPES = ["round", "heart", "square", "petal"];
const idOk = (id) => /^g_[a-z0-9]{6,24}$/.test(String(id || ""));

function validateCake(cake) {
  if (!cake || typeof cake !== "object") return null;
  const pick = (v, ok) => (ok.includes(v) ? v : ok[0]);
  return {
    shape: pick(cake.shape, SHAPES),
    tiers: Math.min(3, Math.max(1, Number(cake.tiers) || 1)),
    frosting: String(cake.frosting || "").slice(0, 40),
    drip: String(cake.drip || "").slice(0, 40),
    piping: String(cake.piping || "").slice(0, 40),
    topping: String(cake.topping || "").slice(0, 40),
    candles: Math.min(12, Math.max(0, Number(cake.candles) || 0)),
    colors: cake.colors && typeof cake.colors === "object" ? Object.fromEntries(Object.entries(cake.colors).filter(([k, v]) => /^#[0-9a-f]{6}$/i.test(String(v))).slice(0, 12)) : {},
  };
}

export function createGifts({ request, url, method, env, store }) {
  const ip = clientIp(request);
  const iph = `ip_${sha256Sync(ip).slice(0, 24)}`;

  async function handle() {
    const path = url.pathname;
    const giftMatch = path.match(/^\/api\/gifts\/([a-z0-9_]+)(\/photo)?$/);

    if (path === "/api/gifts" && method === "POST") {
      let body;
      try { body = await request.json(); } catch { return h.error(400, "invalid_body"); }
      const cake = validateCake(body.cake);
      const cake_name = String(body.cake_name || "").trim().slice(0, 40);
      const message = String(body.message || "").trim();
      if (!cake || !cake_name || !message) return h.error(400, "invalid_body");
      const paid = body.paid === true;
      const limit = paid ? PAID_MESSAGE : FREE_MESSAGE;
      if (message.length > limit) return h.error(413, "message_too_long", { limit });
      if (typeof body.delete_token_hash !== "string" || !/^[a-f0-9]{64}$/.test(body.delete_token_hash.replace(/^sha256:/, ""))) return h.error(400, "invalid_body");
      const month = now().slice(0, 7);
      const idemKey = `idem/${iph}/${await sha256(JSON.stringify(body))}`;
      const prior = await store.get(idemKey);
      if (prior && Date.now() - Date.parse(prior.created_at) < 600000) return h.json({ id: prior.id, url: `/g/${prior.id}`, expires_at: prior.expires_at });

      let sid = null;
      let setCookie = null;
      let photo_key = null;
      if (paid) {
        sid = readSession(request);
        if (!sid || !(await store.get(`sessions/${sid}`))) return h.error(401, "not_signed_in");
        if ((await creditsOf(store, sid)) < 1) return h.error(402, "no_paid_credits");
        if (body.photo_key) {
          if (!/^gifts\/g_[a-z0-9]+\/photo\.(jpg|png)$/.test(String(body.photo_key))) return h.error(400, "invalid_body");
          photo_key = String(body.photo_key);
        }
      } else {
        const count = (await store.list(`gifts/free/${iph}/${month}/`)).length;
        if (count >= FREE_GIFTS_PER_MONTH) return h.error(429, "free_allowance_reached", { limit: FREE_GIFTS_PER_MONTH });
      }
      const id = `g_${randomHex(6)}`;
      const created = now();
      const expires_at = new Date(Date.now() + (paid ? PAID_DAYS : FREE_DAYS) * 86400e3).toISOString();
      const record = { id, cake, cake_name, message, is_paid: paid, photo_key, music: paid ? String(body.music || "").slice(0, 200) || null : null, card: paid ? String(body.card || "").slice(0, 200) || null : null, delete_token_hash: body.delete_token_hash.replace(/^sha256:/, ""), owner_session_id: sid, ip_hash: iph, created_at: created, expires_at, opened_at: null };
      await store.put(`gifts/${id}`, record);
      if (!paid) await store.put(`gifts/free/${iph}/${month}/${id}`, { id });
      if (sid) await store.put(`gifts/by-session/${sid}/${id}`, { id });
      await store.put(idemKey, { id, created_at: created, expires_at });
      let res = h.json({ id, url: `/g/${id}`, expires_at });
      if (setCookie) res = withCookie(res, setCookie);
      return res;
    }

    if (giftMatch && method === "GET" && !giftMatch[2]) {
      const rec = await store.get(`gifts/${giftMatch[1]}`);
      if (!rec) return h.error(404, "not_found");
      if (rec.expires_at < now()) return h.error(410, "expired");
      if (!rec.opened_at) { rec.opened_at = now(); await store.put(`gifts/${rec.id}`, rec); }
      return h.json({ id: rec.id, cake: rec.cake, cake_name: rec.cake_name, message: rec.message, is_paid: Boolean(rec.is_paid), photo_url: rec.photo_key ? `/api/gifts/${rec.id}/photo` : null, music: rec.music || null, expires_at: rec.expires_at, opened_at: rec.opened_at });
    }

    if (giftMatch && giftMatch[2] && method === "GET") {
      const rec = await store.get(`gifts/${giftMatch[1]}`);
      if (!rec || !rec.photo_key || rec.expires_at < now()) return h.error(404, "not_found");
      const obj = await env.BUCKET.get(rec.photo_key);
      if (!obj) return h.error(404, "not_found");
      return new Response(obj.body, { headers: { "Content-Type": rec.photo_key.endsWith(".png") ? "image/png" : "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Robots-Tag": "noindex, nofollow" } });
    }

    if (giftMatch && giftMatch[2] === undefined && method === "DELETE") {
      const rec = await store.get(`gifts/${giftMatch[1]}`);
      if (!rec) return h.error(404, "not_found");
      let body;
      try { body = await request.json(); } catch { return h.error(403, "invalid_delete_token"); }
      const given = await sha256(String(body?.delete_token || ""));
      if (given !== rec.delete_token_hash) return h.error(403, "invalid_delete_token");
      await store.delete(`gifts/${rec.id}`);
      if (!rec.is_paid) await store.delete(`gifts/free/${rec.ip_hash}/${rec.created_at.slice(0, 7)}/${rec.id}`);
      if (rec.is_paid && rec.owner_session_id) await store.delete(`gifts/by-session/${rec.owner_session_id}/${rec.id}`);
      if (rec.photo_key) await env.BUCKET.delete(rec.photo_key);
      return h.json({ deleted: true });
    }

    if (path === "/api/uploads" && method === "POST") {
      const sid = readSession(request);
      const rec = sid ? await store.get(`sessions/${sid}`) : null;
      if (!rec) return h.error(401, "not_signed_in");
      if ((await creditsOf(store, sid)) < 1) return h.error(402, "no_paid_credits");
      const form = await request.formData();
      const file = form.get("file");
      const gift_id = String(form.get("gift_id") || "");
      if (!idOk(gift_id)) return h.error(400, "invalid_body");
      if (!(file instanceof File)) return h.error(400, "invalid_body");
      if (file.size > MAX_PHOTO) return h.error(413, "file_too_large");
      const type = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : null;
      if (!type) return h.error(415, "unsupported_type");
      const key = `gifts/${gift_id}/photo.${type}`;
      await env.BUCKET.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
      await store.put(`uploads/${sid}/${gift_id}`, { key, created_at: now() });
      return h.json({ key });
    }

    if (path === "/api/_site/contact" && method === "POST") {
      let body;
      try { body = await request.json(); } catch { return h.error(400, "invalid_body"); }
      const message = String(body.message || "").trim();
      const email = String(body.email || "").trim();
      if (!message || message.length > 4000 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return h.error(400, "invalid_body");
      const hour = now().slice(0, 13);
      const sent = (await store.list(`contact-rate/${iph}/${hour}/`)).length;
      if (sent >= 5) return h.error(429, "rate_limited");
      const id = `m_${randomHex(8)}`;
      await store.put(`contact/${id}`, { id, name: String(body.name || "").slice(0, 80), email, topic: String(body.topic || "").slice(0, 40), message, created_at: now(), ip: null });
      await store.put(`contact-rate/${iph}/${hour}/${id}`, { id });
      // The same message as a row in the D1 table, when the Worker has one bound.
      if (env.DB) await storeContactRow(env.DB, { id, path: new URL(request.url).pathname, name: String(body.name || "").slice(0, 80), email, topic: String(body.topic || "").slice(0, 40), message, created_at: now() });
      return h.json({ sent: true, id });
    }
    return null;
  }
  return { handle };
}

// A contact message as one row of shipsite_contact_messages (migrations/0003_shipsite_contact_messages.sql).
export async function storeContactRow(db, m) {
  await db.prepare("INSERT OR REPLACE INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
    .bind(m.id, m.path, JSON.stringify({ name: m.name, email: m.email, topic: m.topic, message: m.message }), m.created_at).run();
}

// sha256 for a short string, sync-shaped helper (the hash util is async; this one is awaited by callers).
function sha256Sync(text) {
  let h1 = 0x811c9dc5;
  for (const ch of String(text)) { h1 ^= ch.charCodeAt(0); h1 = Math.imul(h1, 0x01000193) >>> 0; }
  return h1.toString(16).padStart(8, "0") + String(text).length.toString(16);
}

// The site's event record (owner-accounts.md, Events): one stored item per visit or
// key action, id "evt_" + 16 hex for browser events and "evs_" + 16 hex for the ones
// the Worker writes itself. The table shipsite_events lives in D1 (bound as DB,
// migrations/); while the owner's account has no free D1 database left, the same
// rows are stored as one small object per event in the EVENTS bucket (R2), which
// expires after 90 days like the table's retention. With DB bound (preview and
// production, one each, migrations/0001 + 0002) the table is the record: the
// bucket's rows of the last 7 days are copied into it once (existing rows kept),
// and the bucket is no longer written.
import { randomHex } from "./util.mjs";
const now = () => new Date().toISOString();

const NAME = /^[a-z][a-z0-9_]{1,40}$/;
// Only the Worker's own code writes these, straight into the record with an "evs_" id.
const WORKER_ONLY = ["purchase", "refund", "checkout_started", "checkout_completed", "checkout_expired"];
const MAX_BODY = 16 * 1024;
// The most event objects one day is read by on the bucket (a day past it is counted as "more than").
// Under 1000: the Worker's own limit is 1000 requests in one invocation, and the lists and the
// rollup write count toward it (a day with 1000 objects answered "Too many API requests").
const MAX_LISTED = 900;
const nextDay = (day) => new Date(new Date(`${day}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);

export function createEvents(env) {
  const bucket = env.EVENTS || null;
  const db = env.DB && typeof env.DB.prepare === "function" ? env.DB : null;
  // With no store bound the routes still answer: a write is accepted and dropped, a read reports no counts.
  if (!bucket && !db) return { record: storeRow, write: storeRow, handle: async (request, url) => {
    if (url.pathname === "/api/_site/stats") return Response.json({ ok: true, days: 7, results: null, page_views: null, truncated: false });
    if (url.pathname !== "/api/_site/events") return null;
    return Response.json({ ok: true, stored: 0 }, { headers: { "Cache-Control": "no-store" } });
  } };

  // sid: the visitor's anonymous session id, when the event carries one (contract column).
  async function storeRow(name, props = {}, path = "/", id, sid = null) {
    const row = { id, name, path: String(path).slice(0, 200), props: JSON.stringify(props).slice(0, 4000), occurred_at: now(), sid: typeof sid === "string" && sid ? sid.slice(0, 64) : null };
    try {
      if (db) await db.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)").bind(row.id, row.name, row.path, row.props, row.occurred_at, row.sid).run();
      else if (bucket) {
        const day = row.occurred_at.slice(0, 10);
        await bucket.put(`${day}/${row.occurred_at.replace(/[:.]/g, "-")}_${row.id}.json`, JSON.stringify(row), { httpMetadata: { contentType: "application/json" } });
      }
    } catch (e) {
      console.log("shipsite_event_failed " + name);
    }
    return row;
  }

  // A finished cake: the events that count as one real result.
  const RESULTS = ["result", "task_complete", "gift_sent"];

  // One day's counts (UTC). With the bucket alone a past day is read once and
  // kept as a rollup object, so a stats read never lists old days again.
  async function dayCount(day) {
    const counts = {};
    if (db) {
      try {
        const marks = RESULTS.map(() => "?").join(",");
        const rows = (await db.prepare(`SELECT name, COUNT(*) AS n FROM shipsite_events WHERE occurred_at >= ? AND occurred_at < ? AND (name = 'page_view' OR name IN (${marks})) GROUP BY name`).bind(`${day}T00:00:00.000Z`, `${nextDay(day)}T00:00:00.000Z`, ...RESULTS).first("all")) || [];
        for (const r of rows) counts[r.name] = Number(r.n) || 0;
      } catch (e) {
        console.log("shipsite_stats_failed");
      }
      return { counts, truncated: false };
    }
    const key = `rollup/${day}.json`;
    if (day < now().slice(0, 10)) {
      try {
        const kept = await bucket.get(key);
        if (kept) return await kept.json();
      } catch {}
    }
    let truncated = false;
    const keys = [];
    let cursor = undefined;
    do {
      const page = await bucket.list({ prefix: `${day}/`, cursor });
      keys.push(...page.objects.map((o) => o.key));
      if (keys.length > MAX_LISTED) { keys.length = MAX_LISTED; truncated = true; break; }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    // At most 50 requests run at once on a Worker.
    for (let i = 0; i < keys.length; i += 50) {
      const rows = await Promise.all(keys.slice(i, i + 50).map((k) => bucket.get(k).then((o) => (o ? o.json() : null)).catch(() => null)));
      for (const row of rows) if (row && row.name) counts[row.name] = (counts[row.name] || 0) + 1;
    }
    const out = { counts, truncated };
    if (day < now().slice(0, 10)) { try { await bucket.put(key, JSON.stringify(out), { httpMetadata: { contentType: "application/json" } }); } catch {} }
    return out;
  }

  // GET /api/_site/stats: what really happened in the last 7 days, for the page
  // that shows a result count. An answer is reused for a minute.
  let cached = null;
  // The rows the bucket kept before the table was bound, copied into the table once per
  // Worker run (ids are the table's key, so a row already there is kept, not replaced).
  let carried = false;
  async function carryBucketRows(days) {
    if (carried || !db || !bucket) return;
    carried = true;
    const CARRY = 300; // a day's rows at most: the copy runs inside the first stats read
    try {
      for (const day of days) {
        const keys = [];
        let cursor = undefined;
        do {
          const page = await bucket.list({ prefix: `${day}/`, cursor });
          keys.push(...page.objects.map((o) => o.key));
          if (keys.length > CARRY) { keys.length = CARRY; break; }
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        for (let i = 0; i < keys.length; i += 50) {
          const rows = await Promise.all(keys.slice(i, i + 50).map((k) => bucket.get(k).then((o) => (o ? o.json() : null)).catch(() => null)));
          const statement = db.prepare("INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)");
          for (const row of rows) {
            if (!row || typeof row.id !== "string" || !row.name || !row.occurred_at) continue;
            await statement.bind(row.id, String(row.name), String(row.path || "/"), typeof row.props === "string" ? row.props : JSON.stringify(row.props || {}), String(row.occurred_at), typeof row.sid === "string" ? row.sid : null).run();
          }
        }
      }
    } catch (e) {
      console.log("shipsite_events_carry_failed");
    }
  }

  async function stats() {
    if (cached && Date.now() - cached.at < 60_000) return new Response(cached.text, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" } });
    const days = [];
    const start = new Date(Date.now() - 6 * 86_400_000);
    for (let i = 0; i < 7; i++) days.push(new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10));
    await carryBucketRows(days);
    const totals = { page_view: 0, results: 0 };
    let truncated = false;
    for (const day of days) {
      const one = await dayCount(day);
      truncated = truncated || one.truncated;
      totals.page_view += one.counts.page_view || 0;
      for (const name of RESULTS) totals.results += one.counts[name] || 0;
    }
    const text = JSON.stringify({ ok: true, days: 7, from: days[0], to: days[6], results: totals.results, page_views: totals.page_view, truncated });
    cached = { at: Date.now(), text };
    return new Response(text, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" } });
  }

  async function handle(request, url) {
    if (url.pathname === "/api/_site/stats") return request.method === "GET" || request.method === "HEAD" ? stats() : new Response(null, { status: 405 });
    if (url.pathname !== "/api/_site/events") return null;
    if (request.method !== "POST") return new Response(null, { status: 405 });
    let body;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) throw new Error("large");
      body = JSON.parse(text);
    } catch {
      return Response.json({ error: "bad_json" }, { status: 400 });
    }
    const items = Array.isArray(body?.events) ? body.events.slice(0, 20) : body && typeof body === "object" && body.name ? [body] : [];
    if (!items.length) return Response.json({ error: "no_events" }, { status: 400 });
    let stored = 0;
    for (const item of items) {
      const name = String(item?.name || "");
      const bad = !NAME.test(name) || WORKER_ONLY.includes(name) ? (!NAME.test(name) ? "bad_name" : "worker_only") : "";
      // A payment the page reported is no payment: the webhook alone writes these.
      if (bad) { if (items.length === 1) return Response.json({ error: bad }, { status: 400 }); continue; }
      const path = typeof item.path === "string" ? item.path.slice(0, 200) : "/";
      const sent = item.props && typeof item.props === "object" && !Array.isArray(item.props) ? item.props : {};
      // The Worker's own environment is the record's: a page can never count as production from a preview, and production is always named.
      const { environment, ...props } = sent;
      props.environment = env.SHIPSITE_ENVIRONMENT === "production" ? "production" : "preview";
      await storeRow(name, props, path, "evt_" + randomHex(8), typeof item.sid === "string" ? item.sid : null);
      stored += 1;
    }
    return Response.json({ ok: true, stored }, { headers: { "Cache-Control": "no-store" } });
  }
  return { record: storeRow, write: storeRow, handle };
}

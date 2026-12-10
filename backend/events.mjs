// The site's event record (owner-accounts.md, Events): one stored item per visit or
// key action, id "evt_" + 16 hex for browser events and "evs_" + 16 hex for the ones
// the Worker writes itself. The table shipsite_events lives in D1 (bound as DB,
// migrations/); while the owner's account has no free D1 database left, the same
// rows are stored as one small object per event in the EVENTS bucket (R2), which
// expires after 90 days like the table's retention.
import { randomHex } from "./util.mjs";
const now = () => new Date().toISOString();

const NAME = /^[a-z][a-z0-9_]{1,40}$/;
// Only the Worker's own code writes these, straight into the record with an "evs_" id.
const WORKER_ONLY = ["purchase", "refund", "checkout_started", "checkout_completed", "checkout_expired"];
const MAX_BODY = 16 * 1024;

export function createEvents(env) {
  const bucket = env.EVENTS || null;
  const db = env.DB && typeof env.DB.prepare === "function" ? env.DB : null;
  if (!bucket && !db) return { record: storeRow, write: storeRow, handle: async () => null };

  async function storeRow(name, props = {}, path = "/", id) {
    const row = { id, name, path: String(path).slice(0, 200), props: JSON.stringify(props).slice(0, 4000), occurred_at: now() };
    try {
      if (db) await db.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)").bind(row.id, row.name, row.path, row.props, row.occurred_at).run();
      else if (bucket) {
        const day = row.occurred_at.slice(0, 10);
        await bucket.put(`${day}/${row.occurred_at.replace(/[:.]/g, "-")}_${row.id}.json`, JSON.stringify(row), { httpMetadata: { contentType: "application/json" } });
      }
    } catch (e) {
      console.log("shipsite_event_failed " + name);
    }
    return row;
  }

  async function handle(request, url) {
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
      const props = item.props && typeof item.props === "object" && !Array.isArray(item.props) ? item.props : {};
      await storeRow(name, props, path, "evt_" + randomHex(8));
      stored += 1;
    }
    return Response.json({ ok: true, stored }, { headers: { "Cache-Control": "no-store" } });
  }
  return { record: storeRow, write: storeRow, handle };
}

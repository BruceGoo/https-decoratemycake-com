// Record store for the site's Worker. Every record is one JSON object in the
// site's own R2 bucket under db/: gifts, sessions, orders, contact messages.
// (The owner's Cloudflare account is on the Workers free plan, whose limit of
// 10 D1 databases is already reached by other sites, so no D1 database could
// be created for this one; migrations/0001_init.sql holds the same tables for
// the day one exists.)
const enc = new TextEncoder();
const dec = new TextDecoder();

export function createStore(bucket) {
  // Without the bucket (a local run) only the gift routes fail; the event record still answers.
  if (!bucket) bucket = { put: async () => { throw new Error("BUCKET_binding_missing"); }, get: async () => { throw new Error("BUCKET_binding_missing"); }, delete: async () => { throw new Error("BUCKET_binding_missing"); }, list: async () => { throw new Error("BUCKET_binding_missing"); }, head: async () => { throw new Error("BUCKET_binding_missing"); } };
  return {
    async get(key) {
      const obj = await bucket.get(`db/${key}`);
      if (!obj) return null;
      try { return JSON.parse(dec.decode(await obj.arrayBuffer())); } catch { return null; }
    },
    async put(key, value) {
      await bucket.put(`db/${key}`, enc.encode(JSON.stringify(value)), { httpMetadata: { contentType: "application/json" } });
      return value;
    },
    async delete(key) { await bucket.delete(`db/${key}`); },
    // Lists the record keys under a prefix (without the prefix) and their objects.
    async list(prefix) {
      const out = [];
      let cursor;
      do {
        const page = await bucket.list({ prefix: `db/${prefix}`, cursor, limit: 1000 });
        for (const k of page.objects) out.push({ key: k.key.slice(3 + prefix.length), size: k.size });
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return out;
    },
    async deletePrefix(prefix) {
      const keys = await this.list(prefix);
      if (!keys.length) return 0;
      await bucket.delete(keys.map((k) => `db/${prefix}${k.key}`));
      return keys.length;
    },
  };
}

export function clientIp(request) {
  const cf = request.headers.get("CF-Connecting-IP");
  return cf || "0.0.0.0";
}

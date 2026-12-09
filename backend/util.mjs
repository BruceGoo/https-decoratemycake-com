const enc = new TextEncoder();
export async function hashText(algo, text) {
  const buf = await crypto.subtle.digest(algo, enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const sha256 = (t) => hashText('SHA-256', String(t));
export function randomHex(n = 24) { return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
export const now = () => new Date().toISOString();
export function parseCookie(str) {
  const out = {};
  for (const part of String(str || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return out;
}
export const h = {
  json: (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } }),
  error: (status, code, extra = {}) => h.json({ error: code, ...extra }, status),
  html: (body, status = 200, headers = {}) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers } }),
  text: (t, status = 200) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }),
  redirect: (location, status = 303, headers = {}) => new Response(null, { status, headers: { Location: location, 'Cache-Control': 'no-store', ...headers } }),
};
// Wrap an /api answer in the transport headers every response of the Worker carries.
export function secure(res, env) {
  const headers = new Headers(res.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (env.SHIPSITE_ENVIRONMENT === 'preview') headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

import { secure, h } from "./util.mjs";
import { createEvents } from "./events.mjs";
import { createStore } from "./store.mjs";
import { createAuth } from "./auth.mjs";
import { createPay } from "./pay.mjs";
import { createGifts } from "./gifts.mjs";

// Every /api route of the site. Each module answers with a Response or null
// when the path is not its own; an unknown /api path answers 404 JSON.
export async function routeApi(request, url, env, ctx) {
  let response;
  try {
    const store = createStore(env.BUCKET);
    const events = createEvents(env);
    const method = request.method.toUpperCase();
    if (!url.pathname.startsWith("/api/")) return null;
    if (method === "OPTIONS") return secure(h.json({}, 204), env);
    response = (await createAuth({ env, store }).handle(request, url, method))
      || (await createEvents(env).handle(request, url))
      || (await createPay({ request, url, env, store, events }).handle(method))
      || (await createGifts({ request, url, method, env, store }).handle())
      || h.error(404, "not_found");
  } catch (error) {
    console.error(`api_error ${url.pathname}: ${error?.stack || error}`);
    response = h.error(500, "server_error");
  }
  return secure(response, env);
}

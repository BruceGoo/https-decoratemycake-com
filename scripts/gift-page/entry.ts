// The gift page (/g/<token>): a static shell whose script loads the gift from
// the site's own Worker and draws the cake with the same renderer the tool uses.
import { cakeSvg, type CakeDesign } from "../../lib/cake";

type Gift = { id: string; cake: CakeDesign; cake_name: string; message: string; is_paid: boolean; photo_url: string | null; music: string | null; expires_at: string; opened_at: string | null };

const root = document.getElementById("gift") as HTMLElement;
const canvas = document.getElementById("cake-canvas") as HTMLElement;
const title = document.getElementById("gift-title-open") as HTMLElement;
const msg = document.getElementById("gift-message") as HTMLElement;
const arrival = document.querySelector<HTMLElement>('[data-moment="arrival"]')!;
const opened = document.querySelector<HTMLElement>('[data-moment="opened"]')!;
const gone = document.querySelector<HTMLElement>('[data-moment="gone"]')!;
const btn = document.getElementById("open-gift") as HTMLButtonElement;
const blow = document.getElementById("blow-out") as HTMLButtonElement;

function show(moment: "arrival" | "opened" | "gone") {
  arrival.hidden = moment !== "arrival";
  opened.hidden = moment !== "opened";
  gone.hidden = moment !== "gone";
  root.dataset.state = moment;
}

let gift: Gift | null = null;
let lit = true;

function draw() {
  if (!gift) return;
  canvas.innerHTML = cakeSvg(gift.cake, { lit, photoUrl: gift.photo_url });
  title.textContent = gift.cake_name ? `For ${gift.cake_name}` : "A cake for you";
  msg.textContent = gift.message || "";
  msg.hidden = !gift.message;
  document.title = gift.cake_name ? `A cake for ${gift.cake_name}` : "A cake for you";
}

async function load() {
  const token = location.pathname.split("/").filter(Boolean)[1] || "";
  try {
    const r = await fetch(`/api/gifts/${encodeURIComponent(token)}`);
    if (!r.ok) throw new Error(String(r.status));
    gift = (await r.json()) as Gift;
  } catch {
    return show("gone");
  }
  draw();
  show(gift.opened_at ? "opened" : "arrival");
}

btn.addEventListener("click", async () => {
  if (!gift) return;
  show("opened");
  draw();
  try { await fetch(`/api/gifts/${gift.id}/open`, { method: "POST" }); } catch { /* the cake still shows */ }
});

blow.addEventListener("click", () => {
  lit = !lit;
  draw();
  blow.setAttribute("aria-pressed", String(!lit));
  blow.textContent = lit ? "Blow out the candles" : "Light the candles again";
});
show("arrival");
load();

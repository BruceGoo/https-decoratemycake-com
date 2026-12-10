// The gift page (/g/<token>): a static shell whose script loads the gift from
// the site's own Worker and draws the cake with the same renderer the tool uses.
// A paid gift carries a tune: it is played here with the Web Audio API.
import { cakeSvg, type CakeDesign } from "../../lib/cake";
import { installEvents, track } from "../../lib/track";

type Gift = { id: string; cake: CakeDesign; cake_name: string; message: string; is_paid: boolean; photo_url: string | null; music: string | null; card: string | null; expires_at: string; opened_at: string | null };

const root = document.getElementById("gift") as HTMLElement;
const canvas = document.getElementById("cake-canvas") as HTMLElement;
const title = document.getElementById("gift-title-open") as HTMLElement;
const msg = document.getElementById("gift-message") as HTMLElement;
const arrival = document.querySelector<HTMLElement>('[data-moment="arrival"]')!;
const opened = document.querySelector<HTMLElement>('[data-moment="opened"]')!;
const gone = document.querySelector<HTMLElement>('[data-moment="gone"]')!;
const btn = document.getElementById("open-gift") as HTMLButtonElement;
const blow = document.getElementById("blow-out") as HTMLButtonElement;
const play = document.getElementById("play-music") as HTMLButtonElement;

// The gift link is a page of the live site too: it reports its own page_view.
installEvents();

// Each tune: [midi note, beats] at 120 bpm. Three public-domain melodies.
const TUNES: Record<string, number[][]> = {
  "happy-birthday": [[60, .75], [60, .25], [62, 1], [60, 1], [65, 1], [64, 2], [60, .75], [60, .25], [62, 1], [60, 1], [67, 1], [65, 2], [60, .75], [60, .25], [72, 1], [69, 1], [65, 1], [64, 1], [62, 1], [70, .75], [70, .25], [69, 1], [65, 1], [67, 1], [65, 2]],
  "silent-night": [[67, 1.5], [67, .5], [67, 1.5], [67, .5], [67, 1.5], [67, .5], [67, 1], [64, 3], [64, .5], [65, .5], [64, .5], [62, .5], [60, 3], [62, .5], [64, .5], [65, .5], [64, .5], [62, 1], [67, 1], [67, 1], [64, .5], [62, .5], [60, 1], [62, .5], [64, .5], [65, .5], [64, .5], [62, 1], [67, 1], [67, 1], [64, .5], [62, .5], [60, 3]],
  "deck-the-halls": [[60, .5], [62, .5], [63, .5], [64, .5], [65, 1], [69, 1], [69, 1], [69, 1], [65, 1.5], [64, .5], [63, 1], [64, 1], [64, 1.5], [66, .5], [65, .5], [64, .5], [65, 1], [72, 1], [72, 1], [72, 1], [66, 1.5], [65, .5], [64, 1], [63, 1], [66, 1], [65, .5], [64, .5], [65, 2], [62, 1], [64, .5], [62, .5], [60, 2]],
};
const MUSIC_SECONDS = 60;

let gift: Gift | null = null;
let lit = true;

function show(moment: "arrival" | "opened" | "gone") {
  arrival.hidden = moment !== "arrival";
  opened.hidden = moment !== "opened";
  gone.hidden = moment !== "gone";
  root.dataset.state = moment;
}

function draw() {
  if (!gift) return;
  canvas.innerHTML = cakeSvg(gift.cake, { lit, photoUrl: gift.photo_url });
  title.textContent = gift.cake_name ? `For ${gift.cake_name}` : "A cake for you";
  msg.textContent = gift.message || "";
  msg.hidden = !gift.message;
  document.title = gift.cake_name ? `A cake for ${gift.cake_name}` : "A cake for you";
}

// The tune: one oscillator a note, a soft envelope, the melody looping to 60 s.
let ctx: AudioContext | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let voices: OscillatorNode[] = [];

function stopMusic() {
  for (const v of voices) { try { v.stop(); } catch { /* already stopped */ } }
  voices = [];
  if (timer) clearTimeout(timer);
  timer = null;
  if (ctx) void ctx.close();
  ctx = null;
  play.setAttribute("aria-pressed", "false");
  play.textContent = "Play music";
}

async function startMusic() {
  const notes = TUNES[gift?.music || "happy-birthday"] || TUNES["happy-birthday"];
  ctx = new AudioContext();
  await ctx.resume();
  const beat = 0.5;
  let t = ctx.currentTime + 0.08;
  const until = t + MUSIC_SECONDS;
  while (t < until) {
    for (const [midi, beats] of notes) {
      if (t >= until) break;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      const len = beats * beat;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.setValueAtTime(0.22, t + len * 0.7);
      gain.gain.linearRampToValueAtTime(0, t + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + len);
      voices.push(osc);
      t += len;
    }
  }
  play.setAttribute("aria-pressed", "true");
  play.textContent = "Pause music";
  timer = setTimeout(stopMusic, (until - ctx.currentTime) * 1000);
}

play.addEventListener("click", () => {
  if (play.getAttribute("aria-pressed") === "true") return stopMusic();
  void startMusic();
});
window.addEventListener("pagehide", stopMusic);

async function load() {
  const token = location.pathname.split("/").filter(Boolean)[1] || "";
  try {
    const r = await fetch(`/api/gifts/${encodeURIComponent(token)}`);
    if (!r.ok) throw new Error(String(r.status));
    gift = (await r.json()) as Gift;
  } catch {
    return show("gone");
  }
  play.hidden = !(gift.is_paid && gift.music);
  draw();
  show(gift.opened_at ? "opened" : "arrival");
}

btn.addEventListener("click", () => {
  if (!gift) return;
  show("opened");
  track("gift_opened", { tier: gift?.is_paid ? "paid" : "free" });
  draw();
});

blow.addEventListener("click", () => {
  lit = !lit;
  if (!lit) track("candle_blown", { tier: gift?.is_paid ? "paid" : "free" });
  draw();
  blow.setAttribute("aria-pressed", String(!lit));
  blow.textContent = lit ? "Blow out the candles" : "Light the candles again";
});
show("arrival");
load();

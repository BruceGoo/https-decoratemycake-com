// Builds the gift page (/g/<token>) into dist/g/index.html: one self-contained page
// that fetches /api/gifts/<token> and draws the saved cake with lib/cake.ts.
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const out = path.join(root, "dist", "g");
fs.mkdirSync(out, { recursive: true });
const res = await build({
  entryPoints: [path.join(root, "scripts/gift-page/entry.ts")],
  bundle: true, format: "iife", minify: true, write: false, target: "es2020",
  // The gift page is built into every site build; lib/track.ts reads the build's
  // environment, so it is defined here as Next defines it for the pages.
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_BUILD_ENV": JSON.stringify(process.env.NEXT_PUBLIC_BUILD_ENV === "production" ? "production" : "preview") },
});
const js = res.outputFiles[0].text;
const css = fs.readFileSync(path.join(root, "scripts/gift-page/gift.css"), "utf8");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<meta name="theme-color" content="#f9dfe2" />
<title>A cake for you</title>
<style>${css}</style>
</head>
<body>
<main class="wrap" id="gift" data-state="arrival">
  <div class="card">
    <div class="cake" id="cake-canvas"></div>
    <div class="words" data-moment="arrival" hidden>
      <h1>A cake for you</h1>
      <p class="small">A friend decorated this cake for you. Open it to light the candles.</p>
      <button class="btn" id="open-gift" type="button">Open your cake</button>
    </div>
    <div class="words" data-moment="opened" hidden>
      <h1 id="gift-title-open"></h1>
      <p id="gift-message"></p>
      <button class="btn" id="play-music" type="button" aria-pressed="false" hidden>Play music</button>
      <button class="btn" id="blow-out" type="button" aria-pressed="false">Blow out the candles</button>
    </div>
  </div>
  <div data-moment="gone" hidden>
    <div class="card"><h1>This cake has been eaten</h1><p class="small">The link has expired, was deleted by the sender, or never existed. You can decorate one of your own in a minute.</p><p><a href="/">Decorate your own cake</a></p></div>
  </div>
  <p class="foot"><a href="/">Make your own cake</a></p>
</main>
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(out, "index.html"), html);
console.log("gift-page: wrote dist/g/index.html", html.length, "bytes");

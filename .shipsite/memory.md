# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-10 · 不要再向站长要 Stripe 密钥。站长 12-08 在聊天里发的 live 密钥已经存在他已验证的 Stripe 收款配置里（request_secret 回答 not asked: in_payment_profile），每次工程运行都会拿到这把 live 密钥（SHIPSITE_SECRET_ 前缀下的同名变量），网站代码直接读这个密钥的 Worker 绑定（名字在 backend/pay.mjs 里拼出，因为提交检查把这个名字当成密钥值，写进仓库会被拒绝推送）；payment_readiness 显示 keysBound fal — why: 12-10 我又让站长去填密钥，他很不高兴（「我前面都发给你了，还要啥？」）。收款打不开的真正原因是网站还没有自己的域名、谷歌登录还没建（先免费上线），不是密钥。 (from dijiang:turn_3f9c59696b4044ca8ebd)

## Product decisions
- 2026-12-17 · robots.ts disallows /api/ (app/robots.ts), as Minellion already does. — why: Googlebot requested the sign-in route /api/auth/google/start and Search Console reported it as "Server error (5xx)" (crawled 2026-12-13); the Worker's routes are never pages. Keep the rule when the file is refreshed. (from owner via ZCode)

## Open issues
- 2026-12-12 · Events D1 "decorate-cake-events" is bound as DB in both envs with the placeholder id 0000…; dev deploys fail until the deploy agent creates the database — then apply migrations/ (0001–0003) to preview and production. — why: Account is at its D1 limit; the table must be the contract's shape, so the zero id lets the deploy agent find or create it. (from run_9558d94d-004)
- 2026-12-11 · Contact messages are not in a D1 table: the Worker saves each one in R2 (db/contact/<id>) because this account is at its D1 database limit; backend/gifts.mjs writes the shipsite_contact_messages row only when DB is bound — why: QA's post-launch check looks for a shipsite_contact_messages row; wrangler d1 create answers "maximum number of D1 databases". When the owner frees a D1 slot, create, migrate and bind it. (from run_02f20fe9-684)
- 2026-12-10 · cake.gongapps.cn cannot be added as its own Cloudflare zone on this account (Free plan): the API answers error 1116 "provide the root domain and not any subdomains". It is served by records in the gongapps.cn zone, and t — why: Tried POST /zones on 2026-12-10 at the domain task's request; zone count stayed 0, the site kept answering 200. (from run_134ab223-d36)
- 2026-12-10 · Events are stored in R2 buckets (decorate-cake-events-preview/-production, 90-day lifecycle), not the shipsite_events D1 table: the Cloudflare account is at its D1 database limit and KV is blocked by the token. — why: npx wrangler d1 create answers "maximum number of D1 databases". When the owner frees a D1 slot, apply migrations/0001_shipsite_events.sql to preview and production, bind DB in wrangler.toml, and backend/events.mjs already writes to D1 when DB is bound. (from run_86e790e9-1f4)
- 2026-12-09 · Decorate a Cake Online 的设计契约已通过（方向 Strawberry-milk card：草莓牛奶粉底 #f9dfe2、可可字 #3a1a12、覆盆子主按钮 #d7263d、奶油黄只给烛火），但首页首屏草图因站长 Cloudflare 浏览器当日额度用完而未能渲染。 — why: 下轮设计或构建第一件事是渲染或实建首屏核对：h1 用冻结的「Decorate a cake online」，口号不作 h1；三个时刻到达/装饰中/已发送；并按「首屏对比前三」里的「明显不如」项复核 3D 转盘和装饰数量的差距。 (from run_1315f4f1-558-design)
- 2026-12-09 · Decorate a Cake Online 的设计契约已通过（方向 Strawberryberry-milk card：草莓牛奶粉底 #f9dfe2、可可字 #3a1a12、覆盆子主按钮 #d7263d、奶油黄只给烛火），但首页首屏连续两轮都没能渲染（Cloudflare 浏览器额度用完）。 — why: 下轮设计或构建第一件事是渲染或实建首屏核对：h1 用冻结的「Decorate a cake online」，口号不作 h1；三个时刻到达/装饰中/已发送；工程师还要按「首屏对比前三」里的「明显不如」项复核 3D 转盘和装饰数量差距。 (from run_1315f4f1-558-design)
- 2026-12-07 · 首页首屏草稿已就绪（h1 为冻结标题「Decorate a cake online, free」，三个时刻 arrival/baked/wished 以 data-state 切换）但从未渲染成功；设计契约已通过检查。 — why: 本站 Cloudflare 浏览器池连续多轮繁忙（site_browser_busy），下轮设计或构建应先重新渲染该草稿核对，再照它构建；品牌口号「Every wish is a candle.」不是 h1，h1 必须带主关键词。 (from run_fd08ca5e-267-design)

## Lessons
- 2026-12-17 · Never write the Next build directory as a plain string in an inline page script: CHUNK_RELOAD_SCRIPT in components/PageRenderer.tsx matches it with a regular expression instead. — why: Every page of this site shipped the same script as Minellion, where Googlebot read "/_next/static/" in the page source as an address, requested it, and Search Console reported it "Not found (404)". Keep the regular expression when this platform file is refreshed. (from owner via ZCode)
- 2026-12-11 · Google sign-in never showed in the header because the callback set no readable shipsite_session_hint cookie and /start ignored returnTo; the callback must append both Set-Cookie headers (headers.set drops one) and Accoun — why: Owner reported 登录后点击还是登录; QA must see the callback set both cookies and /api/auth/me answer signed_in true on the preview. (from run_11c23ddb-cc3)
- 2026-12-10 · Cake raster: strip data-* attributes from the SVG string before loading it as an Image into the canvas; an SVG <image> carrying data-cake-name fails to load in Chromium, so the canvas never changed after typing a name (Q — why: Build check round failed on tool-sample-floor cake-decorator/name-on-cake; bisect in .cache/bis.mjs isolated the data- attribute. (from run_8a417649-e18)
- 2026-12-09 · While the site launches free first (no sign-in or payment connected), the paid tiers on the pricing page show a "Coming soon" label and carry no checkout control (data-shipsite-checkout). The TIERS cta field is kept so t — why: The build check's free_first_entry_points rule fails the site on any checkout control until the owner's payment platform is connected. (from run_21744ad1-2b0)

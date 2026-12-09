# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-09 · Decorate a Cake Online 的设计契约已通过（方向 Strawberry-milk card：草莓牛奶粉底 #f9dfe2、可可字 #3a1a12、覆盆子主按钮 #d7263d、奶油黄只给烛火），但首页首屏草图因站长 Cloudflare 浏览器当日额度用完而未能渲染。 — why: 下轮设计或构建第一件事是渲染或实建首屏核对：h1 用冻结的「Decorate a cake online」，口号不作 h1；三个时刻到达/装饰中/已发送；并按「首屏对比前三」里的「明显不如」项复核 3D 转盘和装饰数量的差距。 (from run_1315f4f1-558-design)
- 2026-12-09 · Decorate a Cake Online 的设计契约已通过（方向 Strawberryberry-milk card：草莓牛奶粉底 #f9dfe2、可可字 #3a1a12、覆盆子主按钮 #d7263d、奶油黄只给烛火），但首页首屏连续两轮都没能渲染（Cloudflare 浏览器额度用完）。 — why: 下轮设计或构建第一件事是渲染或实建首屏核对：h1 用冻结的「Decorate a cake online」，口号不作 h1；三个时刻到达/装饰中/已发送；工程师还要按「首屏对比前三」里的「明显不如」项复核 3D 转盘和装饰数量差距。 (from run_1315f4f1-558-design)
- 2026-12-07 · 首页首屏草稿已就绪（h1 为冻结标题「Decorate a cake online, free」，三个时刻 arrival/baked/wished 以 data-state 切换）但从未渲染成功；设计契约已通过检查。 — why: 本站 Cloudflare 浏览器池连续多轮繁忙（site_browser_busy），下轮设计或构建应先重新渲染该草稿核对，再照它构建；品牌口号「Every wish is a candle.」不是 h1，h1 必须带主关键词。 (from run_fd08ca5e-267-design)

## Lessons
- 2026-12-09 · While the site launches free first (no sign-in or payment connected), the paid tiers on the pricing page show a "Coming soon" label and carry no checkout control (data-shipsite-checkout). The TIERS cta field is kept so t — why: The build check's free_first_entry_points rule fails the site on any checkout control until the owner's payment platform is connected. (from run_21744ad1-2b0)

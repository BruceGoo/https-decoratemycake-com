import siteConfig from "@/lib/site-config.json";
import pricingRaw from "@/content/pricing.json";
const pricing = pricingRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, BackToTool, chromeConfig } from "@/components/site/Blocks";
import { TrackMount } from "@/components/SiteEvents";

const TIERS = [
  { id: "free", name: "Free", price: "$0", period: "", note: "A cake with a name and a short message", features: ["10 gifts a month", "4 shapes, 3 tiers, 6 frosting colours", "Link lives 90 days", "Message up to 120 characters"], cta: null },
  { id: "photo-gift", name: "Photo Gift", price: "$2.99", period: "once per gift", note: "A photo on the cake, music and a folded card", features: ["One gift", "Your photo as the cake topper", "Message up to 500 characters", "Music and a card that opens", "Link lives a year"], lead: true, cta: "/api/pay/checkout?plan=photo-gift" },
  { id: "three-gifts", name: "Three Gifts", price: "$6.99", period: "once for three", note: "For someone with several birthdays ahead", features: ["Three Photo Gifts", "Everything in Photo Gift", "Link lives a year"], cta: "/api/pay/checkout?plan=three-gifts" },
];

export default function PricingPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/pricing/">
      <TrackMount name="price_view" props={{ location: "pricing" }} />
      <section className="section section--band" aria-labelledby="pricing-h">
        <div className="container">
          <h1 id="pricing-h" className="display">{pricing.h1}</h1>
          <p className="lead">{pricing.heroText}</p>
          <div className="tiers">
            {TIERS.map((t) => (
              <article key={t.id} className={`tier${t.lead ? " tier--lead" : ""}`}>
                <h2>{t.name}</h2>
                <p className="tier-note">{t.note}</p>
                <p className="price"><strong>{t.price}</strong><span>{t.period}</span></p>
                {t.cta ? (
                  <p className="tier-soon">Coming soon</p>
                ) : (
                  <a href="/#decorate-cake" className="btn btn--secondary btn--block">Start a free cake</a>
                )}
                <ul>{t.features.map((f) => <li key={f}>{f}</li>)}</ul>
              </article>
            ))}
          </div>
        </div>
      </section>
      <SectionBlocks sections={pricing.sections} faq={pricing.faq} />
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

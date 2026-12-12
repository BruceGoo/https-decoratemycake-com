import Link from "next/link";
import siteConfig from "@/lib/site-config.json";
import pricingRaw from "@/content/pricing.json";
const pricing = pricingRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, BackToTool, chromeConfig } from "@/components/site/Blocks";
import WeekResults from "@/components/site/WeekResults";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

const TIERS = [
  { id: "free", name: "Free", price: "$0", period: "", note: "A cake with a name and a short message", terms: "No card and no account: there is nothing to pay, renew or cancel.", features: ["10 gifts a month", "4 shapes, 3 tiers, 6 frosting colours", "Link lives 90 days", "Message up to 120 characters"], cta: null },
  { id: "photo-gift", name: "Photo Gift", price: "$2.99", period: "once per gift", note: "A photo on the cake, music and a folded card", terms: "Paid once, never renewed, so nothing to cancel. Full refund within 14 days while the gift is still unopened.", features: ["One gift", "Your photo as the cake topper", "Message up to 500 characters", "Music and a card that opens", "Link lives a year"], lead: true, cta: "/api/pay/checkout?plan=photo-gift" },
  { id: "three-gifts", name: "Three Gifts", price: "$6.99", period: "once for three", note: "For someone with several birthdays ahead", terms: "Paid once, never renewed, so nothing to cancel. Full refund within 14 days while the gift is still unopened.", features: ["Three Photo Gifts", "Everything in Photo Gift", "Link lives a year"], cta: "/api/pay/checkout?plan=three-gifts" },
];

export default function PricingPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/pricing/">
      <section className="section section--band" aria-labelledby="pricing-h">
        <div className="container">
          <h1 id="pricing-h" className="display">{pricing.h1}</h1>
          <p className="lead">{pricing.heroText}</p>
          <WeekResults />
          <div className="tiers">
            {TIERS.map((t) => (
              <article key={t.id} className={`tier${t.lead ? " tier--lead" : ""}`} {...(t.cta ? { "data-shipsite-paywall": "", "data-shipsite-moment": "page", "data-shipsite-offer": t.id } : {})}>
                <h2>{t.name}</h2>
                <p className="tier-note">{t.note}</p>
                <p className="price"><strong>{t.price}</strong><span>{t.period}</span></p>
                {t.cta ? null : <p className="tier-terms">{t.terms}</p>}
                {t.cta ? (
                  <a href={t.cta} data-shipsite-checkout="true" data-shipsite-cta="" data-shipsite-moment="page" data-shipsite-offer={t.id} data-product={t.id} className="btn btn--primary btn--block">Buy {t.name}</a>
                ) : (
                  <a href="/#decorate-cake" className="btn btn--secondary btn--block">Start a free cake</a>
                )}
                <ul>{t.features.map((f) => <li key={f}>{f}</li>)}</ul>
                {t.cta ? <p className="tier-terms">{ui.refundTerms}</p> : null}
              </article>
            ))}
          </div>
        </div>
      </section>
      <SectionBlocks sections={pricing.sections} faq={pricing.faq} />
      <section className="section" aria-label="Related pages">
        <div className="container">
          <p className="prose">Sending your first one? Read <Link href="/send-a-virtual-birthday-cake/">how to send a virtual birthday cake</Link>.</p>
        </div>
      </section>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

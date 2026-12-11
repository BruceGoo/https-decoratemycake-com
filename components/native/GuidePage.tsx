import type { NativeRouteProps } from "./registry";
import { PageFrame, SectionBlocks, BackToTool, chromeConfig } from "@/components/site/Blocks";
import { rich } from "@/components/site/Inline";
import Link from "next/link";

// A guide page (how to send a cake, message ideas): the pricing page's family —
// one banded hero with the call to action, then the approved sections and FAQ,
// then the way back to the tool and its neighbours.
export default function GuidePage({ route, content, config }: NativeRouteProps) {
  const chrome = chromeConfig(config);
  return (
    <PageFrame config={chrome} path={route.path}>
      <section className="section section--band" aria-labelledby="guide-h">
        <div className="container">
          <h1 id="guide-h" className="display">{content.h1}</h1>
          <p className="lead">{rich(content.heroText)}</p>
          <div className="stage-actions">
            {(content.ctas ?? []).map((c) => (
              <Link key={c.href} href={c.href} className={`btn ${c.primary ? "btn--primary" : "btn--secondary"}`}>{c.label}</Link>
            ))}
          </div>
        </div>
      </section>
      <SectionBlocks sections={content.sections} faq={content.faq} />
      <section className="section" aria-labelledby="guide-more-h">
        <div className="container">
          <h2 id="guide-more-h" className="h2">Keep going</h2>
          <ul className="point-list">
            <li><strong>Decorate a cake</strong><span>Make the cake on the homepage: free, no sign-up. <Link href="/#cake-canvas">Start decorating</Link>.</span></li>
            <li><strong>Pricing</strong><span>What the free cake and the paid photo gift each include. <Link href="/pricing/">See pricing</Link>.</span></li>
            <li><strong>Contact</strong><span>Questions about a gift or an order. <Link href="/contact/">Contact us</Link>.</span></li>
          </ul>
        </div>
      </section>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

"use client";

import siteConfig from "@/lib/site-config.json";
import raw from "@/content/billing.json";
const page = raw as unknown as import("@/lib/content").PageContent;
import type { PageSection } from "@/lib/content";
import Link from "next/link";
import { PageFrame, SectionBlocks, chromeConfig } from "@/components/site/Blocks";

// The job is "what have I got left": the plan panel sits at the top, wide, and the copy
// explaining gift credits and renewals follows it.
export default function BillingPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/billing/">
      <section className="section section--band" aria-labelledby="billing-h">
        <div className="container">
          <h1 id="billing-h" className="display">{page.h1}</h1>
          <p className="lead">{page.heroText}</p>
          <div className="account-panel" data-shipsite-billing>
            <p className="hint">Sign-in is not open yet. Gift credits are kept on your device for now.</p>
          </div>
        </div>
      </section>
      <article className="section">
        <div className="container reading">
          <SectionBlocks sections={page.sections as PageSection[]} faq={page.faq} />
          <p><Link className="underlined" href="/pricing/">{page.ctas[1]?.label ?? "See pricing"}</Link></p>
        </div>
      </article>
    </PageFrame>
  );
}

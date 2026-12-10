import siteConfig from "@/lib/site-config.json";
import Link from "next/link";
import raw from "@/content/refund.json";
const page = raw as unknown as import("@/lib/content").PageContent;
import type { PageSection } from "@/lib/content";
import { PageFrame, SectionBlocks, chromeConfig } from "@/components/site/Blocks";

// A procedure: the headline, then the two steps as a numbered path down a reading column,
// ending on the button that starts a request.
export default function RefundPage() {
  const config = chromeConfig(siteConfig);
  const sections = page.sections as PageSection[];
  return (
    <PageFrame config={config} path="/refund/">
      <article className="section">
        <div className="container">
          <div className="reading">
            <h1 className="display">{page.h1}</h1>
            <p className="lead">{page.heroText}</p>
          </div>
          <div className="reading"><SectionBlocks sections={sections} faq={page.faq} /></div>
        </div>
      </article>
      <section className="section section--band closing">
        <div className="container closing-row">
          <Link href="/contact/" className="btn btn--primary">{page.ctas[0]?.label ?? "Start a refund request"}</Link>
          <Link href="/refund-policy/" className="btn btn--secondary">Refund policy</Link>
        </div>
      </section>
    </PageFrame>
  );
}

import siteConfig from "@/lib/site-config.json";
import Link from "next/link";
import raw from "@/content/cake-with-name.json";
const page = raw as unknown as import("@/lib/content").PageContent;
import type { PageSection } from "@/lib/content";
import { PageFrame, SectionBlocks, chromeConfig, ui } from "@/components/site/Blocks";
import CakeDesigner from "@/components/CakeDesigner";

// A visitor here already knows they want a name on the cake: the name field and the cake
// are the first screen, in that order, with the send button right under them.
export default function BirthdayCakeWithNamePage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/birthday-cake-with-name/">
      <section className="hero hero--side" aria-labelledby="hero-h">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 id="hero-h" className="display">{page.h1}</h1>
            <p className="lead">{page.heroText}</p>
          </div>
          <CakeDesigner ui={ui} />
        </div>
      </section>
      <SectionBlocks sections={page.sections as PageSection[]} faq={page.faq} />
      <section className="section section--band closing">
        <div className="container closing-row">
          <Link href="/#name" className="btn btn--primary">{page.ctas[0]?.label ?? "Decorate a cake"}</Link>
          <Link href="/birthday-cake-with-photo/" className="btn btn--secondary">{ui.addPhoto}</Link>
        </div>
      </section>
    </PageFrame>
  );
}

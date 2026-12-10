import siteConfig from "@/lib/site-config.json";
import Link from "next/link";
import raw from "@/content/cake-with-photo.json";
const page = raw as unknown as import("@/lib/content").PageContent;
import type { PageSection } from "@/lib/content";
import { PageFrame, SectionBlocks, chromeConfig, ui } from "@/components/site/Blocks";
import CakeDesigner from "@/components/CakeDesigner";

// The photo is the point of this page, so the first screen puts the cake and its photo
// control first and the headline above them, full width.
export default function BirthdayCakeWithPhotoPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/birthday-cake-with-photo/">
      <section className="hero" aria-labelledby="hero-h">
        <div className="container">
          <h1 id="hero-h" className="display">{page.h1}</h1>
          <p className="lead">{page.heroText}</p>
        </div>
        <CakeDesigner ui={ui} />
      </section>
      <SectionBlocks sections={page.sections as PageSection[]} faq={page.faq} />
      <section className="section section--band closing">
        <div className="container closing-row">
          <Link href="/#gift-photo" className="btn btn--primary">{page.ctas[0]?.label ?? "Decorate my photo cake"}</Link>
          <Link href="/pricing/" className="btn btn--secondary">{page.ctas[1]?.label ?? "See gift prices"}</Link>
        </div>
      </section>
    </PageFrame>
  );
}

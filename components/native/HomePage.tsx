import siteConfig from "@/lib/site-config.json";
import Link from "next/link";
import homeRaw from "@/content/home.json";
const home = homeRaw as unknown as import("@/lib/content").PageContent;
import type { PageSection } from "@/lib/content";
import { PageFrame, SectionBlocks, chromeConfig, ui } from "@/components/site/Blocks";
import CakeDesigner from "@/components/CakeDesigner";

export default function HomePage() {
  const config = chromeConfig(siteConfig);
  const below = home.sections as PageSection[];
  return (
    <PageFrame config={config} path="/">
      <section className="hero" aria-labelledby="hero-h">
        <div className="container">
          <h1 id="hero-h" className="display">{home.h1}</h1>
          <p className="lead">{home.heroText}</p>
        </div>
        <CakeDesigner ui={ui} />
      </section>
      <SectionBlocks sections={below} faq={home.faq} />
      <section className="section section--band closing">
        <div className="container">
          <Link href="/#cake-canvas" className="btn btn--primary btn--block">{home.ctas[0]?.label}</Link>
        </div>
      </section>
    </PageFrame>
  );
}


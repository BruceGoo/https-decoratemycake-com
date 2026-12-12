import siteConfig from "@/lib/site-config.json";
import Link from "next/link";
import homeRaw from "@/content/home.json";
const home = homeRaw as unknown as import("@/lib/content").PageContent;
import type { PageSection } from "@/lib/content";
import { rich } from "@/components/site/Inline";
import { PageFrame, SectionBlocks, chromeConfig, ui } from "@/components/site/Blocks";
import CakeDesigner from "@/components/CakeDesigner";
import WeekResults from "@/components/site/WeekResults";

export default function HomePage() {
  const config = chromeConfig(siteConfig);
  const below = home.sections as PageSection[];
  const closing = below.find((s) => s.id === "closing");
  return (
    <PageFrame config={config} path="/">
      <section className="hero" aria-labelledby="hero-h">
        <div className="container">
          <h1 id="hero-h" className="display">{home.h1}</h1>
          <p className="lead">{home.heroText}</p>
          <CakeDesigner ui={ui} />
        </div>
      </section>
      <SectionBlocks sections={below.filter((s) => s.id !== "closing")} faq={home.faq} after={{ "free-and-paid": <WeekResults /> }} />
      <section className="section section--band closing" aria-labelledby="closing-h">
        <div className="container">
          {closing ? (
            <>
              <h2 id="closing-h" className="h2">{closing.title}</h2>
              <p className="prose">{rich(closing.body)}</p>
            </>
          ) : null}
          <p className="prose">First time sending one? Read <Link href="/send-a-virtual-birthday-cake/">how to send a virtual birthday cake</Link>.</p>
          <Link href="/#cake-canvas" className="btn btn--primary btn--block">{home.ctas[0]?.label}</Link>
        </div>
      </section>
    </PageFrame>
  );
}


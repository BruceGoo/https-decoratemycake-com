import siteConfig from "@/lib/site-config.json";
import Link from "next/link";
import raw from "@/content/cookies.json";
const page = raw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, chromeConfig } from "@/components/site/Blocks";

// A policy read for one answer: a narrow reading column with the table of cookies set
// as a real table, then the one link into the tool.
export default function CookiesPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/cookies/">
      <article className="section">
        <div className="container">
          <div className="reading">
            <h1 className="display">{page.h1}</h1>
            <p className="lead">{page.heroText}</p>
          </div>
          <div className="reading"><SectionBlocks sections={page.sections} faq={page.faq} /></div>
          <div className="reading closing-inline">
            <Link className="underlined" href="/privacy/">{page.ctas[0]?.label ?? "Read the privacy policy"}</Link>
          </div>
        </div>
      </article>
      <section className="section section--band closing">
        <div className="container">
          <Link href="/#cake-name" className="btn btn--primary btn--block">Decorate a cake</Link>
        </div>
      </section>
    </PageFrame>
  );
}

import siteConfig from "@/lib/site-config.json";
import contentRaw from "@/content/birthday-cake-with-name.json";
const content = contentRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, chromeConfig } from "@/components/site/Blocks";
import { uiStringsFor } from "@/lib/ui-strings";
import CakeDesigner from "@/components/CakeDesigner";

export default function CakeWithNamePage() {
  const config = chromeConfig(siteConfig);
  // The decorator comes first on this page; the rest of the approved sections follow it.
  const [decorator, ...rest] = content.sections;
  return (
    <PageFrame config={config} path="/birthday-cake-with-name/">
      <section className="section section--band" aria-labelledby="name-cake-h">
        <div className="container">
          <h1 id="name-cake-h" className="display">{content.h1}</h1>
          <p className="lead">{content.heroText}</p>
          <p className="hero-actions">
            {content.ctas.map((c) => <a key={c.href} href={c.href} className="btn btn--secondary">{c.label}</a>)}
          </p>
        </div>
      </section>
      <section id={decorator.id} className="section" aria-labelledby={`${decorator.id}-h`}>
        <div className="container">
          <h2 id={`${decorator.id}-h`} className="h2">{decorator.title}</h2>
          <p className="prose">{decorator.body}</p>
          <div id="decorate-cake"><CakeDesigner ui={uiStringsFor()} preset="name" /></div>
        </div>
      </section>
      <SectionBlocks sections={rest} faq={content.faq} />
    </PageFrame>
  );
}

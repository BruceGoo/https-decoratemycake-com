import siteConfig from "@/lib/site-config.json";
import termsRaw from "@/content/terms.json";
const terms = termsRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, BackToTool, chromeConfig } from "@/components/site/Blocks";

export default function TermsPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/terms/">
      <article className="section">
        <div className="container">
          <div className="span-8 legal-head">
            <h1 className="display">{terms.h1}</h1>
            <p className="lead">{terms.heroText}</p>
          </div>
          <div className="span-8"><SectionBlocks sections={terms.sections} /></div>
        </div>
      </article>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

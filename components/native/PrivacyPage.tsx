import siteConfig from "@/lib/site-config.json";
import privacyRaw from "@/content/privacy.json";
const privacy = privacyRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, BackToTool, chromeConfig } from "@/components/site/Blocks";

export default function PrivacyPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/privacy/">
      <article className="section">
        <div className="container">
          <div className="span-8 legal-head">
            <h1 className="display">{privacy.h1}</h1>
            <p className="lead">{privacy.heroText}</p>
          </div>
          <div className="span-8"><SectionBlocks sections={privacy.sections} /></div>
        </div>
      </article>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

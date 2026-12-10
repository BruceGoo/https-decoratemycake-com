import siteConfig from "@/lib/site-config.json";
import refundRaw from "@/content/refund-policy.json";
const refund = refundRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, BackToTool, chromeConfig } from "@/components/site/Blocks";

export default function RefundPolicyPage() {
  const config = chromeConfig(siteConfig);
  return (
    <PageFrame config={config} path="/refund-policy/">
      <article className="section">
        <div className="container">
          <div className="span-8 legal-head">
            <h1 className="display">{refund.h1}</h1>
            <p className="lead">{refund.heroText}</p>
          </div>
          <div className="span-8">
            <SectionBlocks sections={refund.sections} />
            <p className="prose related-link">Related: the free <a href="/birthday-cake-with-name/">birthday cake with a name</a> page explains what is free and what the paid gift options add.</p>
          </div>
        </div>
      </article>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

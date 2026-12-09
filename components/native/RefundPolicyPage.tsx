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
          <div className="span-8"><SectionBlocks sections={refund.sections} /></div>
        </div>
      </article>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

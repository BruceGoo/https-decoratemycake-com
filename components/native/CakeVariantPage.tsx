"use client";

import { useEffect } from "react";
import Link from "next/link";

import type { NativeRouteProps } from "./registry";
import { PageFrame, SectionBlocks, BackToTool, chromeConfig, ui } from "@/components/site/Blocks";
import { rich } from "@/components/site/Inline";
import CakeDesigner from "@/components/CakeDesigner";

// A tool-variant page (cake with a name, cake with a photo): the homepage's
// own designer at the top, unchanged, then short content and the FAQ, then the
// hub, the sibling page and the sending guide.
export default function CakeVariantPage({ route, content, config }: NativeRouteProps) {
  const chrome = chromeConfig(config);
  const focusName = route.path === "/birthday-cake-with-name/";
  const siblingHref = focusName ? "/birthday-cake-with-photo/" : "/birthday-cake-with-name/";
  const siblingLabel = focusName ? "Birthday cake with photo" : "Birthday cake with name";
  const siblingHeading = focusName ? "Design a cake online free with photo" : "Design a cake online free with name";

  useEffect(() => {
    if (!focusName) return;
    document.getElementById("cake-name")?.focus();
  }, [focusName]);

  return (
    <PageFrame config={chrome} path={route.path}>
      <section className="hero" aria-labelledby="variant-h">
        <div className="container">
          <h1 id="variant-h" className="display">{content.h1}</h1>
          <p className="lead">{rich(content.heroText)}</p>
          <CakeDesigner ui={ui} />
        </div>
      </section>
      <SectionBlocks sections={content.sections} faq={content.faq} />
      <section className="section" aria-labelledby="variant-more-h">
        <div className="container">
          <h2 id="variant-more-h" className="h2">Keep going</h2>
          <ul className="point-list">
            <li><strong>Decorate a cake</strong><span>Make the cake on the homepage: free, no sign-up. <Link href="/#cake-canvas">Start decorating</Link>.</span></li>
            <li><strong>{siblingHeading}</strong><span>The same tool with {focusName ? "their photo on top" : "their name in icing"}. <Link href={siblingHref}>{siblingLabel}</Link>.</span></li>
            <li><strong>How to send it</strong><span>Copy the gift link and share it by chat or email. <Link href="/send-a-virtual-birthday-cake/">Send a virtual birthday cake</Link>.</span></li>
          </ul>
        </div>
      </section>
      <BackToTool verb="Decorate a cake" />
    </PageFrame>
  );
}

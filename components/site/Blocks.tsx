import type { ReactNode } from "react";
import Link from "next/link";
import type { PageContent, PageSection } from "@/lib/content";
import { SiteHeader, SiteFooter, type SiteChromeConfig } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { AccountArea } from "@/components/AccountArea";
import { rich } from "@/components/site/Inline";

export const ui = uiStringsFor("en");

// Renders the page's approved sections in their array order. Each page places
// them in its own composition; nothing here picks a section by id.
// Jump anchors the page drafts froze for these sections; each points at the section that covers it.
const SECTION_ANCHORS: Record<string, string[]> = {
  "send-steps": ["how-to-send"],
  "how-to-light": ["how-it-works"],
  "light-candles": ["make-yours"],
};

export function SectionBlocks({ sections, faq, after }: { sections: PageSection[]; faq?: PageContent["faq"]; after?: Record<string, ReactNode> }) {
  return (
    <>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="section prose-block" aria-labelledby={`${s.id}-h`}>
          {(SECTION_ANCHORS[s.id] ?? []).map((a) => <span key={a} id={a} />)}
          <h2 id={`${s.id}-h`} className="h2">{s.title}</h2>
          <p className="prose">{rich(s.body)}</p>
          {s.items ? (
            <ul className="point-list">
              {s.items.map((it) => (
                <li key={it.title}><strong>{it.title}</strong><span>{rich(it.body)}</span></li>
              ))}
            </ul>
          ) : null}
          {s.steps ? (
            <ol className="step-list">
              {s.steps.map((st) => (<li key={st.title}><strong>{st.title}</strong><span>{rich(st.body)}</span></li>))}
            </ol>
          ) : null}
          {s.table ? (
            <div className="table-wrap">
              {s.table.lastCheckedAt ? <p className="small"><time dateTime={s.table.lastCheckedAt}>{s.table.lastCheckedAt}</time></p> : null}
              <table className="data">
                {s.table.caption ? <caption>{s.table.caption}</caption> : null}
                <thead><tr>{s.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>
                  {s.table.rows.map((r) => (<tr key={r.cells[0]}>{r.cells.map((c, i) => (i === 0 ? <th scope="row" key={i}>{c}</th> : <td key={i}>{rich(c)}</td>))}</tr>))}
                </tbody>
              </table>
            </div>
          ) : null}
          {s.image ? <figure className="figure"><img src={s.image.src} alt={s.image.alt} loading="lazy" />{s.image.caption ? <figcaption>{s.image.caption}</figcaption> : null}</figure> : null}
          {after?.[s.id] ?? null}
        </section>
      ))}
      {faq?.length ? (
        <section className="section faq" aria-labelledby="faq-h">
          <h2 id="faq-h" className="h2">{ui.faqTitle}</h2>
          {faq.map((f) => (
            <details key={f.question}><summary>{f.question}</summary><p>{rich(f.answer)}</p></details>
          ))}
        </section>
      ) : null}
    </>
  );
}

export function PageFrame({ config, path, children }: { config: SiteChromeConfig; path: string; children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">{ui.skipToContent}</a>
      <SiteHeader config={config} ui={ui} activePath={path} accountArea={<AccountArea />} accountAreaList={<AccountArea layout="list" />} />
      <main id="main" tabIndex={-1}>{children}</main>
      <SiteFooter config={config} ui={ui} />
    </>
  );
}

export function BackToTool({ verb }: { verb: string }) {
  return (
    <section className="section section--band closing">
      <div className="container">
        <Link href="/#decorate-cake" className="btn btn--primary btn--block">{verb}</Link>
      </div>
    </section>
  );
}

/** The chrome config from lib/site-config.json, shaped for SiteHeader/SiteFooter. */
export function chromeConfig(siteConfig: {
  brandName: string; brandLogo?: string | null; nav: { label: string; href: string }[];
  footerGroups?: { title: string; links: { label: string; href: string }[] }[]; footerNote?: string | null;
}): SiteChromeConfig {
  return { ...siteConfig, footerGroups: siteConfig.footerGroups ?? [], footerNote: siteConfig.footerNote ?? undefined };
}

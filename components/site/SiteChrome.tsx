"use client";

// The site's shared header and footer. Both read lib/site-config.json (nav, brand logo,
// footer groups, footer note); this client component receives them as props from the page
// so no client file imports the config itself.

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { uiStringsFor } from "@/lib/ui-strings";
import SiteEvents from "@/components/SiteEvents";

export type SiteChromeConfig = {
  brandName: string;
  brandLogo?: string | null;
  nav: { label: string; href: string }[];
  footerGroups: { title: string; links: { label: string; href: string }[] }[];
  footerNote?: string;
  homeCta?: { label: string; href: string };
};
type Props = { config: SiteChromeConfig; ui: ReturnType<typeof uiStringsFor>; activePath?: string };
type HeaderProps = Props & { currentPath?: string; accountArea?: React.ReactNode };

export function SiteHeader({ config, ui, currentPath, accountArea }: HeaderProps) {
  const pathname = usePathname() || "/";
  const activePath = currentPath || pathname;
  const [open, setOpen] = useState(false);
  const isCurrent = (href: string) => (href === "/" ? activePath === "/" : activePath === href || activePath.startsWith(href)) || undefined;
  return (
    <header className="site-header">
      <div className="container">
        <Link href="/" className="brand" aria-label={ui.brandHome}>
          {config.brandLogo ? <img src={config.brandLogo} alt="" width={36} height={36} /> : null}
          <span>{config.brandName}</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {config.nav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isCurrent(item.href)}>{item.label}</Link>
          ))}
          {config.homeCta ? <Link href={config.homeCta.href} className="btn btn--primary" >{config.homeCta.label}</Link> : null}
          {accountArea}
        </nav>
        <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="phone-nav" onClick={() => setOpen((v) => !v)}>
          {open ? ui.closeMenu : ui.openMenu}
        </button>
      </div>
      <div id="phone-nav" className="phone-nav" data-open={open}>
        {config.nav.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isCurrent(item.href)} onClick={() => setOpen(false)}>{item.label}</Link>
        ))}
        {config.homeCta ? <Link href={config.homeCta.href} className="btn btn--primary" onClick={() => setOpen(false)}>{config.homeCta.label}</Link> : null}
        {open && accountArea ? <div className="account-area">{accountArea}</div> : null}
      </div>
    </header>
  );
}

export function SiteFooter({ config, ui }: Props) {
  void ui;
  return (
    <>
    <SiteEvents />
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid" style={{ ["--groups" as string]: String(config.footerGroups.length) }}>
          <div>
            <div className="brand" style={{ color: "var(--surface)" }}>
              {config.brandLogo ? <img src={config.brandLogo} alt="" width={36} height={36} /> : null}
              <span>{config.brandName}</span>
            </div>
            <p className="small" style={{ marginTop: "var(--space-3)", maxWidth: "36ch", color: "#f3dcdc" }}>
              {config.footerNote || ""}
            </p>
          </div>
          {config.footerGroups.map((group) => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer-small">
          <span>© {new Date().getFullYear()} {config.brandName}</span>
          <span>Made with ShipSite</span>
        </div>
      </div>
    </footer>
    </>
  );
}

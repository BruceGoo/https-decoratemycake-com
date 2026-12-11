import type { ReactNode } from "react";
import Link from "next/link";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/**
 * The approved copy writes its links in inline markdown ("[refund policy](/refund-policy/)").
 * Renders those words as real links: internal paths through next/link, other addresses as
 * plain anchors. Every other character is returned exactly as written.
 */
export function rich(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const label = m[1];
    const href = m[2];
    out.push(
      href.startsWith("/") ? (
        <Link key={`${at}-${href}`} href={href}>{label}</Link>
      ) : (
        <a key={`${at}-${href}`} href={href} rel="noopener noreferrer">{label}</a>
      ),
    );
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

import type { ReactNode } from "react";

/**
 * Approved prose may carry a markdown link, [words](/path/). A path the site has becomes that link; any other is
 * rendered as its words, so no sentence ever points at a route that does not exist.
 */
export function inlineLinks(text: string, knownRoutes: Set<string>): ReactNode {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(knownRoutes.has(m[2]) || knownRoutes.has(m[2].replace(/\/$/, "")) ? <a key={i++} href={m[2]}>{m[1]}</a> : m[1]);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.length === 1 ? out[0] : out;
}

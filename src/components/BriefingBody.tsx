import Link from "next/link";
import type { ReactNode } from "react";

const PATH_RE =
  /(\/(?:research-library\/[a-z0-9-]+|tools\/[a-z0-9-]+|opec-supply-risk|eia-weekly|chartbook|watchlist|company-intelligence|crude-oil-prices))/g;

/** Turn plain-text site paths in briefing copy into real in-app links. */
export default function BriefingBody({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(PATH_RE.source, "g");
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const href = match[1];
    nodes.push(
      <Link key={`${href}-${match.index}`} href={href} className="font-semibold text-gold-400 underline hover:text-gold-300">
        {href}
      </Link>,
    );
    last = match.index + href.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <p className="mt-1.5 text-sm leading-relaxed text-steel-200">{nodes}</p>;
}

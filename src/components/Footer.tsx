import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import {
  SITE,
  NAV_MAIN,
  NAV_FOOTER_LEGAL,
  NAV_FOOTER_COMPANY,
  FINANCIAL_DISCLAIMER_SHORT,
  DATA_DISCLAIMER_SHORT,
} from "@/lib/site";

export default function Footer() {
  return (
    <footer className="no-print mt-16 border-t border-ink-700 bg-ink-900">
      <div className="container-site py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandMark className="h-32 w-auto" sizes="160px" />
            <p className="mt-3 max-w-md text-sm text-steel-500">{SITE.tagline}.</p>
            <div className="mt-4">
              <GooglePreferredSource location="footer" compact />
            </div>
            <div className="mt-4 max-w-md rounded border border-brass/40 bg-surface-1 p-3.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-brass">
                Institutional B2B Sponsorship &amp; Cursor MCP
              </p>
              <p className="mt-1 text-xs leading-relaxed text-steel-400">
                Book category-exclusive desk placements online via Stripe ($100/month, cancel anytime) or connect our live MCP data server to Cursor IDE.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-3 font-mono text-[11px]">
                <Link href="/advertise" className="font-semibold text-gold-400 underline hover:text-gold-300">
                  Sponsor Desk →
                </Link>
                <Link href="/media-kit" className="text-steel-300 underline hover:text-white">
                  Media Kit (PDF)
                </Link>
                <Link href="/developers" className="text-steel-300 underline hover:text-white">
                  Add to Cursor →
                </Link>
              </div>
            </div>
            <p className="mt-4 max-w-md text-xs leading-relaxed text-steel-500">
              {FINANCIAL_DISCLAIMER_SHORT}
            </p>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-steel-500">
              {DATA_DISCLAIMER_SHORT}
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-steel-500">
              Intelligence
            </h2>
            <ul className="mt-3 space-y-2">
              {NAV_MAIN.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-steel-400 hover:text-gold-400">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-steel-500">
              Company
            </h2>
            <ul className="mt-3 space-y-2">
              {NAV_FOOTER_COMPANY.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-steel-400 hover:text-gold-400">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={SITE.xProfile}
                  className="text-sm text-steel-400 hover:text-gold-400"
                  rel="me noopener noreferrer"
                >
                  X (@thecrudeoracle)
                </a>
              </li>
              <li>
                <a
                  href={SITE.googlePreferredSourceUrl}
                  className="text-sm text-gold-400 hover:text-gold-300"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Preferred Source
                </a>
              </li>
            </ul>
            <h2 className="mt-6 text-xs font-semibold uppercase tracking-widest text-steel-500">
              Legal
            </h2>
            <ul className="mt-3 space-y-2">
              {NAV_FOOTER_LEGAL.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-steel-400 hover:text-gold-400">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-ink-700 pt-6 text-xs text-steel-500">
          <p>
            © {new Date().getFullYear()} {SITE.name} · {SITE.domain} · Not financial advice.
            Capital at risk. Data may be delayed or indicative.
          </p>
        </div>
      </div>
    </footer>
  );
}

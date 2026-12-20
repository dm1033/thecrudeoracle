import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";

export const metadata: Metadata = pageMeta(
  "Beta read API for public oil modules",
  "Token-authenticated read API for the nine live public modules. No paid quota. Alert delivery is not live.",
  "/beta"
);

export default function BetaApiPage() {
  return (
    <>
      <PageHeader
        eyebrow="Open beta · no paid quota"
        title="Beta read API"
        intro="A token-authenticated read of the nine live modules' existing public outputs. The website stays open access. This beta has no paid quota, no checkout, and no spreadsheet add-in."
      />
      <div className="container-site space-y-8 py-10">
        <section className="card max-w-3xl text-sm leading-relaxed text-steel-300">
          <h2 className="text-base font-semibold text-white">Auth</h2>
          <p className="mt-2">
            Send <code className="font-mono text-gold-400">Authorization: Bearer &lt;token&gt;</code>. The token is the
            server&apos;s <code className="font-mono text-gold-400">BETA_API_TOKEN</code>. If that variable is unset, every
            route answers 503 and returns no figures. A wrong token answers 401. There is no paid quota product and no
            per-seat price.
          </p>
          <h2 className="mt-6 text-base font-semibold text-white">Routes</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <code className="font-mono text-xs">GET /api/beta/modules</code> — the nine live modules (1, 3, 5, 7, 8, 9, 10, 11, 12).
            </li>
            <li>
              <code className="font-mono text-xs">GET /api/beta/modules/&lt;id&gt;</code> — that module&apos;s current public output, with source and date. A failed read is blank.
            </li>
            <li>
              <code className="font-mono text-xs">GET /api/beta/alerts</code> and <code className="font-mono text-xs">POST /api/beta/alerts</code> — store an alert for a new EIA WPSR week, or for a positioning or What Changed z-score beyond 2σ.
            </li>
          </ul>
          <p className="mt-3">
            POST body: <code className="font-mono text-xs">{`{ "condition": "eia_wpsr_release" }`}</code> or{" "}
            <code className="font-mono text-xs">{`{ "condition": "zscore_beyond_2sigma", "series": "positioning" }`}</code>.{" "}
            <code className="font-mono text-xs">series</code> may also be <code className="font-mono text-xs">what_changed</code>. An optional{" "}
            <code className="font-mono text-xs">webhook_url</code> must be https. It is stored and not called.
          </p>
          <h2 className="mt-6 text-base font-semibold text-white">Delivery</h2>
          <p className="mt-2">
            Subscriptions are stored on the server. Slack and email are not sent. A z-score check compares the series
            the desk already stores and says so with the comparison date. It is not a live price trigger. CSV and PNG
            exports on the module pages are unchanged.
          </p>
          <p className="mt-3">
            Modules 2, 4 and 6 are July 2026 methodology templates and are not in this API. See{" "}
            <Link href="/tools" className="text-gold-400 underline">
              the toolkit
            </Link>{" "}
            and{" "}
            <Link href="/about" className="text-gold-400 underline">
              about
            </Link>
            .
          </p>
        </section>
        <DisclaimerBlock />
      </div>
    </>
  );
}

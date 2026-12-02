"use client";

import { track } from "@vercel/analytics";
import { useId } from "react";
import { SITE } from "@/lib/site";

const PREFERRED_BTN_ATTR: Record<string, string> = {
  "google-add-preferred-source-btn": "",
};

/**
 * Google Preferred Sources widget + direct deeplink CTA.
 *
 * Includes both:
 *  1. Google's official Preferred Sources container (`[google-add-preferred-source-btn]`),
 *     hydrated by `https://news.google.com/swg/js/v1/publisher.js`.
 *  2. The official Google Source Preferences deeplink
 *     (`https://www.google.com/preferences/source?q=thecrudeoracle.com`) so readers can
 *     pin The Crude Oracle in Google Search Top Stories, AI Overviews and AI Mode even
 *     when third-party scripts are blocked.
 */
export default function GooglePreferredSource({
  location,
  compact = false,
}: {
  location: string;
  compact?: boolean;
}) {
  const headingId = useId();

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <a
          href={SITE.googlePreferredSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            track("preferred_source_click", {
              location,
              href: SITE.googlePreferredSourceUrl,
            })
          }
          className="inline-flex items-center gap-2 rounded border border-gold-600/50 bg-ink-850 px-3 py-1.5 text-xs font-semibold text-gold-400 transition-colors hover:border-gold-400 hover:text-white"
        >
          <span aria-hidden className="text-gold-500">★</span>
          <span>Add as a preferred source on Google</span>
        </a>
        <div {...PREFERRED_BTN_ATTR} data-theme="dark" data-lang="en" />
      </div>
    );
  }

  return (
    <section
      className="rounded-lg border border-gold-600/40 bg-ink-900 p-6 sm:p-8"
      aria-labelledby={headingId}
    >
      <p className="eyebrow">Google Search &amp; AI Overviews · Preferred Source</p>
      <h2 id={headingId} className="h2 mt-1">
        Add The Crude Oracle as a preferred source on Google
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-steel-400">
        Select {SITE.name} in Google&apos;s source preferences so our daily Brent and WTI crude oil
        price notes, weekly EIA stock reports and oil market analysis surface more often in your
        Google Search Top Stories and carry a <strong className="text-steel-200">Preferred</strong>{" "}
        badge in Google AI Overviews and AI Mode.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <a
          href={SITE.googlePreferredSourceUrl}
          className="btn-primary inline-flex items-center gap-2"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            track("preferred_source_click", {
              location,
              href: SITE.googlePreferredSourceUrl,
            })
          }
        >
          <span aria-hidden>★</span>
          <span>Add as a preferred source on Google</span>
        </a>
        <div {...PREFERRED_BTN_ATTR} data-theme="dark" data-lang="en" />
      </div>
      <p className="mt-3 text-xs text-steel-500">
        Google source preferences:{" "}
        <a
          href={SITE.googlePreferredSourceUrl}
          className="text-gold-400 underline"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            track("preferred_source_click", {
              location: `${location}_text_link`,
              href: SITE.googlePreferredSourceUrl,
            })
          }
        >
          {SITE.googlePreferredSourceUrl}
        </a>
      </p>
    </section>
  );
}

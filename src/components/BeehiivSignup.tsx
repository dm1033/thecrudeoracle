"use client";

import { track } from "@vercel/analytics";
import { useId } from "react";
import NewsletterSignup from "@/components/NewsletterSignup";
import { BRANDED_NEWSLETTER_URL } from "@/lib/newsletter";

/**
 * Branded institutional morning-note signup block with direct audience
 * role/sector segmentation and branded portal fallback link.
 */
export default function BeehiivSignup({ location }: { location: string }) {
  const headingId = useId();
  return (
    <div aria-labelledby={headingId} className="space-y-3">
      <NewsletterSignup />
      <p className="px-1 text-xs text-steel-500">
        Direct web portal:{" "}
        <a
          href={BRANDED_NEWSLETTER_URL}
          className="text-gold-400 underline"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("newsletter_signup_click", { location, href: BRANDED_NEWSLETTER_URL })}
        >
          {BRANDED_NEWSLETTER_URL}
        </a>
      </p>
    </div>
  );
}

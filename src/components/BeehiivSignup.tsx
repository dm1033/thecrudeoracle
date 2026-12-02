"use client";

import NewsletterSignup from "@/components/NewsletterSignup";

/**
 * Client-safe newsletter signup block for client/shared views (such as DailyNoteView).
 */
export default function BeehiivSignup({ location }: { location: string }) {
  return (
    <NewsletterSignup
      configured={false}
      location={location}
      eyebrow="Newsletter"
      heading="Get the weekday morning oil brief"
      body="The Daily Bottom Line delivers official EIA spot prints, WPSR stock forensics, CFTC/ICE positioning, and UKCS updates on trading days. Information only — not financial advice."
    />
  );
}

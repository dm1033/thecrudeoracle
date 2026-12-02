import NewsletterSignup from "@/components/NewsletterSignup";
import { newsletterFormReady } from "@/lib/newsletter";

/**
 * Contextual newsletter capture block used across landing pages, basin hubs,
 * and research dossiers. Passes bespoke page-matched `heading` and `body`
 * directly into the unified 1-step -> 2-step `NewsletterSignup` component.
 */
export default function SubscribeCTA({
  heading = "Receive the Weekday Morning Oil Brief & Monthly Chartbook",
  body = "Official EIA spot & WPSR forensics, Dual CFTC + ICE COT Z-scores, JODI 11-economy stocks, and UK NSTA field updates — 100% open-access. Information only, not financial advice.",
  location = "subscribe_cta",
}: {
  heading?: string;
  body?: string;
  location?: string;
}) {
  return (
    <NewsletterSignup
      configured={newsletterFormReady()}
      location={location}
      eyebrow="100% Open Institutional Access · Morning Brief"
      heading={heading}
      body={body}
      buttonLabel="Get the Morning Brief →"
    />
  );
}

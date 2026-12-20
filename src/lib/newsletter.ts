export type NewsletterConfig =
  | { provider: "beehiiv"; apiKey: string; publicationId: string }
  | { provider: "buttondown"; apiKey: string }
  | { provider: "unconfigured" };

/**
 * Public Beehiiv subscribe page for The Daily Bottom Line.
 * Default is the live Beehiiv host. Override with NEXT_PUBLIC_NEWSLETTER_URL
 * if a custom domain such as briefing.thecrudeoracle.com is set up later.
 */
export const BRANDED_NEWSLETTER_URL =
  process.env.NEXT_PUBLIC_NEWSLETTER_URL?.trim() || "https://thes-newsletter-dc1bd0.beehiiv.com/subscribe";

/** Kept as an alias so existing components and tests continue to import cleanly. */
export const BEEHIIV_PUBLIC_URL = BRANDED_NEWSLETTER_URL;

export const INSTITUTIONAL_ROLES = [
  "Investment Bank / Sell-Side Research",
  "Hedge Fund / CTA / Macro Pod",
  "Long-Only Asset Manager / Family Office",
  "Physical Commodity Trader / Producer / Refiner",
  "Financial & Energy Media / Journalist",
  "Policy / Regulator / Independent Researcher",
] as const;

export const COVERAGE_FOCUS_OPTIONS = [
  "Global Crude Benchmarks & Spreads (Brent / WTI / Dubai)",
  "Dual CFTC & ICE COT Positioning",
  "UKCS / North Sea Fiscal & Listed Equities",
  "Global Inventories (EIA WPSR, SPR & JODI)",
  "LNG, European Gas & Tanker Freight",
] as const;

export interface SubscriberSegmentation {
  institutionType?: string;
  coverageFocus?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  const email = value.trim();
  return email.length <= 320 && EMAIL.test(email);
}

function real(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "replace_me") return null;
  return trimmed;
}

/**
 * Which list provider to call. Unset, blank, or placeholder keys stay
 * unconfigured so the form can ship before an account exists.
 */
export function newsletterConfig(env: Record<string, string | undefined> = process.env): NewsletterConfig {
  const provider = (env.NEWSLETTER_PROVIDER ?? "").trim().toLowerCase();
  if (provider === "beehiiv") {
    const apiKey = real(env.BEEHIIV_API_KEY);
    const publicationId = real(env.BEEHIIV_PUBLICATION_ID);
    if (apiKey && publicationId) return { provider: "beehiiv", apiKey, publicationId };
  }
  if (provider === "buttondown") {
    const apiKey = real(env.BUTTONDOWN_API_KEY);
    if (apiKey) return { provider: "buttondown", apiKey };
  }
  return { provider: "unconfigured" };
}

/** True only when the beehiiv list can accept an address. Missing key or publication id is false. */
export function beehiivReady(env: Record<string, string | undefined> = process.env): boolean {
  return newsletterConfig(env).provider === "beehiiv";
}

/** True when the on-site form has a provider. Otherwise the box links out and does not submit. */
export function newsletterFormReady(env: Record<string, string | undefined> = process.env): boolean {
  return newsletterConfig(env).provider !== "unconfigured";
}

export interface SubscribeResult {
  ok: boolean;
  status: "subscribed" | "unconfigured" | "rejected";
}

/** Sends one address (plus optional institutional role/focus segmentation) to the configured provider. Never throws. */
export async function subscribeEmail(
  email: string,
  env: Record<string, string | undefined> = process.env,
  segmentation?: SubscriberSegmentation
): Promise<SubscribeResult> {
  const config = newsletterConfig(env);
  if (config.provider === "unconfigured") return { ok: true, status: "unconfigured" };

  const customFields = [
    segmentation?.institutionType
      ? { name: "institution_type", value: segmentation.institutionType.slice(0, 120) }
      : null,
    segmentation?.coverageFocus
      ? { name: "coverage_focus", value: segmentation.coverageFocus.slice(0, 120) }
      : null,
  ].filter(Boolean);

  try {
    if (config.provider === "beehiiv") {
      const res = await fetch(`https://api.beehiiv.com/v2/publications/${config.publicationId}/subscriptions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          reactivate_existing: true,
          send_welcome_email: true,
          utm_source: "thecrudeoracle",
          ...(customFields.length > 0 ? { custom_fields: customFields } : {}),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(4_000),
      });
      if (res.ok || res.status === 409) return { ok: true, status: "subscribed" };
      return { ok: false, status: "rejected" };
    }

    const metadata: Record<string, string> = {};
    if (segmentation?.institutionType) metadata.institution_type = segmentation.institutionType.slice(0, 120);
    if (segmentation?.coverageFocus) metadata.coverage_focus = segmentation.coverageFocus.slice(0, 120);

    const res = await fetch("https://api.buttondown.com/v1/subscribers", {
      method: "POST",
      headers: {
        Authorization: `Token ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email_address: email,
        tags: ["daily-bottom-line"],
        ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (res.ok || res.status === 409) return { ok: true, status: "subscribed" };
    return { ok: false, status: "rejected" };
  } catch {
    return { ok: false, status: "rejected" };
  }
}

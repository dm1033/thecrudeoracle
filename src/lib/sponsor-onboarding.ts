import { isValidEmail } from "@/lib/newsletter";
import { SPONSOR_SLOTS, type SponsorSlot } from "@/lib/sponsor-slots";
import { sponsorEnquiryAccessKey } from "@/lib/sponsor-enquiry";
import { addOneCalendarMonthUtc } from "@/lib/stripe-sponsor-webhook";

export interface SponsorOnboardingSubmission {
  slotId: string;
  sponsorName: string;
  sponsorHref: string;
  tagline: string;
  ctaLabel: string;
  contactName: string;
  contactEmail: string;
  stripeSessionId: string;
  logoUrl: string;
  complianceConfirmed: boolean;
}

const BANNED_PLACEHOLDER_RE = /api placeholder|\bplaceholder\b|\(sample\b|\bSMPL-[A-Z0-9]+/i;
const BANNED_RETAIL_PROMO_RE = /guaranteed\s+(profit|return)|crypto\s+presale|binary\s+option|retail\s+cfd/i;

function cleanText(val: unknown, max: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, max);
}

function isHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseSponsorOnboarding(
  input: unknown,
  slots: readonly SponsorSlot[] = SPONSOR_SLOTS,
): { ok: true; value: SponsorOnboardingSubmission } | { ok: false; error: string } {
  const rec = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const slotId = cleanText(rec.slotId, 80);
  const sponsorName = cleanText(rec.sponsorName, 80);
  const sponsorHref = cleanText(rec.sponsorHref, 500);
  const tagline = cleanText(rec.tagline, 160);
  const ctaLabel = cleanText(rec.ctaLabel, 40) || "Visit Partner →";
  const contactName = cleanText(rec.contactName, 120);
  const contactEmail = cleanText(rec.contactEmail, 320);
  const stripeSessionId = cleanText(rec.stripeSessionId, 160);
  const logoUrl = cleanText(rec.logoUrl, 500);
  const complianceConfirmed = rec.complianceConfirmed === true;

  if (!slots.some((s) => s.id === slotId)) {
    return { ok: false, error: "Please choose a valid sponsorship placement." };
  }
  if (sponsorName.length < 2) {
    return { ok: false, error: "Sponsor display name is required (2–80 characters)." };
  }
  if (!isHttpsUrl(sponsorHref)) {
    return { ok: false, error: "Destination URL must start with https://." };
  }
  if (tagline.length < 10) {
    return { ok: false, error: "Placement tagline must be between 10 and 160 characters." };
  }
  if (logoUrl && !isHttpsUrl(logoUrl)) {
    return { ok: false, error: "Optional logo/brand-kit URL must start with https://." };
  }
  if (contactName.length < 2) {
    return { ok: false, error: "Contact name is required." };
  }
  if (!isValidEmail(contactEmail)) {
    return { ok: false, error: "A valid contact email is required." };
  }
  if (!complianceConfirmed) {
    return {
      ok: false,
      error: "Please confirm B2B institutional alignment and editorial firewall compliance.",
    };
  }

  const combined = `${sponsorName} ${tagline} ${ctaLabel}`;
  if (BANNED_PLACEHOLDER_RE.test(combined)) {
    return { ok: false, error: "Please enter your real brand copy (placeholder tokens are not permitted)." };
  }
  if (BANNED_RETAIL_PROMO_RE.test(combined)) {
    return {
      ok: false,
      error: "Retail CFDs, binary options, unverified crypto tokens, and guaranteed-return promotions are declined.",
    };
  }

  return {
    ok: true,
    value: {
      slotId,
      sponsorName,
      sponsorHref,
      tagline,
      ctaLabel,
      contactName,
      contactEmail,
      stripeSessionId,
      logoUrl,
      complianceConfirmed,
    },
  };
}

export function sponsorOnboardingMailto(
  value: SponsorOnboardingSubmission,
  contactEmail: string,
  slots: readonly SponsorSlot[] = SPONSOR_SLOTS,
): string {
  const slot = slots.find((s) => s.id === value.slotId);
  const slotName = slot?.name ?? value.slotId;
  const subject = `[Sponsor Creative Onboarding] ${value.sponsorName} — ${slotName}`;
  const body = [
    `Booked Placement: ${slotName} (${value.slotId})`,
    `Surface: ${slot?.placement ?? "—"}`,
    `Stripe Reference / Session: ${value.stripeSessionId || "Self-Serve / Pending"}`,
    "",
    `Sponsor Display Name: ${value.sponsorName}`,
    `Destination HTTPS URL: ${value.sponsorHref}`,
    `Tagline (120-160c): ${value.tagline}`,
    `CTA Button Label: ${value.ctaLabel}`,
    `Logo / Brand Kit URL: ${value.logoUrl || "—"}`,
    "",
    `Contact Name: ${value.contactName}`,
    `Contact Email: ${value.contactEmail}`,
    `Institutional B2B & FSMA Firewall Confirmed: Yes`,
  ].join("\n");
  return `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export async function deliverSponsorOnboarding(
  value: SponsorOnboardingSubmission,
  env: Record<string, string | undefined> = process.env,
  contactEmail = "intelligence@thecrudeoracle.com",
  fetchImpl: FetchLike = fetch,
  slots: readonly SponsorSlot[] = SPONSOR_SLOTS,
): Promise<{ delivery: "sent"; automatedPrDispatched: boolean } | { delivery: "mailto"; href: string }> {
  const href = sponsorOnboardingMailto(value, contactEmail, slots);
  const slot = slots.find((s) => s.id === value.slotId);
  const slotName = slot?.name ?? value.slotId;

  let web3Delivered = false;
  let automatedPrDispatched = false;

  const accessKey = sponsorEnquiryAccessKey(env);
  if (accessKey) {
    try {
      const res = await fetchImpl("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        signal: AbortSignal.timeout(4_000),
        body: JSON.stringify({
          access_key: accessKey,
          subject: `[Sponsor Creative Onboarding] ${value.sponsorName} — ${slotName}`,
          from_name: value.contactName,
          email: value.contactEmail,
          slot: `${slotName} (${value.slotId})`,
          sponsor_name: value.sponsorName,
          sponsor_url: value.sponsorHref,
          tagline: value.tagline,
          cta_label: value.ctaLabel,
          logo_url: value.logoUrl,
          stripe_session_id: value.stripeSessionId,
        }),
      });
      if (res.ok) {
        const payload = (await res.json().catch(() => null)) as { success?: boolean } | null;
        if (payload?.success !== false) web3Delivered = true;
      }
    } catch {
      web3Delivered = false;
    }
  }

  // Dispatch non-PII public creative fields to GitHub Actions fulfillment workflow if configured
  const ghToken = env.GITHUB_DISPATCH_TOKEN?.trim();
  const repo = env.GITHUB_REPOSITORY?.trim() || "dm1033/thecrudeoracle";
  if (ghToken && ghToken !== "replace_me") {
    try {
      const startsAt = new Date().toISOString();
      const endsAt = addOneCalendarMonthUtc(startsAt);
      const res = await fetchImpl(`https://api.github.com/repos/${repo}/dispatches`, {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${ghToken}`,
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(5_000),
        body: JSON.stringify({
          event_type: "sponsor_onboarding_submitted",
          client_payload: {
            slotId: value.slotId,
            sponsorName: value.sponsorName,
            sponsorHref: value.sponsorHref,
            tagline: value.tagline,
            ctaLabel: value.ctaLabel,
            startsAt,
            endsAt,
          },
        }),
      });
      automatedPrDispatched = res.ok;
    } catch {
      automatedPrDispatched = false;
    }
  }

  if (web3Delivered || automatedPrDispatched) {
    return { delivery: "sent", automatedPrDispatched };
  }
  return { delivery: "mailto", href };
}

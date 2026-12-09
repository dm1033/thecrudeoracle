import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { adsText } from "@/lib/advertising";
import {
  SPONSOR_SLOTS,
  getActiveSponsor,
  isSlotAvailable,
  sharedSponsorPrice,
  slotArtworkMailto,
  slotCheckout,
  slotCheckoutNote,
  slotClientReferenceId,
} from "@/lib/sponsor-slots";
import {
  parseStripeSponsorEvent,
  verifyStripeSignature,
} from "@/lib/stripe-sponsor-webhook";
import {
  deliverSponsorOnboarding,
  parseSponsorOnboarding,
} from "@/lib/sponsor-onboarding";

const EMAIL = "intelligence@thecrudeoracle.com";
const LIVE_STRIPE_LINK = "https://buy.stripe.com/aFa3cw3vb0LY2lfaFOgYU0b";

describe("sponsor slot checkout & automated lifecycle", () => {
  it("routes all live placements to instant Stripe checkout with client_reference_id attached", () => {
    const published = SPONSOR_SLOTS.find((item) => item.id === "price-board");
    expect(published).toBeDefined();
    expect(published?.price).toBe("$100/month");
    expect(published?.period).toBe("month");
    const checkout = slotCheckout(published!, EMAIL);
    expect(checkout).toEqual({
      href: `${LIVE_STRIPE_LINK}?client_reference_id=price-board`,
      external: true,
    });
    expect(slotCheckoutNote(published!)).toContain(published!.name);
  });

  it("falls back to institutional enquiry mailto when stripePaymentLink is empty or slot is unavailable", () => {
    const base = SPONSOR_SLOTS[0];
    const noLink = slotCheckout({ ...base, stripePaymentLink: "  " }, EMAIL);
    expect(noLink.external).toBe(false);
    expect(noLink.href.startsWith(`mailto:${EMAIL}?subject=`)).toBe(true);
    expect(decodeURIComponent(noLink.href)).toContain(
      "Sponsorship enquiry: Homepage & Benchmark Price Board Partner",
    );

    const booked = slotCheckout({ ...base, available: false }, EMAIL);
    expect(booked.external).toBe(false);
  });

  it("auto-activates and auto-expires activeSponsor based on startsAt and endsAt timestamps", () => {
    const base = SPONSOR_SLOTS[0];
    const slotWithWindow = {
      ...base,
      available: false,
      activeSponsor: {
        name: "Meridian ETRM Cloud",
        href: "https://meridian.example.com",
        tagline: "Sub-second Brent/WTI forward strips and VaR APIs.",
        ctaLabel: "Explore API →",
        startsAt: "2026-12-01T00:00:00.000Z",
        endsAt: "2027-01-01T00:00:00.000Z",
      },
    };

    const during = new Date("2026-12-15T12:00:00.000Z");
    expect(getActiveSponsor(slotWithWindow, during)?.name).toBe("Meridian ETRM Cloud");
    expect(isSlotAvailable(slotWithWindow, during)).toBe(false);
    expect(slotCheckout(slotWithWindow, EMAIL, during).external).toBe(false);

    const afterExpiry = new Date("2027-01-02T00:00:00.000Z");
    expect(getActiveSponsor(slotWithWindow, afterExpiry)).toBeNull();
    expect(isSlotAvailable(slotWithWindow, afterExpiry)).toBe(true);
    expect(slotCheckout(slotWithWindow, EMAIL, afterExpiry).external).toBe(true);
  });

  it("publishes uniform $100/month self-serve checkout across all 7 live placements", () => {
    expect(sharedSponsorPrice()).toBe("$100/month");
    for (const slot of SPONSOR_SLOTS) {
      expect(slot.price).toBe("$100/month");
      expect(slot.priceUsd).toBe(100);
      expect(slot.period).toBe("month");
      expect(slot.stripePaymentLink).toBe(LIVE_STRIPE_LINK);
      expect(slot.available).toBe(true);
    }
  });

  it("keeps only characters Stripe will store on client_reference_id", () => {
    expect(slotClientReferenceId("price-board")).toBe("price-board");
    expect(slotClientReferenceId("North Sea / UK energy!!")).toBe("North-Sea-UK-energy");
    expect(slotClientReferenceId("///")).toBeNull();
    expect(slotClientReferenceId(`ok_${"a".repeat(250)}`)).toHaveLength(200);

    const messy = {
      ...SPONSOR_SLOTS[0],
      id: "North Sea / UK energy!!",
      stripePaymentLink: "https://buy.stripe.com/test_example?prefilled_email=a%40b.co",
    };
    const url = new URL(slotCheckout(messy, EMAIL).href);
    expect(url.searchParams.get("client_reference_id")).toBe("North-Sea-UK-energy");
    expect(url.searchParams.get("prefilled_email")).toBe("a@b.co");
    expect(slotCheckout({ ...messy, id: "???" }, EMAIL).href).toBe(
      "https://buy.stripe.com/test_example?prefilled_email=a%40b.co",
    );
  });

  it("prefills the artwork email with the institutional placement name", () => {
    const slot = SPONSOR_SLOTS.find((item) => item.id === "morning-brief-presenting")!;
    const href = decodeURIComponent(slotArtworkMailto(slot, EMAIL));
    expect(href).toContain("Sponsor artwork and details: Morning Desk Note Presenting Partner");
    expect(href).toContain("morning-brief-presenting");
  });
});

describe("Stripe webhook HMAC verification & event parsing", () => {
  it("verifies valid HMAC-SHA256 Stripe-Signature headers and rejects stale or tampered payloads", () => {
    const secret = "whsec_unit_test_secret";
    const nowSec = 1_796_000_000;
    const body = JSON.stringify({
      id: "evt_1",
      type: "checkout.session.completed",
      created: nowSec,
      data: {
        object: {
          id: "cs_live_123",
          client_reference_id: "ai-mcp-partner",
          customer_details: { email: "cmo@quant.example.com", name: "Quant Corp" },
        },
      },
    });
    const sig = createHmac("sha256", secret).update(`${nowSec}.${body}`, "utf8").digest("hex");
    expect(verifyStripeSignature(body, `t=${nowSec},v1=${sig}`, secret, nowSec + 30)).toBe(true);
    expect(verifyStripeSignature(body, `t=${nowSec - 600},v1=${sig}`, secret, nowSec)).toBe(false);
    expect(verifyStripeSignature(`${body} `, `t=${nowSec},v1=${sig}`, secret, nowSec)).toBe(false);

    const parsed = parseStripeSponsorEvent(JSON.parse(body));
    expect(parsed.ignored).toBe(false);
    expect(parsed.dispatch?.action).toBe("reserve");
    expect(parsed.dispatch?.slotId).toBe("ai-mcp-partner");
  });
});

describe("self-serve sponsor creative onboarding", () => {
  it("validates institutional B2B creative, blocks banned retail promos, and falls back cleanly to mailto", async () => {
    const valid = parseSponsorOnboarding({
      slotId: "ai-mcp-partner",
      sponsorName: "Chronos Time-Series DB",
      sponsorHref: "https://chronos.example.com",
      tagline: "Serverless Arrow & DuckDB engine for Python energy quants and Cursor MCP agents.",
      ctaLabel: "Connect SDK →",
      contactName: "Alex Mercer",
      contactEmail: "alex@chronos.example.com",
      complianceConfirmed: true,
    });
    expect(valid.ok).toBe(true);

    const blocked = parseSponsorOnboarding({
      slotId: "price-board",
      sponsorName: "Fast Retail CFD",
      sponsorHref: "https://cfd.example.com",
      tagline: "Trade crude oil with guaranteed profit today!",
      contactName: "Spam",
      contactEmail: "spam@cfd.example.com",
      complianceConfirmed: true,
    });
    expect(blocked.ok).toBe(false);

    if (valid.ok) {
      const res = await deliverSponsorOnboarding(valid.value, {}, EMAIL);
      expect(res.delivery).toBe("mailto");
      if (res.delivery === "mailto") {
        expect(decodeURIComponent(res.href)).toContain("Chronos Time-Series DB");
      }
    }
  });
});

describe("advertising gate", () => {
  it("emits nothing until a publisher id is set and consent is on", () => {
    expect(adsText()).toBeNull();
    expect(adsText({ adsensePublisherId: "pub-1", advertisingConsent: false })).toBeNull();
    expect(adsText({ adsensePublisherId: "", advertisingConsent: true })).toBeNull();
    expect(adsText({ adsensePublisherId: "pub-1", advertisingConsent: true })).toBe(
      "google.com, pub-1, DIRECT, f08c47fec0942fa0\n",
    );
  });
});

describe("sponsor slots on sale", () => {
  it("exposes all 7 live institutional placements including Cursor MCP", async () => {
    const { SPONSOR_SLOTS: liveSlots } = await import("@/lib/sponsor-slots");
    const open = liveSlots
      .filter((slot) => slot.available)
      .map((slot) => slot.id)
      .sort();
    expect(open).toEqual([
      "ai-mcp-partner",
      "eia-wednesday-takeover",
      "monthly-chartbook-cobrand",
      "morning-brief-presenting",
      "positioning-friday-partner",
      "price-board",
      "ukcs-basin-partner",
    ]);
  });
});

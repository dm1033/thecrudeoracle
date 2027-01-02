import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { adsText } from "@/lib/advertising";
import {
  SPONSOR_CONTACT_PATH,
  SPONSOR_OFFER,
  LEGACY_GBP_STRIPE_SPONSOR_URL,
  sponsorBooking,
  sponsorCheckoutUrl,
  sponsorState,
  type SponsorCreative,
} from "@/lib/sponsor-slots";

const creative: SponsorCreative = {
  name: "Northwind Data",
  href: "https://example.com/northwind",
  tagline: "Inventory models",
  startsAt: "2026-12-01",
  endsAt: "2026-12-31",
};

describe("sponsor window", () => {
  it("publishes one empty slot at $500/month", () => {
    expect(SPONSOR_OFFER.price).toBe("$500/month");
    expect(SPONSOR_OFFER.priceAmount).toBe(500);
    expect(SPONSOR_OFFER.priceCurrency).toBe("USD");
    expect(SPONSOR_OFFER.id).toBe("site-sponsor");
    expect(sponsorState().status).toBe("available");
    const file = JSON.parse(readFileSync(resolve(process.cwd(), "data/sponsor-slots.json"), "utf8")) as {
      sponsor: unknown;
    };
    expect(file.sponsor).toBeNull();
  });

  it("shows the sponsor only inside the start and end dates, inclusive", () => {
    expect(sponsorState(new Date("2026-11-30T23:59:59.000Z"), creative).status).toBe("available");
    const first = sponsorState(new Date("2026-12-01T00:00:00.000Z"), creative);
    expect(first).toMatchObject({ status: "active", name: "Northwind Data", endsAt: "2026-12-31" });
    expect(sponsorState(new Date("2026-12-31T23:59:59.000Z"), creative).status).toBe("active");
    expect(sponsorState(new Date("2027-01-01T00:00:00.000Z"), creative).status).toBe("available");
  });

  it("returns to available when the record cannot be shown", () => {
    expect(sponsorState(new Date("2026-12-15T00:00:00.000Z"), null).status).toBe("available");
    expect(
      sponsorState(new Date("2026-12-15T00:00:00.000Z"), { ...creative, name: "  " }).status,
    ).toBe("available");
    expect(
      sponsorState(new Date("2026-12-15T00:00:00.000Z"), { ...creative, href: "http://example.com" }).status,
    ).toBe("available");
    expect(
      sponsorState(new Date("2026-12-15T00:00:00.000Z"), { ...creative, endsAt: "2026-02-31" }).status,
    ).toBe("available");
    expect(
      sponsorState(new Date("2026-12-15T00:00:00.000Z"), { ...creative, endsAt: "2026-11-01" }).status,
    ).toBe("available");
    expect(
      sponsorState(new Date("2026-12-15T00:00:00.000Z"), { ...creative, endsAt: "" }).status,
    ).toBe("available");
  });
});

describe("sponsor checkout", () => {
  it("uses an https Payment Link and records the slot id", () => {
    expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"), "https://pay.example/slot")).toEqual({
      kind: "checkout",
      href: "https://pay.example/slot?client_reference_id=site-sponsor",
    });
    const kept = sponsorBooking(
      new Date("2026-06-01T00:00:00.000Z"),
      "https://pay.example/slot?prefilled_email=a%40b.co",
    );
    expect(kept.kind).toBe("checkout");
    if (kept.kind !== "checkout") return;
    const url = new URL(kept.href);
    expect(url.searchParams.get("client_reference_id")).toBe("site-sponsor");
    expect(url.searchParams.get("prefilled_email")).toBe("a@b.co");
  });

  it("falls back to the contact page when checkout is unset, invalid, or the month is booked", () => {
    expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"), "")).toEqual({
      kind: "contact",
      href: SPONSOR_CONTACT_PATH,
      reason: "unset",
    });
    expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"), "  ")).toMatchObject({
      kind: "contact",
      reason: "unset",
    });
    expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"), "http://pay.example/slot").kind).toBe("contact");
    expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"), "javascript:alert(1)").kind).toBe("contact");
    expect(
      sponsorBooking(new Date("2026-12-15T00:00:00.000Z"), "https://pay.example/slot", creative),
    ).toEqual({ kind: "contact", href: SPONSOR_CONTACT_PATH, reason: "booked" });
  });

  it("does not offer the retired £100 link, and lets a matching Payment Link override enquiry", () => {
    const previousCheckout = process.env.NEXT_PUBLIC_SPONSOR_CHECKOUT_URL;
    const previousStripe = process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL;
    try {
      delete process.env.NEXT_PUBLIC_SPONSOR_CHECKOUT_URL;
      delete process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL;
      expect(sponsorCheckoutUrl()).toBe("");
      expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"))).toEqual({
        kind: "contact",
        href: SPONSOR_CONTACT_PATH,
        reason: "unset",
      });
      process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL = LEGACY_GBP_STRIPE_SPONSOR_URL;
      expect(sponsorCheckoutUrl()).toBe("");
      process.env.NEXT_PUBLIC_SPONSOR_CHECKOUT_URL = "https://pay.example/from-env";
      process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL = "";
      expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z")).kind).toBe("checkout");
      process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL = "https://pay.example/stripe-slot";
      expect(sponsorCheckoutUrl()).toBe("https://pay.example/stripe-slot");
      expect(sponsorBooking(new Date("2026-06-01T00:00:00.000Z"))).toEqual({
        kind: "checkout",
        href: "https://pay.example/stripe-slot?client_reference_id=site-sponsor",
      });
    } finally {
      if (previousCheckout === undefined) delete process.env.NEXT_PUBLIC_SPONSOR_CHECKOUT_URL;
      else process.env.NEXT_PUBLIC_SPONSOR_CHECKOUT_URL = previousCheckout;
      if (previousStripe === undefined) delete process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL;
      else process.env.NEXT_PUBLIC_STRIPE_SPONSOR_URL = previousStripe;
    }

    const slots = readFileSync(resolve(process.cwd(), "src/lib/sponsor-slots.ts"), "utf8");
    expect(slots).toContain(LEGACY_GBP_STRIPE_SPONSOR_URL);
    const advertise = readFileSync(resolve(process.cwd(), "src/app/advertise/page.tsx"), "utf8");
    const mediaKit = readFileSync(resolve(process.cwd(), "src/app/media-kit/page.tsx"), "utf8");
    expect(advertise).toContain("Book $500/month sponsorship now");
    expect(mediaKit).toContain("Book $500/month sponsorship now");
    expect(advertise).toContain("SponsorEnquiryForm");
    expect(advertise).toContain("SITE.contactEmail");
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

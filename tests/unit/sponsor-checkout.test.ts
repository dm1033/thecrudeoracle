import { describe, expect, it } from "vitest";
import { adsText } from "@/lib/advertising";
import {
  SPONSOR_SLOTS,
  sharedSponsorPrice,
  slotArtworkMailto,
  slotCheckout,
  slotCheckoutNote,
  slotClientReferenceId,
} from "@/lib/sponsor-slots";

const EMAIL = "intelligence@thecrudeoracle.com";

describe("sponsor slot checkout", () => {
  it("routes custom B2B placements to institutional enquiry mailto when stripePaymentLink is empty", () => {
    const published = SPONSOR_SLOTS.find((item) => item.id === "price-board");
    expect(published).toBeDefined();
    expect(published?.price).toBe("Custom B2B Quote");
    expect(published?.period).toBe("quarter");
    const checkout = slotCheckout(published!, EMAIL);
    expect(checkout.external).toBe(false);
    expect(checkout.href.startsWith(`mailto:${EMAIL}?subject=`)).toBe(true);
    expect(decodeURIComponent(checkout.href)).toContain(
      "Sponsorship enquiry: Homepage & Benchmark Price Board Partner",
    );
  });

  it("uses a Stripe Payment Link when one is configured, and records the slot id", () => {
    const slot = { ...SPONSOR_SLOTS[0], stripePaymentLink: "https://buy.stripe.com/test_example" };
    expect(slotCheckout(slot, EMAIL)).toEqual({
      href: "https://buy.stripe.com/test_example?client_reference_id=price-board",
      external: true,
    });
    expect(slotCheckout({ ...slot, stripePaymentLink: "  " }, EMAIL).external).toBe(false);
    expect(slotCheckout({ ...slot, available: false }, EMAIL).external).toBe(false);
    expect(slotCheckoutNote(slot)).toContain(slot.name);
  });

  it("publishes uniform Custom B2B Quote commercial basis across all 6 live placements", () => {
    expect(sharedSponsorPrice()).toBe("Custom B2B Quote");
    for (const slot of SPONSOR_SLOTS) {
      expect(slot.price).toBe("Custom B2B Quote");
      expect(slot.period).toBe("quarter");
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

describe("advertising gate", () => {
  it("emits nothing until a publisher id is set and consent is on", () => {
    expect(adsText()).toBeNull();
    expect(adsText({ adsensePublisherId: "pub-1", advertisingConsent: false })).toBeNull();
    expect(adsText({ adsensePublisherId: "", advertisingConsent: true })).toBeNull();
    expect(adsText({ adsensePublisherId: "pub-1", advertisingConsent: true })).toBe(
      "google.com, pub-1, DIRECT, f08c47fec0942fa0\n"
    );
  });
});

describe("sponsor slots on sale", () => {
  it("exposes all 6 live institutional placements", async () => {
    const { SPONSOR_SLOTS: liveSlots } = await import("@/lib/sponsor-slots");
    const open = liveSlots.filter((slot) => slot.available).map((slot) => slot.id).sort();
    expect(open).toEqual([
      "eia-wednesday-takeover",
      "monthly-chartbook-cobrand",
      "morning-brief-presenting",
      "positioning-friday-partner",
      "price-board",
      "ukcs-basin-partner",
    ]);
  });
});

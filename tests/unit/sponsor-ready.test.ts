import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AUDIENCE_METRICS, filledAudienceMetrics } from "@/lib/audience";
import { EIA_SERIES, isThousandBarrelUnits, type EiaSeriesDef } from "@/lib/eia";
import {
  PRIORITY_SPONSOR_CATEGORIES,
  RATE_PACKAGES,
  RATE_SLOTS,
  sponsorOffersJsonLd,
  sponsorSlotOffer,
} from "@/lib/rate-card";
import { SPONSOR_SLOTS } from "@/lib/sponsor-slots";
import { SITE } from "@/lib/site";

describe("EIA series mapping", () => {
  it("keeps Brent and WTI as unconverted dollar-per-barrel spot series", () => {
    for (const series of [EIA_SERIES.BRENT_SPOT, EIA_SERIES.WTI_SPOT] as EiaSeriesDef[]) {
      expect(series.route).toBe("petroleum/pri/spt");
      expect(series.frequency).toBe("daily");
      expect(series.expectedUnits).toBe("$/BBL");
      expect(series.unitConversion).toBeUndefined();
    }
    expect(EIA_SERIES.BRENT_SPOT.seriesId).toBe("RBRTE");
    expect(EIA_SERIES.WTI_SPOT.seriesId).toBe("RWTC");
  });

  it("reads weekly stocks (including SPR) in thousand barrels from petroleum/stoc/wstk", () => {
    expect(EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS.seriesId).toBe("WCESTUS1");
    expect(EIA_SERIES.US_SPR_CRUDE_STOCKS.seriesId).toBe("WCSSTUS1");
    expect(EIA_SERIES.US_GASOLINE_STOCKS.seriesId).toBe("WGTSTUS1");
    expect(EIA_SERIES.US_DISTILLATE_STOCKS.seriesId).toBe("WDISTUS1");
    expect(EIA_SERIES.CUSHING_CRUDE_STOCKS.seriesId).toBe("W_EPC0_SAX_YCUOK_MBBL");
    for (const series of [
      EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS,
      EIA_SERIES.US_SPR_CRUDE_STOCKS,
      EIA_SERIES.US_GASOLINE_STOCKS,
      EIA_SERIES.US_DISTILLATE_STOCKS,
      EIA_SERIES.CUSHING_CRUDE_STOCKS,
    ]) {
      expect(series.route).toBe("petroleum/stoc/wstk");
      expect(series.unitConversion?.(1000)).toBe(1);
    }
    expect(isThousandBarrelUnits("MBBL")).toBe(true);
    expect(isThousandBarrelUnits("$/BBL")).toBe(false);
  });
});

describe("audience metrics", () => {
  it("hides empty metrics and shows only a filled value", () => {
    expect(filledAudienceMetrics(AUDIENCE_METRICS)).toEqual([]);
    expect(
      filledAudienceMetrics([
        { id: "readers", label: "Readers", value: null, asOf: null },
        { id: "subscribers", label: "Newsletter subscribers", value: "  ", asOf: null },
        { id: "open-rate", label: "Email open rate", value: "measured later", asOf: "2026-10-29" },
      ]).map((metric) => metric.id)
    ).toEqual(["open-rate"]);
  });
});

describe("institutional B2B rate card", () => {
  it("publishes 6 live category-exclusive institutional placements with zero unbuilt slots", () => {
    expect(SPONSOR_SLOTS).toHaveLength(6);
    expect(SPONSOR_SLOTS.every((s) => s.available)).toBe(true);
    expect(RATE_SLOTS.every((slot) => slot.price === "Custom B2B Quote")).toBe(true);
    expect(SPONSOR_SLOTS.some((s) => s.id === "eia-wednesday-takeover")).toBe(true);
    expect(SPONSOR_SLOTS.some((s) => s.id === "ukcs-basin-partner")).toBe(true);
    expect(SPONSOR_SLOTS.some((s) => s.id === "monthly-chartbook-cobrand")).toBe(true);
  });

  it("defines 3 Founding Partner tiers (including Market-Data API Barter) and 4 Priority Enterprise Categories", () => {
    expect(RATE_PACKAGES).toHaveLength(3);
    expect(RATE_PACKAGES[0].name).toContain("Barter");
    expect(PRIORITY_SPONSOR_CATEGORIES).toHaveLength(4);
    for (const pack of RATE_PACKAGES) {
      for (const slotId of pack.slotIds) {
        expect(SPONSOR_SLOTS.some((s) => s.id === slotId)).toBe(true);
      }
    }
  });

  it("publishes valid B2B schema.org Offer JSON-LD for every live placement", () => {
    const graph = sponsorOffersJsonLd()["@graph"];
    expect(graph).toHaveLength(SPONSOR_SLOTS.length);
    for (const slot of SPONSOR_SLOTS) {
      expect(sponsorSlotOffer(slot)).toMatchObject({
        "@type": "Offer",
        name: slot.name,
        url: `${SITE.url}/advertise#${slot.id}`,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        eligibleCustomerType: "https://schema.org/Business",
      });
    }
  });

  it("removes legacy $100/month and unbuilt 'once they exist' copy from public rate pages", () => {
    const files = [
      "data/sponsor-slots.json",
      "public/llms.txt",
      "src/app/advertise/page.tsx",
      "src/app/media-kit/page.tsx",
      "src/app/subscribe/page.tsx",
      "src/components/PresentedBy.tsx",
      "src/lib/rate-card.ts",
    ];
    for (const file of files) {
      const text = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(text, file).not.toMatch(/\$100\s*\/?\s*(per\s+)?month/i);
      expect(text, file).not.toMatch(/once they exist/i);
      expect(text, file).not.toMatch(/\$[0-9,]+\s*\/\s*week/i);
      expect(text, file).not.toMatch(/indicative rate/i);
    }
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    expect(llms).toContain("Custom B2B Quote");
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AUDIENCE_METRICS, filledAudienceMetrics } from "@/lib/audience";
import { EIA_SERIES, isThousandBarrelUnits, type EiaSeriesDef } from "@/lib/eia";
import { SPONSOR_OFFER, SPONSOR_PAGES, SPONSOR_SLOTS, sponsorAdvertiseHref, sponsorOfferJsonLd } from "@/lib/sponsor-slots";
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
    expect(filledAudienceMetrics(AUDIENCE_METRICS).map((m) => m.id)).toEqual(["readers", "subscribers"]);
    expect(AUDIENCE_METRICS.find((m) => m.id === "readers")?.value).toContain("743");
    expect(AUDIENCE_METRICS.find((m) => m.id === "open-rate")?.value).toBeNull();
    expect(
      filledAudienceMetrics([
        { id: "readers", label: "Readers", value: null, asOf: null },
        { id: "subscribers", label: "Newsletter subscribers", value: "  ", asOf: null },
        { id: "open-rate", label: "Email open rate", value: "measured later", asOf: "2026-10-29" },
      ]).map((metric) => metric.id)
    ).toEqual(["open-rate"]);
  });
});

describe("sponsorship offer", () => {
  it("publishes one $500 offer and no second price", () => {
    expect(sponsorOfferJsonLd()).toMatchObject({
      "@type": "Offer",
      url: `${SITE.url}/advertise`,
      price: "500.00",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    });
    expect(SPONSOR_OFFER.price).toBe("$500/month");
  });

  it("includes every place in the existing offer, enquiry copy and structured data", () => {
    expect(SPONSOR_SLOTS).toEqual([SPONSOR_OFFER]);
    expect(SPONSOR_PAGES.map(({ href }) => href)).toEqual([
      "/",
      "/crude-oil-prices",
      "/eia-weekly",
      "/tools/positioning",
      "/widget",
      "/subscribe",
      "/chartbook",
      "/gas-lng",
      "/north-sea",
      "/daily",
    ]);
    const offer = sponsorOfferJsonLd();
    for (const { label } of SPONSOR_PAGES) {
      expect(SPONSOR_OFFER.placement).toContain(label);
      expect(offer.description).toContain(label);
    }
    const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");
    expect(read("src/app/widget/page.tsx")).toContain("<DeskWidget");
    expect(read("src/components/widget/DeskWidget.tsx")).toContain('<PresentedBy location="widget"');
    expect(read("src/components/SponsorEnquiryForm.tsx")).toContain("SPONSOR_OFFER.placement");
    expect(read("src/app/advertise/page.tsx")).toContain("SPONSOR_PAGES.map");
    expect(read("public/llms.txt").split("\n").find(line => line.includes("/advertise"))).toContain("/widget");
    expect(readFileSync(resolve(process.cwd(), "public/Crude-Oracle-Sponsor-Kit.pdf")).subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("keeps the placement on the advertised pages and off the chrome", () => {
    const shown = [
      "src/app/page.tsx",
      "src/app/crude-oil-prices/page.tsx",
      "src/app/eia-weekly/page.tsx",
      "src/app/tools/positioning/page.tsx",
      "src/components/widget/DeskWidget.tsx",
      "src/app/chartbook/page.tsx",
      "src/app/gas-lng/page.tsx",
      "src/app/north-sea/page.tsx",
      "src/app/subscribe/page.tsx",
      "src/app/daily/page.tsx",
    ];
    const hidden = [
      "src/app/calendar/page.tsx",
      "src/app/daily-briefing/page.tsx",
      "src/app/tools/ukcs-fiscal/page.tsx",
      "src/components/DailyNoteView.tsx",
      "src/components/Footer.tsx",
      "src/components/shell/TerminalChrome.tsx",
    ];
    for (const file of shown) {
      expect(readFileSync(resolve(process.cwd(), file), "utf8"), file).toContain("PresentedBy");
    }
    for (const file of hidden) {
      expect(readFileSync(resolve(process.cwd(), file), "utf8"), file).not.toContain("PresentedBy");
    }
  });

  it("states $500/month and does not sell bundles, barter, or call the data live", () => {
    const files = [
      "src/app/advertise/page.tsx",
      "src/app/media-kit/page.tsx",
      "src/components/PresentedBy.tsx",
      "src/lib/sponsor-slots.ts",
    ];
    for (const file of files) {
      const text = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(text, file).not.toMatch(/Custom B2B Quote|Barter|once they exist|indicative rate/i);
      expect(text, file).not.toMatch(/\$[0-9,]+\s*\/\s*week/i);
      expect(text, file).not.toMatch(/\breal-?time\b/i);
      expect(text, file).not.toMatch(/\blive\b/i);
    }
    const slots = readFileSync(resolve(process.cwd(), "src/lib/sponsor-slots.ts"), "utf8");
    expect(slots).toContain('SPONSOR_CONTACT_PATH = "/contact"');
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    const sponsorLine = llms.split("\n").find((line) => line.includes("/advertise"));
    expect(sponsorLine).toContain("$500/month");
    expect(sponsorLine).not.toMatch(/Custom B2B Quote|Barter|\blive\b|real-time/i);
  });

  it("tags empty-slot advertise links and keeps the header route discoverable", () => {
    expect(sponsorAdvertiseHref("home_sponsor")).toBe(
      "/advertise?utm_source=thecrudeoracle&utm_medium=sponsor_slot&utm_campaign=place_500&utm_content=home_sponsor",
    );
    const presented = readFileSync(resolve(process.cwd(), "src/components/PresentedBy.tsx"), "utf8");
    expect(presented).toContain("This slot is available.");
    expect(presented).toContain("Sponsor this page");
    expect(presented).toContain("sponsorAdvertiseHref");
    expect(presented).not.toMatch(/Reach oil traders/i);
    const chrome = readFileSync(resolve(process.cwd(), "src/components/shell/TerminalChrome.tsx"), "utf8");
    expect(chrome).toContain("ADVERTISE");
    expect(chrome).toContain('{ label: "Advertise", href: "/advertise" }');
    const advertise = readFileSync(resolve(process.cwd(), "src/app/advertise/page.tsx"), "utf8");
    expect(advertise).toContain("$500/month");
    expect(advertise).not.toContain("$2,000/month");
    expect(advertise).not.toContain("$1,000/month");
    expect(advertise).not.toContain("£100/month");
    expect(advertise).toContain("quoted in US dollars");
  });
});

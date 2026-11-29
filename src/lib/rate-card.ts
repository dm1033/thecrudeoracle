import { SPONSOR_SLOTS, type SponsorSlot } from "@/lib/sponsor-slots";
import { SITE } from "@/lib/site";

/** Published institutional placements. Every placement is live on the site today. */
export const RATE_SLOTS: { slot: string; where: string; price: string }[] = SPONSOR_SLOTS.map((slot) => ({
  slot: slot.name,
  where: slot.placement,
  price: slot.price,
}));

export interface SponsorPackage {
  name: string;
  includes: string;
  price: string;
  slotIds: string[];
}

export const RATE_PACKAGES: SponsorPackage[] = [
  {
    name: "Tier 1 · Founding Market-Data & Terminal Barter Partner",
    includes:
      "Multi-touch attribution across the Homepage Price Board, Curve & Cracks Monitor, and Daily Morning Briefing in exchange for commercial redistribution API licensing (futures curves, PRA physical differentials, or AIS vessel flows).",
    price: "Strategic API Barter / Custom Mandate",
    slotIds: ["price-board", "morning-brief-presenting"],
  },
  {
    name: "Tier 2 · Global Macro, Inventory & Positioning Partner",
    includes:
      "Category-exclusive quarterly partnership spanning Morning Desk Note Presenting Partner, EIA Wednesday WPSR & SPR Takeover, and Dual CFTC & ICE Positioning Partner.",
    price: "Custom Quarterly B2B Mandate",
    slotIds: ["morning-brief-presenting", "eia-wednesday-takeover", "positioning-friday-partner"],
  },
  {
    name: "Tier 3 · UKCS Basin, Fiscal & Chartbook Partner",
    includes:
      "Dedicated basin & corporate-advisory sponsorship across the North Sea / UKCS NSTA Hub, Interactive 78% EPL Fiscal Calculator, and co-branded Monthly Global & UKCS Oil Chartbook.",
    price: "Custom Quarterly B2B Mandate",
    slotIds: ["ukcs-basin-partner", "monthly-chartbook-cobrand"],
  },
];

export interface PrioritySponsorCategory {
  category: string;
  fit: string;
  recommendedPlacements: string;
}

export const PRIORITY_SPONSOR_CATEGORIES: PrioritySponsorCategory[] = [
  {
    category: "1 · Commodity Data, Quantitative Analytics & ETRM SaaS",
    fit: "Direct workflow adjacency for crude/product traders, risk managers, and quant researchers downloading CSV/JSON series.",
    recommendedPlacements: "Homepage Price Board, EIA Wednesday Takeover, Positioning Partner",
  },
  {
    category: "2 · Maritime AIS, Satellite Storage & Tanker Intelligence",
    fit: "Physical cargo analysts cross-checking JODI 11-economy stocks, Hormuz/Red Sea chokepoint velocity, and VLCC ton-miles.",
    recommendedPlacements: "Morning Desk Note, EIA Wednesday Takeover, Monthly Chartbook Co-Brand",
  },
  {
    category: "3 · Institutional Energy Brokers, Clearing Houses & Exchanges",
    fit: "Institutional hedge funds, CTAs, and corporate hedging desks tracking 52-week CFTC & ICE Futures Europe positioning.",
    recommendedPlacements: "Dual CFTC & ICE Positioning Partner, Homepage Price Board",
  },
  {
    category: "4 · UKCS Corporate Finance, Restructuring, Tax & Legal Advisory",
    fit: "North Sea E&P executives, RBL lenders, and M&A teams stress-testing 78% EPL cash flows, JVs, and decommissioning.",
    recommendedPlacements: "UKCS Basin & 78% EPL Fiscal Partner, Monthly Chartbook Co-Brand",
  },
];

/** schema.org Offer for one institutional B2B sponsorship placement. */
export function sponsorSlotOffer(slot: SponsorSlot) {
  return {
    "@type": "Offer",
    name: slot.name,
    description: `${slot.placement}. ${slot.description}`,
    url: `${SITE.url}/advertise#${slot.id}`,
    priceCurrency: "USD",
    availability: slot.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    eligibleCustomerType: "https://schema.org/Business",
    seller: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };
}

/** One Offer per live institutional sponsorship placement, for /advertise and /media-kit. */
export function sponsorOffersJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": SPONSOR_SLOTS.map((slot) => sponsorSlotOffer(slot)),
  };
}

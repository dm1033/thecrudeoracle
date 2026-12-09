import { SPONSOR_SLOTS, isSlotAvailable, type SponsorSlot } from "@/lib/sponsor-slots";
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
    name: "Tier 1 · Founding Market-Data, Cursor MCP & Terminal Barter Partner",
    includes:
      "Multi-touch attribution across the Homepage Price Board, Curve & Cracks Monitor, Daily Morning Briefing, and Cursor IDE MCP JSON-RPC Server (/api/mcp) in exchange for commercial redistribution API licensing (futures curves, PRA physical differentials, or AIS vessel flows) or custom enterprise retainer.",
    price: "Strategic API Barter / Custom Mandate",
    slotIds: ["price-board", "morning-brief-presenting", "ai-mcp-partner"],
  },
  {
    name: "Tier 2 · Global Macro, Inventory & Positioning Bundle",
    includes:
      "Category-exclusive 3-slot bundle spanning Morning Desk Note Presenting Partner, EIA Wednesday WPSR & Global JODI Stocks Takeover, and Dual CFTC & ICE Positioning Partner.",
    price: "$300/month (3-Slot Self-Serve) or Quarterly Invoice",
    slotIds: ["morning-brief-presenting", "eia-wednesday-takeover", "positioning-friday-partner"],
  },
  {
    name: "Tier 3 · UKCS Basin, Fiscal & Chartbook Bundle",
    includes:
      "Dedicated basin & corporate-advisory sponsorship across the North Sea / UKCS NSTA Hub, Interactive 78% EPL Fiscal Calculator, 25-Company Watchlist/Dossiers, and co-branded Monthly Global & UKCS Oil Chartbook.",
    price: "$200/month (2-Slot Self-Serve) or Quarterly Invoice",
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
    category: "1 · Commodity Data, Cursor MCP / AI Quant Tools & ETRM SaaS",
    fit: "Direct workflow adjacency for crude/product traders, quant developers in Cursor IDE, risk managers, and researchers querying CSV/JSON & MCP feeds.",
    recommendedPlacements: "Cursor MCP & API Partner, Homepage Price Board, Positioning Partner",
  },
  {
    category: "2 · Maritime AIS, Satellite Storage & Tanker Intelligence",
    fit: "Physical cargo analysts cross-checking JODI 11-economy stocks, Hormuz/Red Sea chokepoint velocity, and VLCC ton-miles.",
    recommendedPlacements: "Morning Desk Note, EIA Wednesday & JODI Takeover, Monthly Chartbook Co-Brand",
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
export function sponsorSlotOffer(slot: SponsorSlot, now: Date = new Date()) {
  const open = isSlotAvailable(slot, now);
  return {
    "@type": "Offer",
    name: slot.name,
    description: `${slot.placement}. ${slot.description}`,
    url: `${SITE.url}/advertise#${slot.id}`,
    ...(typeof slot.priceUsd === "number" ? { price: slot.priceUsd.toFixed(2) } : {}),
    priceCurrency: "USD",
    availability: open ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    eligibleCustomerType: "https://schema.org/Business",
    seller: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };
}

/** One Offer per live institutional sponsorship placement, for /advertise and /media-kit. */
export function sponsorOffersJsonLd(now: Date = new Date()) {
  return {
    "@context": "https://schema.org",
    "@graph": SPONSOR_SLOTS.map((slot) => sponsorSlotOffer(slot, now)),
  };
}

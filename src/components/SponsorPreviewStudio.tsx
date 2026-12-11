"use client";

import { track } from "@vercel/analytics";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SITE } from "@/lib/site";
import { isSlotAvailable, slotCheckout, type SponsorSlot } from "@/lib/sponsor-slots";
import type { SponsorPackage } from "@/lib/rate-card";

const STORAGE_KEY = "tco_sponsor_draft";

interface VerticalPreset {
  label: string;
  brandName: string;
  tagline: string;
  targetUrl: string;
  ctaLabel: string;
  recommendedSlot: string;
}

const PRESETS: readonly VerticalPreset[] = [
  {
    label: "Commodity Data / ETRM",
    brandName: "Meridian Curve & ETRM Cloud",
    tagline: "Sub-second Brent/WTI forward strips, refinery crack risk & automated VaR APIs for physical & paper desks.",
    targetUrl: "https://meridian-etrm.example.com",
    ctaLabel: "Request Desk Trial ↗",
    recommendedSlot: "price-board",
  },
  {
    label: "AIS Maritime / Storage",
    brandName: "Vanguard Tanker & Storage AI",
    tagline: "Global VLCC AIS tracking, floating storage & SAR tank-top crude inventory telemetry across 140+ hubs.",
    targetUrl: "https://vanguard-maritime.example.com",
    ctaLabel: "Explore Live Flows ↗",
    recommendedSlot: "eia-wednesday-takeover",
  },
  {
    label: "Broker / Clearing",
    brandName: "Albion Energy Clearing LLP",
    tagline: "Direct ICE Europe & CME NYMEX block execution, OTC crude swaps & structured hedging for institutional desks.",
    targetUrl: "https://albion-clearing.example.com",
    ctaLabel: "Speak to Execution Desk ↗",
    recommendedSlot: "positioning-friday-partner",
  },
  {
    label: "UKCS M&A / Tax",
    brandName: "Caledonia Upstream Advisory",
    tagline: "Independent UKCS ring-fence tax structuring, 78% EPL M&A valuation, RBL debt & Decommissioning Relief Deeds.",
    targetUrl: "https://caledonia-advisory.example.com",
    ctaLabel: "Download UKCS Briefing ↗",
    recommendedSlot: "ukcs-basin-partner",
  },
  {
    label: "Cursor / Quant API",
    brandName: "Chronos Time-Series DB",
    tagline: "Serverless DuckDB & Arrow time-series engine built for Python energy quants and Cursor MCP research agents.",
    targetUrl: "https://chronos-quant.example.com",
    ctaLabel: "Connect SDK Free ↗",
    recommendedSlot: "ai-mcp-partner",
  },
];

type SurfaceTab = "terminal" | "briefing" | "chartbook" | "mcp";

export default function SponsorPreviewStudio({
  slots,
  packages,
}: {
  slots: readonly SponsorSlot[];
  packages: readonly SponsorPackage[];
}) {
  const [brandName, setBrandName] = useState(PRESETS[0].brandName);
  const [tagline, setTagline] = useState(PRESETS[0].tagline);
  const [targetUrl, setTargetUrl] = useState(PRESETS[0].targetUrl);
  const [ctaLabel, setCtaLabel] = useState(PRESETS[0].ctaLabel);
  const [mode, setMode] = useState<"single" | "bundle">("single");
  const [selectedSlotId, setSelectedSlotId] = useState<string>(slots[0]?.id ?? "price-board");
  const [bundleIds, setBundleIds] = useState<string[]>([
    "morning-brief-presenting",
    "eia-wednesday-takeover",
    "positioning-friday-partner",
  ]);
  const [surfaceTab, setSurfaceTab] = useState<SurfaceTab>("terminal");
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<{
          brandName: string;
          tagline: string;
          targetUrl: string;
          ctaLabel: string;
          selectedSlotId: string;
        }>;
        if (parsed.brandName) setBrandName(parsed.brandName);
        if (parsed.tagline) setTagline(parsed.tagline);
        if (parsed.targetUrl) setTargetUrl(parsed.targetUrl);
        if (parsed.ctaLabel) setCtaLabel(parsed.ctaLabel);
        if (parsed.selectedSlotId && slots.some((s) => s.id === parsed.selectedSlotId)) {
          setSelectedSlotId(parsed.selectedSlotId);
        }
      }
    } catch {
      // ignore storage errors
    }

    const params = new URLSearchParams(window.location.search);
    const hashSlot = window.location.hash.replace(/^#/, "").split(/[?&]/)[0];
    const qSlot = params.get("slot") || hashSlot;
    if (qSlot && slots.some((s) => s.id === qSlot)) {
      setSelectedSlotId(qSlot);
      if (qSlot === "ai-mcp-partner") setSurfaceTab("mcp");
      if (qSlot === "morning-brief-presenting") setSurfaceTab("briefing");
      if (qSlot === "monthly-chartbook-cobrand") setSurfaceTab("chartbook");
    }
    const qBrand = params.get("brand");
    const qTagline = params.get("tagline");
    const qUrl = params.get("url");
    if (qBrand) setBrandName(qBrand.slice(0, 64));
    if (qTagline) setTagline(qTagline.slice(0, 160));
    if (qUrl && qUrl.startsWith("https://")) setTargetUrl(qUrl.slice(0, 300));
  }, [slots]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ brandName, tagline, targetUrl, ctaLabel, selectedSlotId }),
      );
    } catch {
      // ignore storage errors
    }
  }, [brandName, tagline, targetUrl, ctaLabel, selectedSlotId]);

  const activeSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];
  const checkout = activeSlot ? slotCheckout(activeSlot, SITE.contactEmail) : null;
  const open = activeSlot ? isSlotAvailable(activeSlot) : false;

  function applyPreset(p: VerticalPreset) {
    setBrandName(p.brandName);
    setTagline(p.tagline);
    setTargetUrl(p.targetUrl);
    setCtaLabel(p.ctaLabel);
    if (slots.some((s) => s.id === p.recommendedSlot)) {
      setSelectedSlotId(p.recommendedSlot);
      if (p.recommendedSlot === "ai-mcp-partner") setSurfaceTab("mcp");
      else setSurfaceTab("terminal");
    }
    track("sponsor_preview_preset", { preset: p.label });
  }

  function toggleBundleSlot(id: string) {
    setBundleIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id],
    );
  }

  function sendToEnquiryForm() {
    const chosenIds = mode === "single" ? [selectedSlotId] : bundleIds;
    const chosenNames = chosenIds
      .map((id) => slots.find((s) => s.id === id)?.name ?? id)
      .join(", ");
    const msg = [
      `Selected Placement(s): ${chosenNames}`,
      `Proposed Display Name: ${brandName}`,
      `Target URL: ${targetUrl}`,
      `Draft Tagline: ${tagline}`,
      `CTA Label: ${ctaLabel}`,
    ].join("\n");

    window.dispatchEvent(
      new CustomEvent("tco:prefill-enquiry", {
        detail: {
          organisation: brandName,
          slotId: chosenIds[0] ?? selectedSlotId,
          months: mode === "bundle" ? "3" : "1",
          message: msg,
        },
      }),
    );
    document.getElementById("enquire")?.scrollIntoView({ behavior: "smooth" });
    track("sponsor_preview_prefill_enquiry", { mode, count: chosenIds.length });
  }

  function copyShareUrl() {
    const url = new URL(`${window.location.origin}/advertise`);
    url.searchParams.set("slot", selectedSlotId);
    url.searchParams.set("brand", brandName);
    url.searchParams.set("tagline", tagline);
    if (targetUrl.startsWith("https://")) url.searchParams.set("url", targetUrl);
    url.hash = "preview-studio";
    void navigator.clipboard?.writeText(url.toString());
    setCopiedShare(true);
    track("sponsor_preview_copy_link", { slot: selectedSlotId });
    window.setTimeout(() => setCopiedShare(false), 2200);
  }

  const displayBrand = brandName.trim() || "Your Institutional Brand";
  const displayTagline =
    tagline.trim() || "Institutional energy analytics, execution or advisory solutions for crude & gas desks.";
  const bundleMonthlyTotal = bundleIds.length * 100;

  return (
    <section
      id="preview-studio"
      aria-labelledby="preview-studio-h"
      className="scroll-mt-24 rounded-xl border border-brass/60 bg-surface-1 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-700 pb-4">
        <div>
          <p className="eyebrow">Interactive B2B Placement Simulator &amp; Instant Checkout</p>
          <h2 id="preview-studio-h" className="h2 mt-1">
            Preview Your Brand Live &amp; Book in 60 Seconds
          </h2>
        </div>
        <button
          type="button"
          onClick={copyShareUrl}
          className="btn-secondary px-3 py-1.5 font-mono text-xs"
        >
          {copiedShare ? "Copied Shareable Preview Link ✓" : "Copy Preview Link for Team"}
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-steel-500">
          1-Click Industry Presets:
        </span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            className="rounded border border-ink-600 bg-ink-900 px-2.5 py-1 font-mono text-[11px] text-steel-300 transition-colors hover:border-brass/60 hover:text-gold-400"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Pane: Creative Inputs & Single vs Bundle Picker */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <label htmlFor="sp-brand" className="block text-xs font-semibold uppercase tracking-wide text-steel-400">
              Partner Display Name
            </label>
            <input
              id="sp-brand"
              type="text"
              maxLength={64}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="mt-1 w-full rounded border border-ink-600 bg-ink-900 px-3 py-2 text-sm text-white focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="sp-tagline" className="font-semibold uppercase tracking-wide text-steel-400">
                Institutional Value Proposition
              </label>
              <span className="font-mono text-[11px] text-steel-500">{tagline.length}/160</span>
            </div>
            <textarea
              id="sp-tagline"
              rows={2}
              maxLength={160}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="mt-1 w-full rounded border border-ink-600 bg-ink-900 px-3 py-2 text-xs leading-relaxed text-steel-200 focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sp-url" className="block text-xs font-semibold uppercase tracking-wide text-steel-400">
                Destination URL
              </label>
              <input
                id="sp-url"
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="mt-1 w-full rounded border border-ink-600 bg-ink-900 px-3 py-1.5 font-mono text-xs text-white focus:border-gold-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sp-cta" className="block text-xs font-semibold uppercase tracking-wide text-steel-400">
                CTA Button Copy
              </label>
              <input
                id="sp-cta"
                type="text"
                maxLength={32}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                className="mt-1 w-full rounded border border-ink-600 bg-ink-900 px-3 py-1.5 font-mono text-xs text-white focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Single-Slot vs Multi-Slot Bundle Switcher */}
          <div className="pt-2">
            <div className="grid grid-cols-2 gap-2 rounded border border-ink-700 bg-ink-950 p-1">
              <button
                type="button"
                onClick={() => setMode("single")}
                className={`rounded py-1.5 font-mono text-xs font-semibold transition-colors ${
                  mode === "single" ? "bg-brass text-canvas" : "text-steel-400 hover:text-white"
                }`}
              >
                Single Slot ($100/mo)
              </button>
              <button
                type="button"
                onClick={() => setMode("bundle")}
                className={`rounded py-1.5 font-mono text-xs font-semibold transition-colors ${
                  mode === "bundle" ? "bg-brass text-canvas" : "text-steel-400 hover:text-white"
                }`}
              >
                Multi-Slot Bundle
              </button>
            </div>

            {mode === "single" ? (
              <div className="mt-3">
                <label htmlFor="sp-slot" className="block text-xs font-semibold uppercase tracking-wide text-steel-400">
                  Choose Category-Exclusive Placement ({slots.length} Live Surfaces)
                </label>
                <select
                  id="sp-slot"
                  value={selectedSlotId}
                  onChange={(e) => setSelectedSlotId(e.target.value)}
                  className="mt-1 w-full rounded border border-ink-600 bg-ink-900 px-3 py-2 text-xs text-white focus:border-gold-500 focus:outline-none"
                >
                  {slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.price} {isSlotAvailable(s) ? "(Open)" : "(Booked)"}
                    </option>
                  ))}
                </select>
                {activeSlot ? (
                  <p className="mt-1.5 font-mono text-[11px] text-steel-400">
                    Surface: <span className="text-steel-200">{activeSlot.placement}</span>
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-3 space-y-2 rounded border border-ink-700 bg-ink-950 p-3">
                <div className="flex flex-wrap gap-1.5">
                  {packages.map((pkg, idx) => (
                    <button
                      key={pkg.name}
                      type="button"
                      onClick={() => setBundleIds([...pkg.slotIds])}
                      className="rounded border border-brass/40 bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-gold-400 hover:border-brass"
                    >
                      Load Tier {idx + 1} Preset
                    </button>
                  ))}
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto pt-1 text-xs">
                  {slots.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center justify-between gap-2 text-steel-300">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={bundleIds.includes(s.id)}
                          onChange={() => toggleBundleSlot(s.id)}
                          className="accent-gold-500"
                        />
                        <span>{s.name}</span>
                      </span>
                      <span className="font-mono text-[11px] text-brass">{s.price}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Live Multi-Surface Preview & Instant Conversion Dock */}
        <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-steel-400">
                Live Production Render Preview
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["terminal", "In-Page Card"],
                    ["briefing", "Morning Brief"],
                    ["chartbook", "PDF Chartbook"],
                    ["mcp", "Cursor MCP JSON"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSurfaceTab(key)}
                    className={`rounded border px-2.5 py-1 font-mono text-[11px] ${
                      surfaceTab === key
                        ? "border-brass bg-brass/15 text-gold-400"
                        : "border-ink-700 bg-ink-900 text-steel-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {surfaceTab === "terminal" && (
              <div className="rounded-lg border border-ink-700 bg-ink-950 p-4">
                <div className="mb-3 flex items-center justify-between border-b border-ink-800 pb-2 font-mono text-[10px] text-steel-500">
                  <span>HOST SURFACE: {activeSlot?.placement.toUpperCase()}</span>
                  <span className="text-gain">● LIVE PLACEMENT CONTAINER</span>
                </div>
                <aside className="rounded-lg border border-brass/50 bg-surface-1 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="eyebrow">Sponsored</p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                        Advertisement
                      </p>
                    </div>
                    <span className="rounded border border-brass/40 bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase text-brass">
                      Verified Institutional Partner
                    </span>
                  </div>
                  <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-brass/50 bg-surface-2 font-mono text-sm font-bold text-brass">
                        {displayBrand.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                          Presented by
                        </p>
                        <p className="font-serif text-xl text-white underline">{displayBrand}</p>
                        <p className="mt-1 text-xs leading-relaxed text-steel-300">{displayTagline}</p>
                      </div>
                    </div>
                    <span className="btn-primary shrink-0 text-xs">{ctaLabel || "Visit Partner ↗"}</span>
                  </div>
                </aside>
              </div>
            )}

            {surfaceTab === "briefing" && (
              <div className="rounded-lg border border-ink-700 bg-ink-950 p-5 font-sans">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-steel-500">
                  THE CRUDE ORACLE · WEEKDAY MORNING OIL BRIEF (/daily &amp; EMAIL)
                </p>
                <div className="mt-3 rounded border border-brass/50 bg-surface-1 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-brass">
                    PRESENTED BY {displayBrand.toUpperCase()} · SPONSORED
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-steel-200">{displayTagline}</p>
                  <p className="mt-2 font-mono text-xs text-gold-400 underline">
                    {ctaLabel || "Visit Partner ↗"} ({targetUrl})
                  </p>
                </div>
              </div>
            )}

            {surfaceTab === "chartbook" && (
              <div className="rounded-lg border border-ink-700 bg-white p-5 text-ink-950">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink-900 pb-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ink-600">
                      MONTHLY GLOBAL &amp; UKCS OIL CHARTBOOK · EXECUTIVE PDF EDITION
                    </p>
                    <p className="mt-1 font-serif text-lg font-bold text-ink-950">
                      The Crude Oracle × {displayBrand}
                    </p>
                  </div>
                  <span className="rounded border border-ink-400 px-2 py-0.5 font-mono text-[10px] uppercase text-ink-700">
                    Sponsored Co-Brand
                  </span>
                </div>
                <p className="mt-3 text-xs text-ink-700">{displayTagline}</p>
              </div>
            )}

            {surfaceTab === "mcp" && (
              <pre className="overflow-x-auto rounded-lg border border-ink-700 bg-ink-950 p-4 font-mono text-xs leading-relaxed text-steel-300">
                <code>
                  {JSON.stringify(
                    {
                      tool: "get_dual_cot_positioning",
                      platform: SITE.name,
                      sponsor_attribution: {
                        status: "sponsored",
                        disclosure: "Sponsored · Advertisement",
                        slot_id: "ai-mcp-partner",
                        partner_name: displayBrand,
                        partner_url: targetUrl,
                        partner_tagline: displayTagline,
                      },
                    },
                    null,
                    2,
                  )}
                </code>
              </pre>
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-steel-400">
              <span>✓ rel=&quot;sponsored&quot; SEO compliant</span>
              <span>✓ Strict editorial firewall</span>
              <span>✓ Cancel anytime — zero lock-in</span>
            </div>
          </div>

          {/* Instant Conversion Action Dock */}
          <div className="rounded-lg border border-brass/50 bg-ink-950 p-4">
            {mode === "single" && activeSlot ? (
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-white">{activeSlot.name}</p>
                  <p className="font-mono text-xs text-brass">
                    {activeSlot.price} · Instant Stripe Checkout · Onboarding immediately after payment
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {open && checkout?.external ? (
                    <a
                      href={checkout.href}
                      target="_blank"
                      rel="sponsored noopener"
                      onClick={() => track("sponsor_studio_stripe_click", { slotId: activeSlot.id })}
                      className="btn-primary text-xs"
                    >
                      Book Instantly via Stripe ({activeSlot.price}) →
                    </a>
                  ) : (
                    <button type="button" onClick={sendToEnquiryForm} className="btn-primary text-xs">
                      Reserve / Join Waitlist →
                    </button>
                  )}
                  <Link
                    href={`/payment/success?slot=${encodeURIComponent(activeSlot.id)}#onboarding`}
                    className="btn-secondary text-xs"
                  >
                    Already Paid? Upload Creative →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {bundleIds.length}-Placement Category-Exclusive Bundle
                  </p>
                  <p className="font-mono text-xs text-brass">
                    ${bundleMonthlyTotal}/month self-serve equivalent · Quarterly invoice or API Barter available
                  </p>
                </div>
                <button type="button" onClick={sendToEnquiryForm} className="btn-primary text-xs">
                  Generate {bundleIds.length}-Slot Proposal &amp; Invoice ↓
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

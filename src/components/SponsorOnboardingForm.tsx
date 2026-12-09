"use client";

import { useEffect, useId, useState } from "react";
import { SITE } from "@/lib/site";
import type { SponsorSlot } from "@/lib/sponsor-slots";

const STORAGE_KEY = "tco_sponsor_draft";

const inputClass =
  "mt-1 w-full rounded-md border border-ink-600 bg-ink-900 px-3 py-2 text-sm text-white placeholder-steel-500 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-400 focus:ring-offset-2 focus:ring-offset-ink-950";
const labelClass = "block text-xs font-semibold uppercase tracking-wide text-steel-400";

export default function SponsorOnboardingForm({ slots }: { slots: readonly SponsorSlot[] }) {
  const baseId = useId();
  const [slotId, setSlotId] = useState<string>(slots[0]?.id ?? "price-board");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorHref, setSponsorHref] = useState("https://");
  const [tagline, setTagline] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Visit Partner ↗");
  const [logoUrl, setLogoUrl] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [stripeSessionId, setStripeSessionId] = useState("");
  const [complianceConfirmed, setComplianceConfirmed] = useState(true);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "mailto" | "error">("idle");
  const [automatedPr, setAutomatedPr] = useState(false);
  const [mailtoHref, setMailtoHref] = useState("");
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<{
          brandName: string;
          tagline: string;
          targetUrl: string;
          ctaLabel: string;
          selectedSlotId: string;
        }>;
        if (saved.brandName) setSponsorName(saved.brandName);
        if (saved.tagline) setTagline(saved.tagline);
        if (saved.targetUrl) setSponsorHref(saved.targetUrl);
        if (saved.ctaLabel) setCtaLabel(saved.ctaLabel);
        if (saved.selectedSlotId && slots.some((s) => s.id === saved.selectedSlotId)) {
          setSlotId(saved.selectedSlotId);
        }
      }
    } catch {
      // ignore sessionStorage errors
    }

    const params = new URLSearchParams(window.location.search);
    const refSlot = params.get("slot") || params.get("client_reference_id");
    if (refSlot && slots.some((s) => s.id === refSlot)) {
      setSlotId(refSlot);
    }
    const sess = params.get("session_id");
    if (sess) setStripeSessionId(sess);
  }, [slots]);

  const activeSlot = slots.find((s) => s.id === slotId) ?? slots[0];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (String(fd.get("company") ?? "").trim()) {
      setStatus("sent");
      return;
    }

    setStatus("sending");
    setErrorText("");
    try {
      const res = await fetch("/api/sponsor-onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId,
          sponsorName,
          sponsorHref,
          tagline,
          ctaLabel,
          logoUrl,
          contactName,
          contactEmail,
          stripeSessionId,
          complianceConfirmed,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        delivery?: "sent" | "mailto";
        automatedPrDispatched?: boolean;
        href?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorText(json.error || "Could not submit creative details.");
        setStatus("error");
        return;
      }
      if (json.delivery === "sent") {
        setAutomatedPr(Boolean(json.automatedPrDispatched));
        setStatus("sent");
        return;
      }
      if (json.delivery === "mailto" && json.href) {
        setMailtoHref(json.href);
        setStatus("mailto");
        window.location.href = json.href;
      }
    } catch {
      setErrorText("Network error submitting creative details.");
      setStatus("error");
    }
  }

  return (
    <div id="onboarding" className="grid gap-8 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="card space-y-4 p-6 lg:col-span-7">
        <p className="eyebrow">Step 2 · Instant Creative &amp; Link Onboarding</p>
        <h2 className="h2">Submit Your Placement Copy &amp; Destination URL</h2>
        <p className="text-sm leading-relaxed text-steel-400">
          Complete the fields below right after Stripe checkout. Once verified against our B2B editorial firewall, your placement activates automatically across{" "}
          <strong className="text-white">{activeSlot?.placement}</strong>.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-slot`} className={labelClass}>
              Booked Placement
            </label>
            <select
              id={`${baseId}-slot`}
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
              className={inputClass}
            >
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.price})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${baseId}-session`} className={labelClass}>
              Stripe Receipt / Session Ref (Optional)
            </label>
            <input
              id={`${baseId}-session`}
              value={stripeSessionId}
              onChange={(e) => setStripeSessionId(e.target.value)}
              placeholder="cs_live_... or invoice email"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-brand`} className={labelClass}>
              Sponsor Display Name *
            </label>
            <input
              id={`${baseId}-brand`}
              required
              maxLength={80}
              value={sponsorName}
              onChange={(e) => setSponsorName(e.target.value)}
              placeholder="e.g. Meridian ETRM Cloud"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-url`} className={labelClass}>
              Destination HTTPS URL *
            </label>
            <input
              id={`${baseId}-url`}
              type="url"
              required
              value={sponsorHref}
              onChange={(e) => setSponsorHref(e.target.value)}
              placeholder="https://yourcompany.com"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between">
            <label htmlFor={`${baseId}-tagline`} className={labelClass}>
              Institutional Tagline (10–160 chars) *
            </label>
            <span className="font-mono text-[11px] text-steel-500">{tagline.length}/160</span>
          </div>
          <textarea
            id={`${baseId}-tagline`}
            required
            rows={2}
            minLength={10}
            maxLength={160}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Factual 1-sentence description of your institutional data, execution, or advisory product."
            className={inputClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-cta`} className={labelClass}>
              CTA Button Label
            </label>
            <input
              id={`${baseId}-cta`}
              maxLength={40}
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-logo`} className={labelClass}>
              Optional Vector Logo URL (HTTPS)
            </label>
            <input
              id={`${baseId}-logo`}
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://yourcompany.com/logo.svg"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-cname`} className={labelClass}>
              Your Name *
            </label>
            <input
              id={`${baseId}-cname`}
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Jane Doe"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-cemail`} className={labelClass}>
              Billing / Proof Sign-Off Email *
            </label>
            <input
              id={`${baseId}-cemail`}
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="jane@yourcompany.com"
              className={inputClass}
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 rounded border border-ink-700 bg-ink-950 p-3 text-xs leading-relaxed text-steel-300">
          <input
            type="checkbox"
            checked={complianceConfirmed}
            onChange={(e) => setComplianceConfirmed(e.target.checked)}
            className="mt-0.5 accent-gold-500"
          />
          <span>
            I confirm this placement promotes an institutional B2B product/service (not retail CFDs, binary options, unverified crypto tokens, or investment tip-sheets), complies with UK FSMA financial promotion rules where applicable, and accepts{" "}
            <strong className="text-white">Sponsored · Advertisement</strong> disclosure with{" "}
            <code className="font-mono text-gold-400">rel=&quot;sponsored&quot;</code>.
          </span>
        </label>

        <div className="absolute h-0 w-0 overflow-hidden" aria-hidden>
          <label htmlFor={`${baseId}-hp`}>Company</label>
          <input id={`${baseId}-hp`} name="company" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        {status === "sent" ? (
          <div role="status" className="rounded border border-gain/60 bg-gain/10 p-3.5 text-xs leading-relaxed text-gain">
            <strong>Creative Onboarding Received.</strong>{" "}
            {automatedPr
              ? "An automated deployment PR has been queued on GitHub for immediate go-live review."
              : `Our desk (${SITE.contactEmail}) has received your creative for fast-track activation.`}
          </div>
        ) : null}

        {status === "mailto" ? (
          <div role="status" className="rounded border border-gold-600/50 bg-ink-950 p-3 text-xs text-steel-300">
            Your email client has opened with your formatted onboarding payload. If it did not open,{" "}
            <a href={mailtoHref} className="font-semibold text-gold-400 underline">
              click here to send creative to {SITE.contactEmail}
            </a>
            .
          </div>
        ) : null}

        {status === "error" ? (
          <div role="alert" className="rounded border border-loss/50 bg-loss/10 p-3 text-xs text-loss">
            {errorText}
          </div>
        ) : null}

        <button type="submit" disabled={status === "sending"} className="btn-primary">
          {status === "sending" ? "Submitting Creative…" : "Submit Creative for Activation →"}
        </button>
      </form>

      {/* Live Production Proof Preview */}
      <div className="space-y-4 lg:col-span-5">
        <div className="card border-brass/50 p-5">
          <p className="eyebrow">Live Production Proof Sign-Off</p>
          <p className="mt-1 text-xs text-steel-400">
            Exact rendering across <strong className="text-white">{activeSlot?.placement}</strong>:
          </p>
          <div className="mt-4 rounded-lg border border-brass/50 bg-surface-2 p-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass">
              Sponsored · Advertisement
            </p>
            <div className="mt-3 flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-brass/50 bg-ink-900 font-mono text-xs font-bold text-brass">
                {(sponsorName.trim() || "CO").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-steel-500">Presented by</p>
                <p className="font-serif text-xl text-white underline">
                  {sponsorName.trim() || "Your Brand Name"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-steel-300">
                  {tagline.trim() || "Your institutional B2B tagline renders here across all booked surfaces."}
                </p>
                <span className="btn-primary mt-3 inline-block text-xs">
                  {ctaLabel.trim() || "Visit Partner ↗"}
                </span>
              </div>
            </div>
          </div>
          <ul className="mt-4 space-y-1.5 font-mono text-[11px] text-steel-400">
            <li>• Cancel anytime by emailing {SITE.contactEmail}</li>
            <li>• Runs through end of paid billing cycle</li>
            <li>• Full refund if creative is declined under editorial policy</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

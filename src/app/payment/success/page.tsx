import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import SponsorOnboardingForm from "@/components/SponsorOnboardingForm";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import { pageMeta } from "@/lib/seo";
import { SPONSOR_SLOTS } from "@/lib/sponsor-slots";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta(
    "Sponsor Checkout & Creative Onboarding",
    "Complete your institutional B2B sponsorship creative onboarding for The Crude Oracle.",
    "/payment/success",
  ),
  robots: { index: false, follow: false },
};

export default function SponsorPaymentSuccessPage() {
  return (
    <>
      <PageHeader
        eyebrow="Institutional B2B Sponsorship · Post-Checkout Portal"
        title="Sponsorship Reserved — Submit Your Creative"
        intro="Thank you for partnering with The Crude Oracle. Submit your display name, destination URL, and tagline below to activate your category-exclusive placement."
      />
      <div className="container-site space-y-10 py-10">
        {/* 3-Step Automated Fulfillment Timeline */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-gain/50 bg-gain/10 p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-gain">
              ✓ Step 1 · Stripe Checkout
            </p>
            <p className="mt-1 text-sm font-semibold text-white">Placement Slot Reserved</p>
            <p className="mt-0.5 text-xs text-steel-300">
              Processed securely by Stripe ($100/month, cancel anytime with zero fee).
            </p>
          </div>
          <div className="rounded-lg border border-brass/60 bg-surface-1 p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-brass">
              ● Step 2 · Creative Intake
            </p>
            <p className="mt-1 text-sm font-semibold text-white">Approve Proof &amp; Submit Link</p>
            <p className="mt-0.5 text-xs text-steel-400">
              Preview your exact terminal banner below and send your copy for activation.
            </p>
          </div>
          <div className="rounded-lg border border-ink-700 bg-surface-1 p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-steel-400">
              ○ Step 3 · Automated Go-Live
            </p>
            <p className="mt-1 text-sm font-semibold text-white">Firewall Check &amp; Deployment</p>
            <p className="mt-0.5 text-xs text-steel-400">
              Goes live across your booked surfaces and auto-renews or expires cleanly.
            </p>
          </div>
        </div>

        <SponsorOnboardingForm slots={SPONSOR_SLOTS} />

        {/* Backwards-compatible reader notice */}
        <div className="rounded-lg border border-ink-700 bg-ink-900 px-4 py-3 text-xs text-steel-400">
          Looking for reader access rather than B2B sponsorship? Reader subscriptions have been permanently retired—every tool, chart export, and research paper on {SITE.name} is{" "}
          <strong className="text-white">100% free</strong>.{" "}
          <Link href="/dashboard" className="font-semibold text-gold-400 underline">
            Open the Dashboard →
          </Link>
        </div>

        <DisclaimerBlock />
      </div>
    </>
  );
}

#!/usr/bin/env node
/**
 * scripts/apply-sponsor-dispatch.mjs
 * ----------------------------------------------------------------------------
 * Invoked by .github/workflows/sponsor-fulfillment.yml via safe environment
 * variables (never raw shell interpolation) to process Stripe webhook
 * reservations/renewals/expiries and self-serve creative onboarding dispatches.
 * ----------------------------------------------------------------------------
 */

import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SLOTS_PATH = join(SCRIPT_DIR, "..", "data", "sponsor-slots.json");

const BANNED_RE = /api placeholder|\bplaceholder\b|\(sample\b|\bSMPL-[A-Z0-9]+/i;

async function main() {
  const eventName = (process.env.DISPATCH_EVENT_TYPE || "").trim();
  const action = (process.env.SPONSOR_ACTION || "").trim();
  const slotId = (process.env.SPONSOR_SLOT_ID || "").trim();
  const sponsorName = (process.env.SPONSOR_NAME || "").trim().slice(0, 80);
  const sponsorHref = (process.env.SPONSOR_HREF || "").trim().slice(0, 500);
  const tagline = (process.env.SPONSOR_TAGLINE || "").trim().slice(0, 160);
  const ctaLabel = (process.env.SPONSOR_CTA_LABEL || "Visit Partner →").trim().slice(0, 40);
  const startsAt = (process.env.SPONSOR_STARTS_AT || new Date().toISOString()).trim();
  const endsAt = (process.env.SPONSOR_ENDS_AT || "").trim();

  const raw = await readFile(SLOTS_PATH, "utf8");
  const doc = JSON.parse(raw);

  // Daily cron sweep mode when no specific event is passed
  if (!eventName || action === "sweep") {
    const nowMs = Date.now();
    let changed = false;
    for (const slot of doc.slots) {
      if (slot.activeSponsor?.endsAt) {
        const endMs = Date.parse(slot.activeSponsor.endsAt);
        if (Number.isFinite(endMs) && nowMs >= endMs) {
          slot.activeSponsor = null;
          slot.available = true;
          changed = true;
        }
      }
    }
    if (changed) {
      await writeFile(SLOTS_PATH, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
    }
    console.log(`[apply-sponsor-dispatch] Sweep complete (changed=${changed}).`);
    return;
  }

  const slot = doc.slots.find((s) => s.id === slotId);
  if (!slot) {
    throw new Error(`Unknown slotId '${slotId}'`);
  }

  if (eventName === "stripe_sponsor_event") {
    if (action === "reserve") {
      slot.available = false;
      if (slot.activeSponsor && endsAt) {
        slot.activeSponsor.endsAt = endsAt;
      }
    } else if (action === "renew") {
      slot.available = false;
      if (slot.activeSponsor && endsAt) {
        slot.activeSponsor.endsAt = endsAt;
      }
    } else if (action === "expire") {
      if (endsAt && Date.parse(endsAt) > Date.now()) {
        if (slot.activeSponsor) slot.activeSponsor.endsAt = endsAt;
      } else {
        slot.activeSponsor = null;
        slot.available = true;
      }
    }
  } else if (eventName === "sponsor_onboarding_submitted") {
    if (BANNED_RE.test(`${sponsorName} ${tagline} ${ctaLabel}`)) {
      throw new Error("Rejected onboarding copy matching banned placeholder pattern.");
    }
    const parsedUrl = new URL(sponsorHref);
    if (parsedUrl.protocol !== "https:") {
      throw new Error("Sponsor URL must use https://");
    }
    const existingEndsAt = slot.activeSponsor?.endsAt || endsAt;
    slot.available = false;
    slot.activeSponsor = {
      name: sponsorName,
      href: sponsorHref,
      tagline,
      ctaLabel,
      startsAt,
      ...(existingEndsAt ? { endsAt: existingEndsAt } : {}),
    };
  }

  await writeFile(SLOTS_PATH, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  console.log(`[apply-sponsor-dispatch] Applied ${eventName} (${action || "onboard"}) to ${slotId}.`);
}

main().catch((err) => {
  console.error("[apply-sponsor-dispatch]", err instanceof Error ? err.message : String(err));
  process.exit(1);
});

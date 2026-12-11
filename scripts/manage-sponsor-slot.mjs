#!/usr/bin/env node
/**
 * scripts/manage-sponsor-slot.mjs
 * ----------------------------------------------------------------------------
 * Atomic CLI for managing B2B sponsorship inventory in data/sponsor-slots.json.
 * Updates propagate automatically across /advertise, /media-kit, /developers,
 * <PresentedBy /> placements, and /api/mcp sponsor_attribution responses.
 *
 * Commands:
 *   node scripts/manage-sponsor-slot.mjs list [--json]
 *   node scripts/manage-sponsor-slot.mjs book --slot <id> --sponsor-name "<Name>" --sponsor-url "<https://...>" [--tagline "<text>"] [--cta "<label>"] [--days <n>] [--dry-run]
 *   node scripts/manage-sponsor-slot.mjs release --slot <id> [--dry-run]
 *   node scripts/manage-sponsor-slot.mjs sweep-expired [--dry-run]
 *   node scripts/manage-sponsor-slot.mjs set-link --slot <id|all> --url "<https://...|empty>" [--price "<price>"] [--period "<period>"] [--dry-run]
 * ----------------------------------------------------------------------------
 */

import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SLOTS_PATH = process.env.SPONSOR_SLOTS_FILE || join(SCRIPT_DIR, "..", "data", "sponsor-slots.json");

function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }
  return flags;
}

async function loadSlotsFile() {
  const raw = await readFile(SLOTS_PATH, "utf8");
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.slots)) {
    throw new Error(`Invalid sponsor-slots.json schema at ${SLOTS_PATH}`);
  }
  return parsed;
}

async function writeSlotsAtomic(payload, dryRun) {
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  if (dryRun) {
    console.log("[dry-run] Would write to", SLOTS_PATH);
    console.log(serialized);
    return;
  }
  const tmpPath = `${SLOTS_PATH}.${process.pid}.tmp`;
  try {
    await writeFile(tmpPath, serialized, "utf8");
    await rename(tmpPath, SLOTS_PATH);
  } catch (err) {
    await unlink(tmpPath).catch(() => {});
    throw err;
  }
}

function assertHttpsUrl(value, flagName) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid URL for ${flagName}: '${value}'`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`${flagName} must use https:// (got '${value}')`);
  }
}

async function main() {
  const [command = "list", ...rest] = process.argv.slice(2);
  const flags = parseFlags(rest);
  const dryRun = Boolean(flags["dry-run"]);
  const doc = await loadSlotsFile();

  if (command === "list") {
    if (flags.json) {
      console.log(JSON.stringify(doc.slots, null, 2));
      return;
    }
    console.table(
      doc.slots.map((s) => ({
        id: s.id,
        available: s.available,
        price: s.price,
        period: s.period,
        activeSponsor: s.activeSponsor?.name ? `${s.activeSponsor.name} (${s.activeSponsor.href})` : "—",
        endsAt: s.activeSponsor?.endsAt || "—",
        stripeLink: s.stripePaymentLink ? "configured" : "mailto fallback",
      })),
    );
    return;
  }

  if (command === "book") {
    const slotId = typeof flags.slot === "string" ? flags.slot.trim() : "";
    const sponsorName = typeof flags["sponsor-name"] === "string" ? flags["sponsor-name"].trim() : "";
    const sponsorUrl = typeof flags["sponsor-url"] === "string" ? flags["sponsor-url"].trim() : "";
    const tagline = typeof flags.tagline === "string" ? flags.tagline.trim() : "";
    const ctaLabel = typeof flags.cta === "string" ? flags.cta.trim() : "Visit Partner →";
    const days = flags.days ? Number(flags.days) : 31;
    if (!slotId || !sponsorName || !sponsorUrl) {
      throw new Error("Usage: book --slot <id> --sponsor-name \"<Name>\" --sponsor-url \"<https://...>\" [--tagline \"<text>\"] [--days 31]");
    }
    assertHttpsUrl(sponsorUrl, "--sponsor-url");
    const target = doc.slots.find((s) => s.id === slotId);
    if (!target) throw new Error(`Unknown slot '${slotId}'. Run 'list' to view valid ids.`);

    const startsAt = new Date().toISOString();
    const endsAt = Number.isFinite(days) && days > 0
      ? new Date(Date.now() + days * 86_400_000).toISOString()
      : undefined;

    target.available = false;
    target.activeSponsor = {
      name: sponsorName,
      href: sponsorUrl,
      ...(tagline ? { tagline } : {}),
      ctaLabel,
      startsAt,
      ...(endsAt ? { endsAt } : {}),
    };

    await writeSlotsAtomic(doc, dryRun);
    console.log(`[ok] Booked slot '${slotId}' for ${sponsorName} (${sponsorUrl}).`);
    return;
  }

  if (command === "release") {
    const slotId = typeof flags.slot === "string" ? flags.slot.trim() : "";
    if (!slotId) throw new Error("Usage: release --slot <id>");
    const target = doc.slots.find((s) => s.id === slotId);
    if (!target) throw new Error(`Unknown slot '${slotId}'.`);

    target.available = true;
    target.activeSponsor = null;

    await writeSlotsAtomic(doc, dryRun);
    console.log(`[ok] Released slot '${slotId}' back to open inventory.`);
    return;
  }

  if (command === "sweep-expired") {
    const nowMs = Date.now();
    let released = 0;
    for (const slot of doc.slots) {
      if (slot.activeSponsor?.endsAt) {
        const endMs = Date.parse(slot.activeSponsor.endsAt);
        if (Number.isFinite(endMs) && nowMs >= endMs) {
          slot.activeSponsor = null;
          slot.available = true;
          released += 1;
        }
      }
    }
    if (released > 0) {
      await writeSlotsAtomic(doc, dryRun);
    }
    console.log(`[ok] Swept expired slots (${released} released).`);
    return;
  }

  if (command === "set-link") {
    const slotId = typeof flags.slot === "string" ? flags.slot.trim() : "";
    const rawUrl = typeof flags.url === "string" ? flags.url.trim() : "";
    if (!slotId || flags.url === undefined) {
      throw new Error("Usage: set-link --slot <id|all> --url \"<https://buy.stripe.com/...|empty>\" [--price \"<price>\"] [--period \"<period>\"]");
    }
    const nextLink = rawUrl === "empty" ? "" : rawUrl;
    if (nextLink) assertHttpsUrl(nextLink, "--url");

    const targets = slotId === "all" ? doc.slots : doc.slots.filter((s) => s.id === slotId);
    if (targets.length === 0) throw new Error(`Unknown slot '${slotId}'.`);

    for (const slot of targets) {
      slot.stripePaymentLink = nextLink;
      if (typeof flags.price === "string" && flags.price.trim()) slot.price = flags.price.trim();
      if (typeof flags.period === "string" && flags.period.trim()) slot.period = flags.period.trim();
    }

    await writeSlotsAtomic(doc, dryRun);
    console.log(`[ok] Updated Stripe link/pricing on ${targets.length} slot(s).`);
    return;
  }

  throw new Error(`Unknown command '${command}'. Expected: list | book | release | sweep-expired | set-link`);
}

main().catch((err) => {
  console.error("[manage-sponsor-slot]", err instanceof Error ? err.message : String(err));
  process.exit(1);
});

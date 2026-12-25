#!/usr/bin/env node
/**
 * Fails when a visitor-facing JSON file contains "placeholder", "API placeholder",
 * "(sample)", or "SMPL-" ticker tokens.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const FILES = [
  "data/market-prices.json",
  "data/market_snapshot.json",
  "data/daily-briefing.json",
  "data/investment-watchlist.json",
  "data/company-intelligence.json",
  "data/research-library.json",
  "data/sponsor-slots.json",
  "data/advertising.json",
  "public/data/oracle_intelligence.json",
  "public/data/global_positioning.json",
  "public/data/global_inventories.json",
  "public/data/nsta_ukcs.json",
  "public/data/steo.json",
];

const PATTERN = /api placeholder|\bplaceholder\b|\(sample\b|\bSMPL-[A-Z0-9]+/i;
let failed = false;

for (const file of FILES) {
  const text = readFileSync(join(process.cwd(), file), "utf8");
  const match = text.match(PATTERN);
  if (match) {
    console.error(`${file} contains forbidden placeholder/sample text ("${match[0]}") that visitors must not see`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log(`Checked ${FILES.length} visitor-facing data files — zero placeholder or sample strings found.`);

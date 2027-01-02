"use client";

import { useMemo, useSyncExternalStore } from "react";

export const DESK_LIMIT = 6;
export const DESK_OPTIONS = [
  { label: "Brent & WTI", href: "/crude-oil-prices" },
  { label: "US oil stocks", href: "/eia-weekly#seasonal-h" },
  { label: "Trader positions", href: "/tools/positioning" },
  { label: "Release calendar", href: "/calendar" },
  { label: "Morning note", href: "/daily" },
  { label: "Global balance", href: "/tools/balance-engine" },
  { label: "Spreads & refining", href: "/tools/curve-monitor" },
  { label: "Global stocks", href: "/tools/global-inventories" },
  { label: "North Sea tax model", href: "/tools/ukcs-fiscal" },
  { label: "Public data", href: "/tools/public-data-monitor" },
  { label: "What changed", href: "/tools/what-changed" },
  { label: "Supply routes", href: "/tools/supply-news" },
  { label: "EIA event study", href: "/tools/event-study" },
  { label: "Tanker map", href: "/tools/flow-map" },
  { label: "Gas & LNG", href: "/gas-lng" },
  { label: "North Sea fields", href: "/north-sea" },
  { label: "Chartbook", href: "/chartbook" },
  { label: "Watchlist", href: "/watchlist" },
  { label: "Desk Bot", href: "/desk-bot" },
];

const defaults = DESK_OPTIONS.slice(0, 3);
const key = "crude-oracle.desk.v1";
const changed = "crude-oracle:desk-changed";
let session: string | null = null;

// Keep both URL and label under our control, even if saved data is stale or corrupt.
export function readPins(raw: string) {
  if (!raw) return defaults;
  try {
    const values: unknown = JSON.parse(raw);
    if (!Array.isArray(values)) return defaults;
    const allowed = new Set(values);
    const items = DESK_OPTIONS.filter((item) => allowed.has(item.href));
    if (values.length && !items.length) return defaults;
    return items.sort((a, b) => values.indexOf(a.href) - values.indexOf(b.href)).slice(0, DESK_LIMIT);
  } catch {
    return defaults;
  }
}

function snapshot() {
  if (session !== null) return "!" + session;
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "!";
  }
}

function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
  };
}

function save(pins: typeof DESK_OPTIONS) {
  const value = JSON.stringify(pins.map((item) => item.href));
  try {
    window.localStorage.setItem(key, value);
    if (window.localStorage.getItem(key) !== value) throw new Error("Storage unavailable");
    session = null;
  } catch {
    session = value;
  }
  window.dispatchEvent(new Event(changed));
}

export function useDeskPins() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const temporary = raw.startsWith("!");
  const pins = useMemo(() => readPins(temporary ? raw.slice(1) : raw), [raw, temporary]);
  function toggle(href: string) {
    const item = DESK_OPTIONS.find((choice) => choice.href === href);
    if (!item) return;
    if (pins.includes(item)) save(pins.filter((pin) => pin !== item));
    else if (pins.length < DESK_LIMIT) save([...pins, item]);
  }
  function move(index: number, offset: -1 | 1) {
    const next = pins.slice();
    const target = index + offset;
    if (!next[index] || !next[target]) return;
    [next[index], next[target]] = [next[target], next[index]];
    save(next);
  }
  return { pins, temporary, toggle, move, reset: () => save(defaults) };
}

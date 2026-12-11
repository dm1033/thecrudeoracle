import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const ALERT_CONDITIONS = ["eia_wpsr_release", "zscore_beyond_2sigma"] as const;
export type AlertCondition = (typeof ALERT_CONDITIONS)[number];
export const ALERT_SERIES = ["positioning", "what_changed"] as const;
export type AlertSeries = (typeof ALERT_SERIES)[number];

export interface AlertSubscription {
  id: string;
  created_at: string;
  condition: AlertCondition;
  series: AlertSeries | null;
  webhook_url: string | null;
  baseline_week: string | null;
  /** Outbound Slack and email are not sent. A stored webhook is not called. */
  delivery: "not_live";
}

export interface ZScoreHit {
  id: string;
  label: string;
  as_of: string;
  z: number;
}

export interface AlertContext {
  wpsrWeek: string | null;
  positioning: ZScoreHit[];
  whatChanged: ZScoreHit[];
}

export interface AlertEvaluation {
  matched: boolean | null;
  as_of: string | null;
  detail: string;
  hits: ZScoreHit[];
  delivery: "not_live";
}

const Z_BEYOND = 2;

export function subscriptionsPath(): string {
  return process.env.BETA_SUBSCRIPTIONS_PATH?.trim() || path.join(process.cwd(), "data", "beta-subscriptions.json");
}

export function httpsWebhook(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function parseAlertRequest(body: unknown, baselineWeek: string | null, now = new Date()): AlertSubscription | string {
  if (!body || typeof body !== "object") return "Send a JSON object.";
  const record = body as Record<string, unknown>;
  const condition = record.condition;
  if (condition !== "eia_wpsr_release" && condition !== "zscore_beyond_2sigma") {
    return "Condition must be eia_wpsr_release or zscore_beyond_2sigma.";
  }
  let series: AlertSeries | null = null;
  if (condition === "zscore_beyond_2sigma") {
    if (record.series !== "positioning" && record.series !== "what_changed") {
      return "A z-score alert needs series positioning or what_changed.";
    }
    series = record.series;
  }
  if (record.webhook_url != null && record.webhook_url !== "" && httpsWebhook(record.webhook_url) == null) {
    return "A webhook URL, when set, must be https.";
  }
  return {
    id: randomUUID(),
    created_at: now.toISOString(),
    condition,
    series,
    webhook_url: httpsWebhook(record.webhook_url),
    baseline_week: condition === "eia_wpsr_release" ? baselineWeek : null,
    delivery: "not_live",
  };
}

function beyond(hits: ZScoreHit[]): ZScoreHit[] {
  return hits.filter((hit) => Number.isFinite(hit.z) && Math.abs(hit.z) > Z_BEYOND);
}

export function evaluateAlert(subscription: AlertSubscription, context: AlertContext): AlertEvaluation {
  const base = { delivery: "not_live" as const, hits: [] as ZScoreHit[] };
  if (subscription.condition === "eia_wpsr_release") {
    if (!subscription.baseline_week) {
      return { ...base, matched: null, as_of: context.wpsrWeek, detail: "No WPSR week was on the desk when this alert was saved, so a new release cannot be judged." };
    }
    if (!context.wpsrWeek) {
      return { ...base, matched: null, as_of: null, detail: "The desk has no WPSR week to compare. No figure is filled in." };
    }
    const matched = context.wpsrWeek !== subscription.baseline_week;
    return {
      ...base,
      matched,
      as_of: context.wpsrWeek,
      detail: matched
        ? `WPSR week ${context.wpsrWeek} is later than the saved week ${subscription.baseline_week}. This check is not a live price trigger, and it is not delivered.`
        : `WPSR week is still ${context.wpsrWeek}, the week saved with this alert.`,
    };
  }
  const pool = subscription.series === "what_changed" ? context.whatChanged : context.positioning;
  const label = subscription.series === "what_changed" ? "What Changed" : "positioning";
  if (!pool.length) {
    return { ...base, matched: null, as_of: null, detail: `${label} has no comparable z-score in the current file.` };
  }
  const hits = beyond(pool);
  const asOf = pool.map((hit) => hit.as_of).sort().at(-1) ?? null;
  return {
    matched: hits.length > 0,
    as_of: asOf,
    hits,
    delivery: "not_live",
    detail: hits.length
      ? `${hits.length} ${label} series ${hits.length === 1 ? "is" : "are"} beyond 2σ on ${asOf ?? "the file date"}. The comparison uses the series the desk already stores. It is not a live price trigger, and it is not delivered.`
      : `No ${label} series is beyond 2σ. The comparison date is ${asOf ?? "unavailable"}.`,
  };
}

async function readAll(filePath: string): Promise<AlertSubscription[]> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AlertSubscription => {
      if (!item || typeof item !== "object") return false;
      const row = item as AlertSubscription;
      return typeof row.id === "string" && (row.condition === "eia_wpsr_release" || row.condition === "zscore_beyond_2sigma");
    });
  } catch {
    return [];
  }
}

export async function listSubscriptions(filePath = subscriptionsPath()): Promise<AlertSubscription[]> {
  return readAll(filePath);
}

export async function saveSubscription(subscription: AlertSubscription, filePath = subscriptionsPath()): Promise<AlertSubscription[] | null> {
  const current = await readAll(filePath);
  if (current.length >= 100) return null;
  const next = [...current, subscription];
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(next, null, 2));
  await rename(temporary, filePath);
  return next;
}

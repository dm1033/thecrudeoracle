import { crowdingSpreadAllowed, type GlobalPositioningFeed } from "@/lib/cot-positioning";
import type { NstaUkcsFeed } from "@/lib/nsta-ukcs";

/** One label for an NSTA `YYYY-MM` vintage. */
export function monthLabel(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

export function signedSigma(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const text = value.toFixed(2);
  return `${value > 0 ? "+" : ""}${text}σ`;
}

export function yoyClause(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return "a year-on-year change is not in this file";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct}% year-on-year`;
}

export function positioningModuleCopy(feed: GlobalPositioningFeed): { eyebrow: string; body: string } {
  const wti = feed.contracts.find((contract) => contract.id === "cftc-wti");
  const brent = feed.contracts.find((contract) => contract.id === "ice-brent");
  const wtiDate = wti?.report_date ?? feed.as_of;
  const brentDate = brent?.report_date ?? feed.as_of;
  const sameCycle = crowdingSpreadAllowed(brent?.report_date, wti?.report_date);
  return {
    eyebrow: `NYMEX WTI COT · report ${wtiDate}`,
    body: sameCycle
      ? `Same 52-week managed-money Z-score as the tape: NYMEX WTI ${signedSigma(wti?.zscore_52w)} (contract 067651, report ${wtiDate}). ICE Brent ${signedSigma(brent?.zscore_52w)} (report ${brentDate}).`
      : `Same 52-week managed-money Z-score as the tape: NYMEX WTI ${signedSigma(wti?.zscore_52w)} (contract 067651, report ${wtiDate}). ICE Brent ${signedSigma(brent?.zscore_52w)} (report ${brentDate}) is from an earlier ICE cycle, so the Brent–WTI crowding spread is withheld.`,
  };
}

export function ukcsModuleCopy(nsta: NstaUkcsFeed): { eyebrow: string; body: string; month: string } {
  const month = monthLabel(nsta.summary.period || nsta.as_of);
  return {
    month,
    eyebrow: `UK NSTA PPRS · ${month} · ${nsta.summary.active_fields} fields`,
    body: `Field and operator rankings (${nsta.summary.total_kboed.toFixed(1)} kboe/d in ${month}) and the interactive 78% EPL calculator.`,
  };
}

export function ukcsProductionAnswer(nsta: NstaUkcsFeed): string {
  const month = monthLabel(nsta.summary.period || nsta.as_of);
  const { summary } = nsta;
  return `Per official North Sea Transition Authority (NSTA) Petroleum Production Reporting System (PPRS) field returns on this page, UKCS production in ${month} averaged ${summary.total_kboed.toFixed(1)} kboe/d across ${summary.active_fields} active reporting fields (${summary.liquids_kbd.toFixed(1)} kb/d of liquids and ${summary.gas_mmscfd.toFixed(1)} MMscf/d of gas), ${yoyClause(summary.yoy_total_pct_change)}.`;
}

export function operatorCrossReference(nsta: NstaUkcsFeed): string {
  const month = monthLabel(nsta.summary.period || nsta.as_of);
  const operators = nsta.top_operators
    .slice(0, 5)
    .map((row) => `${row.operator_group} ${row.total_kboed.toFixed(1)} kboe/d`)
    .join(" · ");
  return `NSTA PPRS ${month} (${nsta.summary.active_fields} fields, ${nsta.summary.total_kboed.toFixed(1)} kboe/d): ${operators}.`;
}

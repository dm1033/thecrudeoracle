import { formatPriceDate } from "@/lib/price-stamp";

export interface TapeQuote {
  price: number;
  daily_change: number;
  last_updated: string;
}

export interface TapeStockPrint {
  millionBarrels: number;
  changeMillionBarrels: number | null;
  weekEnding: string;
}

export interface TapeCotPrint {
  net: number;
  netChange: number | null;
  reportDate: string;
}

export interface TapeCellModel {
  label: string;
  value: string;
  delta: string | null;
  asOf?: string | null;
  title?: string | null;
}

const UNAVAILABLE = "unavailable";

function money(value: number): string {
  return `$${value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function signedPct(value: number): string {
  const text = `${value.toFixed(2)}%`;
  return value > 0 ? `+${text}` : text;
}

function signedMb(value: number): string {
  const text = `${value.toFixed(1)} mb`;
  return value > 0 ? `+${text}` : text;
}

function signedLots(value: number): string {
  const text = `${value.toLocaleString("en-GB")} lots`;
  return value > 0 ? `+${text}` : text;
}

function reading(value: string | null): Pick<TapeCellModel, "value" | "title"> {
  if (value == null) return { value: UNAVAILABLE, title: "Data temporarily unavailable" };
  return { value, title: null };
}

export function buildTickerTape(args: {
  brent: TapeQuote | null;
  wti: TapeQuote | null;
  henry: TapeQuote | null;
  stocks: TapeStockPrint | null;
  cot: TapeCotPrint | null;
}): TapeCellModel[] {
  const { brent, wti, henry, stocks, cot } = args;
  const brentDay = brent?.last_updated.slice(0, 10) ?? null;
  const wtiDay = wti?.last_updated.slice(0, 10) ?? null;
  const sameDay = Boolean(brent && wti && brentDay && brentDay === wtiDay);
  const spread = sameDay && brent && wti ? Math.round((brent.price - wti.price) * 100) / 100 : null;

  return [
    {
      label: "BRN",
      ...reading(brent ? money(brent.price) : null),
      delta: brent ? signedPct(brent.daily_change) : null,
      asOf: brent ? formatPriceDate(brent.last_updated) : null,
    },
    {
      label: "WTI",
      ...reading(wti ? money(wti.price) : null),
      delta: wti ? signedPct(wti.daily_change) : null,
      asOf: wti ? formatPriceDate(wti.last_updated) : null,
    },
    {
      label: "BRN-WTI",
      ...reading(spread != null ? money(spread) : null),
      delta: null,
      asOf: sameDay && brent ? formatPriceDate(brent.last_updated) : null,
    },
    {
      label: "HH",
      ...reading(henry ? money(henry.price) : null),
      delta: henry ? signedPct(henry.daily_change) : null,
      asOf: henry ? formatPriceDate(henry.last_updated) : null,
    },
    {
      label: "US CRUDE STKS",
      ...reading(stocks ? `${stocks.millionBarrels.toFixed(1)} mb` : null),
      delta: stocks?.changeMillionBarrels == null ? null : signedMb(stocks.changeMillionBarrels),
      asOf: stocks ? formatPriceDate(`${stocks.weekEnding}T00:00:00Z`) : null,
    },
    {
      label: "WTI MM NET",
      ...reading(cot ? `${cot.net.toLocaleString("en-GB")} lots` : null),
      delta: cot?.netChange == null ? null : signedLots(cot.netChange),
      asOf: cot ? formatPriceDate(`${cot.reportDate}T00:00:00Z`) : null,
    },
  ];
}

export const TICKER_DELAYED_BADGE = "DELAYED OFFICIAL DATA";

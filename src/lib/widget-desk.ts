import { getPublishedPrices, type PublishedPrices } from "@/lib/published-prices";
import { getEiaWeekly, type WeeklyFeed } from "@/lib/eia-weekly";
import { getMarketSnapshot, type MarketSnapshot } from "@/lib/market-snapshot";
import { formatPriceDate, priceFigureShown } from "@/lib/price-stamp";
import { formatSteoMonth, getSteoFeed, steoVerifiedAt, type SteoFeed } from "@/lib/steo";
import type { MarketPrice } from "@/lib/data";
import { WIDGET_DELAYED_NOTICE } from "@/lib/widget-meta";

export {
  WIDGET_DELAYED_NOTICE,
  WIDGET_MANIFEST_PATH,
  WIDGET_PATH,
  WIDGET_URL,
} from "@/lib/widget-meta";

export interface WidgetQuote {
  label: string;
  value: string | null;
  unit: string;
  change: string | null;
  asOf: string | null;
  source: string;
  note: string | null;
  asOfPrefix: string;
}

export interface WidgetDesk {
  delayedNotice: string;
  brent: WidgetQuote;
  wti: WidgetQuote;
  spread: WidgetQuote;
  henryHub: WidgetQuote;
  crudeStocks: WidgetQuote;
  wtiManagedMoney: WidgetQuote;
  steoBalance: WidgetQuote;
}

function money(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function signed(value: number, digits = 2): string {
  const text = value.toFixed(digits);
  return value > 0 ? `+${text}` : text;
}

function emptyQuote(label: string, unit: string, source: string): WidgetQuote {
  return { label, value: null, unit, change: null, asOf: null, source, note: null, asOfPrefix: "As of" };
}

function quoteFromPrice(label: string, price: MarketPrice | undefined, unit: string, source: string): WidgetQuote {
  if (!price || !priceFigureShown(price)) return emptyQuote(label, unit, source);
  return {
    label,
    value: money(price.price),
    unit,
    change: `${signed(price.daily_change)}%`,
    asOf: formatPriceDate(price.last_updated),
    source: price.data_type === "delayed" ? source : "Published desk mark",
    note: null,
    asOfPrefix: "As of",
  };
}

/** Pure assembly of the phone desk from feeds the site already reads. */
export function buildWidgetDesk(input: {
  prices: PublishedPrices;
  weekly: WeeklyFeed | null;
  snapshot: MarketSnapshot;
  steo: SteoFeed | null;
}): WidgetDesk {
  const quote = (ticker: string) => input.prices.prices.find((item) => item.ticker === ticker);
  const brent = quote("BRN");
  const wti = quote("WTI");
  const henry = quote("HH");
  const brentShown = brent && priceFigureShown(brent) ? brent : undefined;
  const wtiShown = wti && priceFigureShown(wti) ? wti : undefined;
  const brentDay = brentShown?.last_updated.slice(0, 10) ?? null;
  const wtiDay = wtiShown?.last_updated.slice(0, 10) ?? null;
  const sameDay = Boolean(brentShown && wtiShown && brentDay && brentDay === wtiDay);

  const crude = input.weekly?.report.lines.find((line) => line.seriesId === "WCESTUS1") ?? null;
  const fileStocks = input.snapshot.eia.rows[0] ?? null;
  const cot = input.snapshot.cftc.rows[0] ?? null;
  const balance = input.steo?.balance ?? null;

  const stocksMillion = crude?.millionBarrels ?? fileStocks?.millionBarrels ?? null;
  const stocksChange = crude ? crude.changeMillionBarrels : (fileStocks?.changeMillionBarrels ?? null);
  const stocksWeek = crude?.weekEnding ?? fileStocks?.weekEnding ?? null;

  return {
    delayedNotice: WIDGET_DELAYED_NOTICE,
    brent: quoteFromPrice("Brent", brentShown, "$/bbl", "Delayed EIA spot RBRTE"),
    wti: quoteFromPrice("WTI", wtiShown, "$/bbl", "Delayed EIA spot RWTC"),
    spread: {
      label: "Brent–WTI",
      value:
        sameDay && brentShown && wtiShown
          ? money(Math.round((brentShown.price - wtiShown.price) * 100) / 100)
          : null,
      unit: "$/bbl",
      change: null,
      asOf: sameDay && brentShown ? formatPriceDate(brentShown.last_updated) : null,
      source: "Delayed EIA spot spread",
      note: sameDay ? null : "Shown only when Brent and WTI share a trade date",
      asOfPrefix: "As of",
    },
    henryHub: quoteFromPrice("Henry Hub", henry, "$/MMBtu", "Delayed EIA spot RNGWHHD"),
    crudeStocks: {
      label: "US crude stocks",
      value: stocksMillion == null ? null : stocksMillion.toFixed(1),
      unit: "million bbl",
      change: stocksChange == null ? null : `${signed(stocksChange, 1)} mb`,
      asOf: stocksWeek ? formatPriceDate(`${stocksWeek}T00:00:00Z`) : null,
      source: "EIA WPSR WCESTUS1",
      note: null,
      asOfPrefix: "Week ending",
    },
    wtiManagedMoney: {
      label: "WTI managed money",
      value: cot ? cot.net.toLocaleString("en-GB") : null,
      unit: "contracts net",
      change:
        cot?.netChange == null
          ? null
          : `${cot.netChange > 0 ? "+" : ""}${cot.netChange.toLocaleString("en-GB")}`,
      asOf: cot ? formatPriceDate(`${cot.reportDate}T00:00:00Z`) : null,
      source: "CFTC COT",
      note: null,
      asOfPrefix: "Report date",
    },
    steoBalance: {
      label: "STEO implied balance",
      value: balance ? signed(balance.balance) : null,
      unit: balance?.unit ?? "mb/d",
      change: null,
      asOf: input.steo ? formatPriceDate(steoVerifiedAt(input.steo)) : null,
      source: "EIA STEO",
      note: balance ? `${formatSteoMonth(balance.period)} estimate` : null,
      asOfPrefix: "Released",
    },
  };
}

/** Reads the same cached/snapshot feeds as the rest of the desk. Never invents a figure. */
export async function loadWidgetDesk(): Promise<WidgetDesk> {
  const [prices, weekly, steo] = await Promise.all([getPublishedPrices(), getEiaWeekly(), getSteoFeed()]);
  return buildWidgetDesk({
    prices,
    weekly,
    snapshot: getMarketSnapshot(),
    steo,
  });
}

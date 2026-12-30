import type { MarketPrice } from "@/lib/data";
import DataMeta from "@/components/DataMeta";
import FiveYearRange from "@/components/FiveYearRange";
import PriceStamp from "@/components/PriceStamp";
import { cardReleaseStatus } from "@/lib/card-freshness";
import { nextEiaSpotUpdate } from "@/lib/release-calendar";
import type { FiveYearContext } from "@/lib/five-year";
import {
  EIA_SPOT_STALE_AFTER_HOURS,
  isPlaceholderPrice,
  LICENSED_DATA_REQUIRED,
  priceFigureTooOld,
  priceSourceLabel,
} from "@/lib/price-stamp";

function Change({ label, value }: { label: string; value: number }) {
  const color = value > 0 ? "text-gain" : value < 0 ? "text-loss" : "text-steel-500";
  const sign = value > 0 ? "+" : "";
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-steel-500">{label}</div>
      <div className={`num text-sm font-semibold ${color}`}>
        {sign}
        {value.toFixed(2)}%
      </div>
    </div>
  );
}

export default function MarketCard({
  price,
  fiveYear,
}: {
  price: MarketPrice;
  fiveYear?: FiveYearContext | null;
}) {
  if (isPlaceholderPrice(price)) {
    return (
      <div className="card">
        <h3 className="text-sm font-semibold text-white">{price.asset}</h3>
        <div className="font-mono text-xs text-steel-500">{price.ticker}</div>
        <p className="mt-4 text-sm font-semibold leading-relaxed text-steel-200">{LICENSED_DATA_REQUIRED}</p>
      </div>
    );
  }
  if (priceFigureTooOld(price.last_updated)) return null;
  const sourceLabel = priceSourceLabel(price);
  const eia = sourceLabel === "EIA";
  const status = eia ? cardReleaseStatus("eia-spot", price.last_updated) : null;
  return (
    <div className="card card-hover">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{price.asset}</h3>
          <div className="font-mono text-xs text-steel-500">{price.ticker}</div>
        </div>
        <div className="text-right">
          <div className="num text-xl font-bold text-white">{price.price.toLocaleString("en-GB")}</div>
          <div className="text-xs text-steel-500">{price.currency}</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Change label="Daily" value={price.daily_change} />
        <Change label="Weekly" value={price.weekly_change} />
        <Change label="Monthly" value={price.monthly_change} />
      </div>
      {fiveYear ? <FiveYearRange context={fiveYear} /> : null}
      <PriceStamp
        lastUpdated={price.last_updated}
        sourceLabel={sourceLabel}
        nextEiaUpdate={eia ? nextEiaSpotUpdate(new Date()).label : null}
      />
      <DataMeta
        source={price.source}
        sourceUrl={price.source_url}
        lastUpdated={price.last_updated}
        dataType={price.data_type}
        staleAfterHours={eia ? EIA_SPOT_STALE_AFTER_HOURS : undefined}
        dataDate={status?.periodLabel}
        nextRelease={status?.nextRelease}
        latestOfficial={status?.latestOfficial}
        missedRelease={status?.missedRelease}
      />
    </div>
  );
}

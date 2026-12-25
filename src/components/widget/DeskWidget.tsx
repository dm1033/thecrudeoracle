import Link from "next/link";
import PresentedBy from "@/components/PresentedBy";
import WidgetActions from "@/components/widget/WidgetActions";
import WidgetRegister from "@/components/widget/WidgetRegister";
import type { WidgetDesk, WidgetQuote } from "@/lib/widget-desk";

const DEEP_LINKS = [
  { href: "/eia-weekly", label: "EIA Weekly" },
  { href: "/tools/positioning", label: "Positioning" },
  { href: "/tools/balance-engine", label: "Balance Engine" },
  { href: "/crude-oil-prices", label: "Crude Prices" },
] as const;

function QuoteCard({ quote, large = false }: { quote: WidgetQuote; large?: boolean }) {
  return (
    <article className="border border-border-hairline bg-surface-1 px-3 py-3">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">{quote.label}</p>
      {quote.value ? (
        <p className={`num mt-1 font-semibold text-ink-primary ${large ? "text-3xl" : "text-2xl"}`}>
          {quote.value}
          <span className="ml-1 text-xs font-normal text-ink-muted">{quote.unit}</span>
        </p>
      ) : (
        <p className="mt-1 text-sm text-ink-secondary">Unavailable</p>
      )}
      <p className="mt-1 font-mono text-[11px] text-ink-secondary">
        {quote.change ? <span>{quote.change}</span> : null}
        {quote.change && quote.asOf ? <span> · </span> : null}
        {quote.note ? <span>{quote.note}</span> : null}
        {quote.note && quote.asOf ? <span> · </span> : null}
        {quote.asOf ? (
          <span>
            {quote.asOfPrefix} {quote.asOf}
          </span>
        ) : null}
      </p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">{quote.source}</p>
    </article>
  );
}

export default function DeskWidget({ desk }: { desk: WidgetDesk }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
      <WidgetRegister />
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass">The Crude Oracle</p>
          <h1 className="mt-1 font-serif text-2xl text-ink-primary">Desk widget</h1>
        </div>
        <Link
          href="/"
          className="min-h-11 border border-border-strong px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary"
        >
          Full desk
        </Link>
      </header>
      <p className="text-xs leading-relaxed text-ink-secondary">{desk.delayedNotice}</p>

      <section aria-label="Delayed spot prices" className="grid grid-cols-2 gap-2">
        <QuoteCard quote={desk.brent} large />
        <QuoteCard quote={desk.wti} large />
        <QuoteCard quote={desk.spread} />
        <QuoteCard quote={desk.henryHub} />
      </section>

      <section aria-label="Stocks, positioning and STEO balance" className="grid gap-2">
        <QuoteCard quote={desk.crudeStocks} />
        <QuoteCard quote={desk.wtiManagedMoney} />
        <QuoteCard quote={desk.steoBalance} />
      </section>

      <nav aria-label="Full tools" className="grid grid-cols-2 gap-2">
        {DEEP_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-h-11 items-center justify-center border border-border-strong px-2 py-2 text-center font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-primary"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <WidgetActions />
      <PresentedBy location="widget" />
      <p className="text-[11px] leading-relaxed text-ink-muted">
        Delayed public EIA, CFTC and STEO prints for information only. Not financial advice.{" "}
        <Link href="/data-disclaimer" className="underline">
          Data disclaimer
        </Link>
        .
      </p>
    </div>
  );
}

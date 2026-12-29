"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import BrandMark from "@/components/BrandMark";
import { AdvertiseCtaLink } from "@/components/analytics-events";
import { CHOKEPOINTS } from "@/lib/chokepoints";
import { sponsorAdvertiseHref } from "@/lib/sponsor-slots";
import { TICKER_DELAYED_BADGE } from "@/lib/ticker-tape";

const DeskTerminal = dynamic(() => import("@/components/desk-bot/DeskTerminal"), {
  ssr: false,
  loading: () => <p className="p-4 font-mono text-xs text-ink-secondary">Loading Desk Bot terminal…</p>,
});

export interface TapeCell {
  label: string;
  value: string;
  delta: string | null;
  /** Trade date or week-ending date, when the figure has one. */
  asOf?: string | null;
  /** Set when the figure could not be read. */
  title?: string | null;
}

const NAV = [
  { label: "Desk", href: "/dashboard" },
  { label: "Phone Widget", href: "/widget" },
  { label: "Prices", href: "/crude-oil-prices" },
  { label: "EIA Weekly", href: "/eia-weekly" },
  { label: "Positioning", href: "/tools/positioning" },
  { label: "North Sea", href: "/north-sea" },
  { label: "Chartbook", href: "/chartbook" },
  { label: "Tools", href: "/tools" },
  { label: "Watchlist", href: "/watchlist" },
  { label: "Research", href: "/research-library" },
];

const ROUTES = [
  ...NAV,
  { label: "Home", href: "/" },
  { label: "Daily Note", href: "/daily" },
  { label: "Daily Briefing", href: "/daily-briefing" },
  { label: "Subscribe", href: "/subscribe" },
  { label: "Company Intelligence", href: "/company-intelligence" },
  { label: "Gas / LNG", href: "/gas-lng" },
  { label: "OPEC supply", href: "/opec-supply-risk" },
  { label: "Global inventories", href: "/tools/global-inventories" },
  { label: "UKCS fiscal model", href: "/tools/ukcs-fiscal" },
  { label: "Curve monitor", href: "/tools/curve-monitor" },
  { label: "Supply news", href: "/tools/supply-news" },
  { label: "Balance engine", href: "/tools/balance-engine" },
  { label: "Desk Bot", href: "/desk-bot" },
  { label: "Data sources", href: "/data-sources" },
  { label: "Advertise", href: "/advertise" },
];

const ZONES = [
  { id: "UTC", zone: "UTC", label: "UTC" },
  { id: "LDN", zone: "Europe/London", label: "LDN" },
  { id: "NYK", zone: "America/New_York", label: "NYK" },
  { id: "HOU", zone: "America/Chicago", label: "HOU" },
  { id: "SGP", zone: "Asia/Singapore", label: "SGP" },
];

function clock(zone: string, now: Date): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(now);
}

function sessionOpen(zone: string, now: Date): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: zone }).format(now));
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: zone }).format(now);
  if (day === "Sat" || day === "Sun") return false;
  return hour >= 8 && hour < 17;
}

function deltaTone(delta: string): string {
  if (delta.startsWith("-") || delta.startsWith("−")) return "news-tape-down";
  if (delta.startsWith("+")) return "news-tape-up";
  return "news-tape-flat";
}

function TapeRun({ tape, copy }: { tape: TapeCell[]; copy: "lead" | "repeat" }) {
  return (
    <div className="news-tape-run" aria-hidden={copy === "repeat" ? true : undefined}>
      {tape.map((cell) => (
        <span key={`${copy}-${cell.label}`} className="news-tape-item">
          <span className="news-tape-label">{cell.label}</span>
          <span className="news-tape-value num" title={cell.title ?? undefined}>
            {cell.value}
          </span>
          {cell.delta ? <span className={`num ${deltaTone(cell.delta)}`}>{cell.delta}</span> : null}
          {cell.asOf ? <span className="news-tape-asof num">{cell.asOf}</span> : null}
        </span>
      ))}
    </div>
  );
}

export default function TerminalChrome({ tape, notice, children }: { tape: TapeCell[]; notice?: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [drawerCommand, setDrawerCommand] = useState("");

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((current) => !current);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j" && pathname !== "/desk-bot") {
        event.preventDefault();
        setDrawer((current) => !current);
      }
      if (event.key === "Escape") {
        setPalette(false);
        setDrawer(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname]);

  if (pathname === "/widget") {
    return <>{children}</>;
  }

  function go(href: string) {
    setPalette(false);
    router.push(href);
  }

  function runCommand(command: string) {
    setPalette(false);
    if (pathname === "/desk-bot") {
      router.push(`/desk-bot?cmd=${encodeURIComponent(command)}`);
      return;
    }
    setDrawerCommand(command);
    setDrawer(true);
  }

  return (
    <>
      <div className="no-print sticky top-0 z-40 border-b border-border-hairline bg-canvas">
        <div className="news-tape" role="region" aria-label="Delayed market tape">
          <span className={`news-tape-bug ${notice ? "news-tape-bug-down" : ""}`}>
            {notice ? "NO DATA" : TICKER_DELAYED_BADGE}
          </span>
          <div className="news-tape-viewport">
            <div className="news-tape-track">
              {notice ? (
                <div className="news-tape-run">
                  <span className="news-tape-item">{notice}</span>
                </div>
              ) : (
                <>
                  <TapeRun tape={tape} copy="lead" />
                  <TapeRun tape={tape} copy="repeat" />
                </>
              )}
            </div>
          </div>
          <div className="news-tape-clocks">
            {now &&
              ZONES.map((item) => (
                <span key={item.id} className="news-tape-clock">
                  <span className={`news-tape-dot ${sessionOpen(item.zone, now) ? "news-tape-dot-open" : ""}`} />
                  {item.label} {clock(item.zone, now)}
                </span>
              ))}
          </div>
        </div>
        <header className="flex h-11 items-center gap-4 px-4">
          <Link href="/" aria-label="Crude Oracle home" className="flex min-w-0 items-center gap-2 lg:shrink-0">
            <BrandMark alt="" priority className="h-7 w-auto" sizes="32px" />
            <span className="hidden font-sans text-xs font-semibold uppercase tracking-[0.14em] text-ink-primary min-[410px]:inline">Crude Oracle</span>
          </Link>
          <nav aria-label="Main navigation" className="hidden min-w-0 overflow-x-auto lg:block">
            <ul className="flex items-center gap-1 whitespace-nowrap">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={`block border-b-2 px-2 py-2 text-xs font-semibold uppercase tracking-[0.08em] ${pathname === item.href ? "border-brass text-brass" : "border-transparent text-ink-secondary hover:text-ink-primary"}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
            <button
              type="button"
              aria-label="Search routes, series and tools"
              className="border border-border-strong px-2 py-1 font-mono text-xs tracking-[0.08em] text-ink-secondary hover:text-ink-primary"
              onClick={() => setPalette(true)}
            >
              SEARCH ⌘K
            </button>
            {pathname !== "/desk-bot" && (
              <button
                type="button"
                aria-label="Open Desk Bot query drawer"
                className="border border-border-strong px-2 py-1 font-mono text-xs tracking-[0.08em] text-ink-secondary hover:text-ink-primary"
                onClick={() => setDrawer(true)}
              >
                ASK DESK ⌘J
              </button>
            )}
            <AdvertiseCtaLink
              href={sponsorAdvertiseHref("header")}
              location="header"
              className="hidden border border-border-strong px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink-primary hover:text-brass sm:inline-block"
            >
              ADVERTISE
            </AdvertiseCtaLink>
            <Link
              href="/daily-briefing"
              className="hidden border border-border-strong px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink-primary hover:text-brass sm:inline-block"
            >
              BRIEFING
            </Link>
            <Link
              href="/subscribe"
              className="hidden bg-brass px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-canvas hover:opacity-90 sm:inline-block"
            >
              SUBSCRIBE
            </Link>
          </div>
        </header>
        <nav aria-label="Mobile" className="flex gap-3 overflow-x-auto border-t border-border-hairline px-3 py-2 lg:hidden">
          {[{ label: "Subscribe", href: "/subscribe" }, { label: "Briefing", href: "/daily-briefing" }, { label: "Advertise", href: "/advertise" }, ...NAV].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`whitespace-nowrap font-mono text-xs uppercase tracking-[0.08em] ${
                pathname === item.href ? "font-bold text-brass" : "text-ink-secondary"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      {children}
      {palette && (
        <div className="fixed inset-0 z-50 bg-canvas/80" onClick={() => setPalette(false)}>
          <div className="mx-auto mt-24 max-w-xl border border-border-strong bg-surface-1" onClick={(event) => event.stopPropagation()}>
            <Command label="Terminal command palette">
              <Command.Input placeholder="Route, series, chokepoint, or slash command" className="w-full border-b border-border-hairline bg-transparent px-3 py-3 font-mono text-sm text-ink-primary outline-none" />
              <Command.List className="max-h-80 overflow-auto p-2">
                <Command.Group heading="Routes">
                  {ROUTES.map((item) => (
                    <Command.Item key={item.href} value={`${item.label} ${item.href}`} onSelect={() => go(item.href)} className="cursor-pointer px-2 py-1.5 text-sm text-ink-secondary aria-selected:bg-surface-3 aria-selected:text-ink-primary">
                      {item.label}
                    </Command.Item>
                  ))}
                </Command.Group>
                <Command.Group heading="Chokepoints">
                  {CHOKEPOINTS.map((item) => (
                    <Command.Item key={item.id} value={`${item.name} ${item.id}`} onSelect={() => runCommand(`/chokepoint ${item.id}`)} className="cursor-pointer px-2 py-1.5 text-sm text-ink-secondary aria-selected:bg-surface-3 aria-selected:text-ink-primary">
                      {item.name}
                    </Command.Item>
                  ))}
                </Command.Group>
                <Command.Group heading="Desk commands">
                  {["/cot-global", "/ukcs-fields", "/global-stocks", "/eia-summary", "/spread brent-wti", "/balance-global"].map((command) => (
                    <Command.Item key={command} value={command} onSelect={() => runCommand(command)} className="cursor-pointer px-2 py-1.5 font-mono text-xs text-brass aria-selected:bg-surface-3">
                      {command}
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </div>
        </div>
      )}
      {drawer && pathname !== "/desk-bot" && (
        <aside aria-label="Desk Bot" className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border-strong bg-canvas">
          <div className="flex h-11 items-center justify-between border-b border-border-hairline px-4">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink-primary">Desk Bot</span>
            <button type="button" className="font-mono text-xs text-ink-secondary" onClick={() => setDrawer(false)}>
              CLOSE
            </button>
          </div>
          <div className="flex-1 overflow-auto">
            <DeskTerminal initialCommand={drawerCommand} compact />
          </div>
        </aside>
      )}
    </>
  );
}

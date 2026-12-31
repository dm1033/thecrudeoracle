"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { track } from "@vercel/analytics";
import { Command } from "cmdk";
import { useDeskPins } from "@/lib/desk-pins";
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

const PRIMARY = ["/dashboard", "/crude-oil-prices", "/eia-weekly", "/tools/positioning", "/tools"];
const MORE = [...NAV.filter(item => !PRIMARY.includes(item.href)), { label: "Calendar", href: "/calendar" }, { label: "Tanker map", href: "/tools/flow-map" }];
const ROUTES = [
  ...NAV,
  { label: "Release calendar", href: "/calendar" },
  { label: "Tanker map", href: "/tools/flow-map" },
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

function TapeRun({ tape }: { tape: TapeCell[] }) {
  return (
    <div className="news-tape-run">
      {tape.map((cell) => (
        <span key={cell.label} className="news-tape-item">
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
  const { pins } = useDeskPins();
  const [menu, setMenu] = useState(false);
  const menuArea = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const desktopToggle = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => { setMenu(false); setPalette(false); setDrawer(false); }, [pathname]);
  useEffect(() => {
    if (!menu) return;
    const closeOutside = (event: Event) => {
      if (!menuArea.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [menu]);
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
        setMenu(false);
        setDrawer(false);
        setPalette((current) => !current);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j" && pathname !== "/desk-bot") {
        event.preventDefault();
        setMenu(false);
        setPalette(false);
        setDrawer((current) => !current);
      }
      if (event.key === "Escape") {
        if (menu) (toggle.current?.offsetWidth ? toggle : desktopToggle).current?.focus();
        setMenu(false);
        setPalette(false);
        setDrawer(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname, menu]);

  if (pathname === "/widget") {
    return <>{children}</>;
  }

  function go(href: string) {
    setPalette(false);
    if (href === "/advertise") {
      const target = sponsorAdvertiseHref("command_palette");
      track("advertise_cta_click", { location: "command_palette", href: target });
      router.push(target);
      return;
    }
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
      <div className="no-print masthead">
        <header className="container-site mast-row" ref={menuArea}>
          <Link href="/" aria-label="Crude Oracle home" className="wordmark">
            <BrandMark alt="" priority className="h-10 w-auto" sizes="40px" />
            <span>The Crude Oracle</span>
          </Link>
          <nav aria-label="Main navigation" className="primary-routes">
            {NAV.filter(item => PRIMARY.includes(item.href)).map(item =>
              <Link prefetch={false} key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>{item.label}</Link>
            )}
            <button type="button" aria-expanded={menu} aria-controls="desk-more" ref={desktopToggle} onClick={() => setMenu(!menu)}>
              More <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
            </button>
            <div id="desk-more" className="route-popover" hidden={!menu}>
              {MORE.map(item => <Link prefetch={false} key={item.href} href={item.href} onClick={() => setMenu(false)}>{item.label}</Link>)}
            </div>
          </nav>
          <div className="mast-actions">
            <button type="button" aria-label="Search routes, series and tools" title="Search (Ctrl or ⌘ K)" onClick={() => setPalette(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>
            </button>
            {pathname !== "/desk-bot" && (
              <button type="button" className="ask-link" title="Ask Desk (Ctrl or ⌘ J)" aria-label="Open Desk Bot query drawer" onClick={() => setDrawer(true)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18v13H9l-6 4zM7 9h10M7 13h6"/></svg>Ask Desk
              </button>
            )}
            <AdvertiseCtaLink href={sponsorAdvertiseHref("header")} location="header" className="brief-link">
              ADVERTISE
            </AdvertiseCtaLink>
            <Link href="/daily-briefing" prefetch={false} className="brief-link">
              BRIEFING
            </Link>
            <Link href="/subscribe" prefetch={false} className="subscribe-link">
              SUBSCRIBE
            </Link>
            <button type="button" className="menu-button" ref={toggle} aria-expanded={menu} aria-controls="mobile-routes" aria-label="Menu" onClick={() => setMenu(!menu)}>
              <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={menu ? "M5 5l14 14M19 5 5 19" : "M2 5h20M2 12h20M2 19h20"}/></svg>
            </button>
          </div>
          <nav aria-label="Mobile" id="mobile-routes" className="mobile-routes" hidden={!menu} onClick={() => setMenu(false)}>
            <AdvertiseCtaLink href={sponsorAdvertiseHref("header")} location="header">Advertise</AdvertiseCtaLink>
            {[{ label: "Subscribe", href: "/subscribe" }, { label: "Briefing", href: "/daily-briefing" }, ...NAV, ...MORE.slice(-2)].map(item => (
              <Link prefetch={false} key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>{item.label}</Link>
            ))}
          </nav>
        </header>
        <div className="news-tape" role="region" aria-label="Delayed market tape">
          <div className="container-site tape-row">
            <Link href="/data-sources" className="news-tape-bug">{notice ? "No data" : TICKER_DELAYED_BADGE}</Link>
            <div className="news-tape-viewport" ref={scroller} tabIndex={0} aria-label="Market figures, scroll for more">
              {notice || <TapeRun tape={tape} />}
            </div>
            <div className="tape-step">
              {[-1,1].map(dir => <button key={dir} type="button" aria-label={dir === 1 ? "Next market figures" : "Previous market figures"} onClick={() => {
                const rail = scroller.current;
                if (!rail) return;
                const items = Array.from(rail.querySelectorAll<HTMLElement>(".news-tape-item"));
                const steps = items.map(item => item.offsetLeft);
                rail.scrollLeft = (dir === 1 ? steps.find(x => x > rail.scrollLeft + 2) : steps.reverse().find(x => x < rail.scrollLeft - 2)) ?? (dir === 1 ? rail.scrollWidth : 0);
              }}>{dir === 1 ? "›" : "‹"}</button>)}
            </div>
            <div className="news-tape-clocks">
              {ZONES.map(item => <span key={item.id} className="news-tape-clock">
                <span className={now && sessionOpen(item.zone, now) ? "session-open" : ""} />
                {item.label} {now ? clock(item.zone, now) : "–:–"}
              </span>)}
            </div>
          </div>
        </div>
      </div>
      {children}
      {palette && (
        <div className="fixed inset-0 z-50 bg-canvas/80" onClick={() => setPalette(false)}>
          <div className="mx-auto mt-24 max-w-xl border border-border-strong bg-surface-1" onClick={(event) => event.stopPropagation()}>
            <Command label="Terminal command palette">
              <Command.Input autoFocus placeholder="Route, series, chokepoint, or slash command" className="w-full border-b border-border-hairline bg-transparent px-3 py-3 font-mono text-sm text-ink-primary outline-none" />
              <Command.List className="max-h-80 overflow-auto p-2">
                <Command.Empty className="p-4 text-sm">No matching tool. Try “Brent” or “calendar”.</Command.Empty>
                {pins.length > 0 && <Command.Group heading="My Desk">
                  {pins.map(item => <Command.Item key={item.href} value={"Pinned " + item.label + " " + item.href} onSelect={() => go(item.href)} className="cursor-pointer px-2 py-2 text-sm text-brass aria-selected:bg-surface-3">{item.label}</Command.Item>)}
                </Command.Group>}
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

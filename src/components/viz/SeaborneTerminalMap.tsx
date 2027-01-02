"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CHOKEPOINTS } from "@/lib/chokepoints";

const View = dynamic(() => import("./seaborne-map-view"), {
  ssr: false,
  loading: ({ error }) => {
    if (error) throw error;
    return <MapPoster status="loading" />;
  },
});

type Status = "poster" | "loading" | "unsupported" | "failed" | "active";

class MapBoundary extends Component<{ children: ReactNode; onFailure: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function supportsWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl || gl.isContextLost()) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Only import the WebGL bundle after a successful probe. Keep the archive's immediate mode. */
export default function SeaborneTerminalMap({ load = "immediate" }: { load?: "immediate" | "desktop" }) {
  const frame = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("poster");
  const open = useCallback(() => setStatus(supportsWebGL2() ? "active" : "unsupported"), []);
  const fail = useCallback(() => setStatus("failed"), []);

  useEffect(() => {
    if (status !== "poster" || !frame.current) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    if (load === "immediate") return open();
    if (!window.IntersectionObserver || !window.matchMedia) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    let visible = false;
    const enable = () => {
      if (visible && desktop.matches && !connection?.saveData) open();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      enable();
    });
    observer.observe(frame.current);
    desktop.addEventListener("change", enable);
    return () => {
      visible = false;
      observer.disconnect();
      desktop.removeEventListener("change", enable);
    };
  }, [load, open, status]);

  return (
    <div ref={frame} className="frame-ticks min-w-0 border border-border-hairline bg-ocean">
      {status === "active" ? (
        <MapBoundary onFailure={fail}><View onFailure={fail} /></MapBoundary>
      ) : <MapPoster status={status} onOpen={open} />}
    </div>
  );
}

function MapPoster({ status, onOpen }: { status: Status; onOpen?: () => void }) {
  return (
    <div className="grid items-center gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)] lg:gap-8">
      <figure className="min-w-0">
        <Image src="/seaborne-lanes.svg" width={1000} height={500} unoptimized
          className="h-auto w-full"
          alt="Schematic oil and LNG routes linking the Americas, Europe, the Gulf and East Asia." />
        <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
          <span><span aria-hidden className="mr-2 inline-block w-5 align-middle border-t-2 border-brent" />Crude</span>
          <span><span aria-hidden className="mr-2 inline-block w-5 align-middle border-t-2 border-dashed border-wti" />LNG</span>
          <span>Schematic only · No vessel positions</span>
        </figcaption>
      </figure>
      <div>
        <p className="eyebrow">Seaborne desk</p>
        <h2 className="mt-2 font-serif text-3xl text-ink-primary">Oil and gas shipping lanes</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Explore the key passages and loading regions. The interactive map uses delayed TankerMap AIS at 1 knot or faster.
          It excludes anchored, moored and drifting vessels and cannot show floating storage. Not for navigation.
        </p>
        <nav aria-label="Maritime reference areas" className="my-3 grid grid-cols-2 gap-x-3 text-sm">
          {CHOKEPOINTS.map((item) => (
            <a key={item.id} href={`/desk-bot?cmd=${encodeURIComponent(`/chokepoint ${item.id}`)}`} rel="nofollow"
              className="flex min-h-11 items-center justify-between gap-1 border-b border-border-strong py-1 text-ink-primary hover:text-brass">
              {item.name} <span aria-hidden className="text-brass">→</span>
            </a>
          ))}
        </nav>
        <p role="status" className="text-sm text-ink-secondary">
          {status === "unsupported" && "WebGL2 is unavailable in this browser. The route guide works without it."}
          {status === "failed" && "The interactive map stopped loading. You can still explore the route guide."}
          {status === "loading" && "Opening the interactive map…"}
        </p>
        {onOpen && (
          <button type="button" className="btn-primary mt-3 min-h-11" onClick={onOpen}>
            {status === "poster" ? "Open the tanker map" : "Retry interactive map"}
          </button>
        )}
      </div>
    </div>
  );
}

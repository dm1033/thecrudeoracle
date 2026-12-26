import { NextResponse } from "next/server";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";

// The underlying feed caches successful reads. Never freeze a 503 in the route cache.
export const dynamic = "force-dynamic";

/** Full delayed EIA spot history for all chart ranges after hydration. */
export async function GET() {
  const history = await getHistoricalSpotSeries();
  if (!history) {
    return NextResponse.json({ error: "EIA spot history is not loaded." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    {
      brent: history.brent,
      wti: history.wti,
      henryHub: history.henryHub,
      spread: history.spread,
      fetchedAt: history.fetchedAt,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=7200, must-revalidate",
      },
    },
  );
}

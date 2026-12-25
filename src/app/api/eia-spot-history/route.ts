import { NextResponse } from "next/server";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";

export const revalidate = 7200;

/** Full delayed EIA spot history for chart ranges beyond the first-year SSR window. */
export async function GET() {
  const history = await getHistoricalSpotSeries();
  if (!history) {
    return NextResponse.json({ error: "EIA spot history is not loaded." }, { status: 503 });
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
        "Cache-Control": "public, s-maxage=7200, stale-while-revalidate=86400",
      },
    },
  );
}

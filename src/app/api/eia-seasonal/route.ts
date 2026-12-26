import { NextResponse } from "next/server";
import { getEiaSeasonalSuite } from "@/lib/eia-seasonal";

// The underlying feed caches successful reads. Never freeze a 503 in the route cache.
export const dynamic = "force-dynamic";

/** Full EIA weekly seasonal suite for client-side charts. Headline prints stay in page HTML. */
export async function GET() {
  const suite = await getEiaSeasonalSuite();
  if (!suite) {
    return NextResponse.json({ error: "EIA seasonal stocks are not loaded." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(suite, {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=7200, must-revalidate",
    },
  });
}

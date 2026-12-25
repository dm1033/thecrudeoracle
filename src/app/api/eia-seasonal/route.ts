import { NextResponse } from "next/server";
import { getEiaSeasonalSuite } from "@/lib/eia-seasonal";

export const revalidate = 7200;

/** Full EIA weekly seasonal suite for client-side charts. Headline prints stay in page HTML. */
export async function GET() {
  const suite = await getEiaSeasonalSuite();
  if (!suite) {
    return NextResponse.json({ error: "EIA seasonal stocks are not loaded." }, { status: 503 });
  }
  return NextResponse.json(suite, {
    headers: {
      "Cache-Control": "public, s-maxage=7200, stale-while-revalidate=86400",
    },
  });
}

import { NextResponse } from "next/server";
import { loadWatchedVessel } from "@/lib/tankermap-feed";

export const revalidate = 1800;

/** Delayed TankerMap watch for one hull. Query `vessel` is an IMO or omitted for the default. */
export async function GET(request: Request) {
  const vessel = new URL(request.url).searchParams.get("vessel") ?? undefined;
  const view = await loadWatchedVessel(vessel);
  return NextResponse.json(view);
}

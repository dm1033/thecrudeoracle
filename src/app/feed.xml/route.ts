import { unstable_noStore } from "next/cache";
import { buildRssPayload, RSS_CACHE_CONTROL, RSS_EMPTY_CACHE_CONTROL } from "@/lib/rss";

/** Same window as the daily note. A request serves the cached document. */
export const revalidate = 7200;

export async function GET() {
  const payload = await buildRssPayload();
  if (!payload.cacheable) unstable_noStore();
  return new Response(payload.xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": payload.cacheable ? RSS_CACHE_CONTROL : RSS_EMPTY_CACHE_CONTROL,
    },
  });
}

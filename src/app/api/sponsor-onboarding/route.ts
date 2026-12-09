import { NextResponse } from "next/server";
import { deliverSponsorOnboarding, parseSponsorOnboarding } from "@/lib/sponsor-onboarding";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  // Honeypot anti-spam field
  if (body && typeof body === "object" && typeof (body as Record<string, unknown>).company === "string") {
    if (((body as Record<string, unknown>).company as string).trim().length > 0) {
      return NextResponse.json({ ok: true, delivery: "sent", automatedPrDispatched: false });
    }
  }

  const parsed = parseSponsorOnboarding(body);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  }

  const outcome = await deliverSponsorOnboarding(parsed.value, process.env, SITE.contactEmail);
  return NextResponse.json({ ok: true, ...outcome });
}

import { NextResponse } from "next/server";
import {
  dispatchStripeSponsorFulfillment,
  parseStripeSponsorEvent,
  verifyStripeSignature,
} from "@/lib/stripe-sponsor-webhook";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  if (!secret || secret === "replace_me") {
    return NextResponse.json(
      { ok: false, error: "STRIPE_WEBHOOK_SECRET is not configured on this deployment." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!verifyStripeSignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { ok: false, error: "Invalid Stripe webhook signature." },
      { status: 400 },
    );
  }

  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed JSON payload." }, { status: 400 });
  }

  const parsed = parseStripeSponsorEvent(event);
  if (parsed.ignored) {
    return NextResponse.json({ ok: true, ignored: true, reason: parsed.reason });
  }

  try {
    const outcome = await dispatchStripeSponsorFulfillment(parsed, process.env);
    return NextResponse.json({
      ok: true,
      action: parsed.dispatch?.action,
      slotId: parsed.dispatch?.slotId,
      ...outcome,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Fulfillment dispatch failed." },
      { status: 502 },
    );
  }
}

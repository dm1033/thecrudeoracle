import { NextResponse } from "next/server";
import { betaRequestAllowed, betaTokenConfigured } from "@/lib/beta-auth";
import { evaluateAlert, listSubscriptions, parseAlertRequest, saveSubscription } from "@/lib/beta-alerts";
import { alertContextFromDesk } from "@/lib/beta-modules";
import { getEiaWeekly } from "@/lib/eia-weekly";

export const dynamic = "force-dynamic";

function denied(request: Request): NextResponse | null {
  const secret = process.env.BETA_API_TOKEN;
  if (!betaTokenConfigured(secret)) {
    return NextResponse.json(
      { status: "unavailable", reason: "The beta API token is not configured.", paid_quota: false, delivery: "not_live" },
      { status: 503 }
    );
  }
  if (!betaRequestAllowed(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ status: "unauthorized", paid_quota: false, delivery: "not_live" }, { status: 401 });
  }
  return null;
}

async function wpsrWeek(): Promise<string | null> {
  try {
    const weekly = await getEiaWeekly();
    return weekly?.report.weekEnding ?? null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const rejection = denied(request);
  if (rejection) return rejection;
  const week = await wpsrWeek();
  const context = alertContextFromDesk(week);
  const subscriptions = await listSubscriptions();
  return NextResponse.json({
    paid_quota: false,
    delivery: "not_live",
    note: "Subscriptions are stored. Slack and email are not sent. A saved webhook URL is not called. A z-score check uses series already on the desk and is not a live price trigger.",
    subscriptions: subscriptions.map((subscription) => ({
      ...subscription,
      evaluation: evaluateAlert(subscription, context),
    })),
  });
}

export async function POST(request: Request) {
  const rejection = denied(request);
  if (rejection) return rejection;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ status: "unavailable", reason: "Send JSON.", paid_quota: false }, { status: 400 });
  }
  const week = await wpsrWeek();
  const parsed = parseAlertRequest(body, week);
  if (typeof parsed === "string") {
    return NextResponse.json({ status: "unavailable", reason: parsed, paid_quota: false }, { status: 400 });
  }
  const saved = await saveSubscription(parsed);
  if (!saved) {
    return NextResponse.json({ status: "unavailable", reason: "The subscription store is full.", paid_quota: false }, { status: 429 });
  }
  return NextResponse.json(
    {
      paid_quota: false,
      delivery: "not_live",
      subscription: parsed,
      evaluation: evaluateAlert(parsed, alertContextFromDesk(week)),
    },
    { status: 201 }
  );
}

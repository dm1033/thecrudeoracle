import { createHmac, timingSafeEqual } from "node:crypto";
import { SPONSOR_SLOTS, type SponsorSlot } from "@/lib/sponsor-slots";
import { sponsorEnquiryAccessKey } from "@/lib/sponsor-enquiry";

const REPLAY_TOLERANCE_SECONDS = 300;

export function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  nowEpochSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!signatureHeader || !secret.trim()) return false;
  let timestamp = "";
  const v1Signatures: string[] = [];

  for (const part of signatureHeader.split(",")) {
    const [k, v] = part.trim().split("=", 2);
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) v1Signatures.push(v);
  }

  const tsNum = Number(timestamp);
  if (!timestamp || !Number.isFinite(tsNum) || v1Signatures.length === 0) return false;
  if (Math.abs(nowEpochSeconds - tsNum) > REPLAY_TOLERANCE_SECONDS) return false;

  const expectedHex = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  for (const candidate of v1Signatures) {
    const candidateBuf = Buffer.from(candidate, "utf8");
    if (candidateBuf.length === expectedBuf.length && timingSafeEqual(candidateBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

export function addOneCalendarMonthUtc(isoStart: string): string {
  const d = new Date(isoStart);
  if (!Number.isFinite(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + 1);
    return fallback.toISOString();
  }
  const next = new Date(d.getTime());
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString();
}

export interface StripeDispatchPayload {
  action: "reserve" | "renew" | "expire";
  slotId: string;
  eventId: string;
  startsAt: string;
  endsAt: string;
}

export interface ParsedStripeWebhookResult {
  ignored: boolean;
  reason?: string;
  dispatch?: StripeDispatchPayload;
  privateAlert?: {
    slotName: string;
    slotId: string;
    buyerEmail: string;
    buyerName: string;
    eventType: string;
    sessionId: string;
  };
}

export function parseStripeSponsorEvent(
  event: unknown,
  slots: readonly SponsorSlot[] = SPONSOR_SLOTS,
): ParsedStripeWebhookResult {
  if (!event || typeof event !== "object") {
    return { ignored: true, reason: "Invalid event object" };
  }
  const rec = event as Record<string, unknown>;
  const eventId = typeof rec.id === "string" ? rec.id : "evt_unknown";
  const eventType = typeof rec.type === "string" ? rec.type : "";
  const createdSec = typeof rec.created === "number" && Number.isFinite(rec.created)
    ? rec.created
    : Math.floor(Date.now() / 1000);

  const dataObj =
    rec.data && typeof rec.data === "object" && (rec.data as Record<string, unknown>).object &&
    typeof (rec.data as Record<string, unknown>).object === "object"
      ? ((rec.data as Record<string, unknown>).object as Record<string, unknown>)
      : null;

  if (!dataObj) return { ignored: true, reason: "Missing data.object" };

  const metadata =
    dataObj.metadata && typeof dataObj.metadata === "object"
      ? (dataObj.metadata as Record<string, unknown>)
      : {};

  const rawSlotId =
    (typeof dataObj.client_reference_id === "string" && dataObj.client_reference_id.trim()) ||
    (typeof metadata.slot_id === "string" && metadata.slot_id.trim()) ||
    "";

  const slot = slots.find((s) => s.id === rawSlotId);
  if (!slot) {
    return { ignored: true, reason: `Unrecognized or missing slot_id '${rawSlotId}'` };
  }

  const startsAt = new Date(createdSec * 1000).toISOString();
  const periodEndSec =
    typeof dataObj.current_period_end === "number" && Number.isFinite(dataObj.current_period_end)
      ? dataObj.current_period_end
      : null;
  const endsAt = periodEndSec
    ? new Date(periodEndSec * 1000).toISOString()
    : addOneCalendarMonthUtc(startsAt);

  if (
    eventType === "checkout.session.completed" ||
    eventType === "checkout.session.async_payment_succeeded"
  ) {
    const custDetails =
      dataObj.customer_details && typeof dataObj.customer_details === "object"
        ? (dataObj.customer_details as Record<string, unknown>)
        : {};
    const buyerEmail = typeof custDetails.email === "string" ? custDetails.email : "";
    const buyerName = typeof custDetails.name === "string" ? custDetails.name : "";
    const sessionId = typeof dataObj.id === "string" ? dataObj.id : eventId;

    return {
      ignored: false,
      dispatch: {
        action: "reserve",
        slotId: slot.id,
        eventId,
        startsAt,
        endsAt,
      },
      privateAlert: {
        slotName: slot.name,
        slotId: slot.id,
        buyerEmail,
        buyerName,
        eventType,
        sessionId,
      },
    };
  }

  if (eventType === "invoice.paid") {
    return {
      ignored: false,
      dispatch: {
        action: "renew",
        slotId: slot.id,
        eventId,
        startsAt,
        endsAt,
      },
    };
  }

  if (eventType === "customer.subscription.deleted" || eventType === "charge.refunded") {
    const effectiveEnd = eventType === "charge.refunded" ? startsAt : endsAt;
    return {
      ignored: false,
      dispatch: {
        action: "expire",
        slotId: slot.id,
        eventId,
        startsAt,
        endsAt: effectiveEnd,
      },
    };
  }

  return { ignored: true, reason: `Unhandled event type '${eventType}'` };
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export async function dispatchStripeSponsorFulfillment(
  parsed: ParsedStripeWebhookResult,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: FetchLike = fetch,
): Promise<{ dispatched: boolean; alerted: boolean }> {
  let dispatched = false;
  let alerted = false;

  const ghToken = env.GITHUB_DISPATCH_TOKEN?.trim();
  const repo = env.GITHUB_REPOSITORY?.trim() || "dm1033/thecrudeoracle";

  if (parsed.dispatch && ghToken && ghToken !== "replace_me") {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/dispatches`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${ghToken}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        event_type: "stripe_sponsor_event",
        client_payload: parsed.dispatch,
      }),
    });
    if (!res.ok) {
      throw new Error(`GitHub repository_dispatch failed with HTTP ${res.status}`);
    }
    dispatched = true;
  }

  const web3Key = sponsorEnquiryAccessKey(env);
  if (parsed.privateAlert && web3Key) {
    try {
      const res = await fetchImpl("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        signal: AbortSignal.timeout(4_000),
        body: JSON.stringify({
          access_key: web3Key,
          subject: `[STRIPE SPONSOR PAID] ${parsed.privateAlert.slotName} (${parsed.privateAlert.slotId})`,
          from_name: parsed.privateAlert.buyerName || "Stripe Sponsor Checkout",
          email: parsed.privateAlert.buyerEmail || "intelligence@thecrudeoracle.com",
          slot: `${parsed.privateAlert.slotName} (${parsed.privateAlert.slotId})`,
          session_id: parsed.privateAlert.sessionId,
          event_type: parsed.privateAlert.eventType,
        }),
      });
      alerted = res.ok;
    } catch {
      alerted = false;
    }
  }

  return { dispatched, alerted };
}

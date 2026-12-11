import { NextResponse } from "next/server";
import { betaRequestAllowed, betaTokenConfigured } from "@/lib/beta-auth";
import { betaModulePayload } from "@/lib/beta-modules";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const secret = process.env.BETA_API_TOKEN;
  if (!betaTokenConfigured(secret)) {
    return NextResponse.json(
      { status: "unavailable", reason: "The beta API token is not configured.", paid_quota: false },
      { status: 503 }
    );
  }
  if (!betaRequestAllowed(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ status: "unauthorized", paid_quota: false }, { status: 401 });
  }
  const { id } = await context.params;
  const payload = await betaModulePayload(id);
  const status = payload.status === "unavailable" && payload.reason === "Unknown module." ? 404 : 200;
  return NextResponse.json(payload, { status });
}

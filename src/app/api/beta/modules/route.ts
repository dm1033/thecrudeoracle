import { NextResponse } from "next/server";
import { betaRequestAllowed, betaTokenConfigured } from "@/lib/beta-auth";
import { betaModuleIndex } from "@/lib/beta-modules";

export const dynamic = "force-dynamic";

function denied(request: Request): NextResponse | null {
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
  return null;
}

export async function GET(request: Request) {
  const rejection = denied(request);
  if (rejection) return rejection;
  return NextResponse.json(betaModuleIndex());
}

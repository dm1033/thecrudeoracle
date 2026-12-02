import { NextResponse } from "next/server";
import { isValidEmail, subscribeEmail } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, status: "rejected" }, { status: 400 });
  }

  const record =
    body && typeof body === "object"
      ? (body as {
          email?: unknown;
          company?: unknown;
          institutionType?: unknown;
          coverageFocus?: unknown;
        })
      : {};
  if (typeof record.company === "string" && record.company.trim() !== "") {
    return NextResponse.json({ ok: true, status: "subscribed" });
  }

  const email = typeof record.email === "string" ? record.email.trim() : "";
  if (!isValidEmail(email)) {
    return NextResponse.json({ ok: false, status: "rejected" }, { status: 400 });
  }

  const institutionType =
    typeof record.institutionType === "string" && record.institutionType.trim() !== ""
      ? record.institutionType.trim()
      : undefined;
  const coverageFocus =
    typeof record.coverageFocus === "string" && record.coverageFocus.trim() !== ""
      ? record.coverageFocus.trim()
      : undefined;

  const result = await subscribeEmail(email, process.env, { institutionType, coverageFocus });
  const status = result.ok ? 200 : 502;
  return NextResponse.json(result, { status });
}

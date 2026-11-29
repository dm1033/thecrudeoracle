"use client";

import { track } from "@vercel/analytics";
import { useId, useState } from "react";
import { SITE } from "@/lib/site";
import {
  BRANDED_NEWSLETTER_URL,
  COVERAGE_FOCUS_OPTIONS,
  INSTITUTIONAL_ROLES,
} from "@/lib/newsletter";

type Status = "idle" | "sending" | "subscribed" | "unconfigured" | "error";

export default function NewsletterSignup() {
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [institutionType, setInstitutionType] = useState<string>(INSTITUTIONAL_ROLES[0]);
  const [coverageFocus, setCoverageFocus] = useState<string>(COVERAGE_FOCUS_OPTIONS[0]);
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const honeypot = String(new FormData(form).get("company") ?? "");
    if (honeypot) {
      setStatus("subscribed");
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, institutionType, coverageFocus }),
      });
      const body = (await res.json()) as { status?: string };
      if (res.ok && body.status === "subscribed") setStatus("subscribed");
      else if (res.ok && body.status === "unconfigured") setStatus("unconfigured");
      else setStatus("error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <section className="rounded-lg border border-gold-600/40 bg-ink-900 p-6 sm:p-8" aria-labelledby="dbl-heading">
      <p className="eyebrow">The Daily Bottom Line · Institutional Distribution</p>
      <h2 id="dbl-heading" className="h2 mt-1">
        Receive the Morning Desk Note & Monthly Chartbook
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-steel-400">
        Official EIA, CFTC & ICE COT, JODI global stocks, and UK NSTA field updates delivered before the London & New York open. Factual market intelligence — never financial advice.
      </p>
      {status === "subscribed" ? (
        <p className="mt-4 text-sm font-semibold text-gold-300" role="status">
          Confirmed — your institutional profile ({institutionType}) is registered for The Daily Bottom Line.
        </p>
      ) : status === "unconfigured" ? (
        <div className="mt-4 space-y-2 text-sm leading-relaxed text-steel-300" role="status">
          <p>
            Complete your subscription on our branded publication portal{" "}
            <a
              className="font-semibold text-gold-400 underline"
              href={BRANDED_NEWSLETTER_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              briefing.thecrudeoracle.com
            </a>{" "}
            or email{" "}
            <a className="text-gold-400 underline" href={`mailto:${SITE.contactEmail}`}>
              {SITE.contactEmail}
            </a>{" "}
            with your desk role ({institutionType}).
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${emailId}-role`} className="text-xs font-semibold uppercase tracking-wide text-steel-500">
                1 · Institution / Desk Role
              </label>
              <select
                id={`${emailId}-role`}
                value={institutionType}
                onChange={(e) => setInstitutionType(e.target.value)}
                className="mt-1 w-full rounded-md border border-ink-600 bg-ink-950 px-3 py-2 text-xs text-white focus:border-gold-500 focus:outline-none"
              >
                {INSTITUTIONAL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${emailId}-focus`} className="text-xs font-semibold uppercase tracking-wide text-steel-500">
                2 · Primary Coverage Focus
              </label>
              <select
                id={`${emailId}-focus`}
                value={coverageFocus}
                onChange={(e) => setCoverageFocus(e.target.value)}
                className="mt-1 w-full rounded-md border border-ink-600 bg-ink-950 px-3 py-2 text-xs text-white focus:border-gold-500 focus:outline-none"
              >
                {COVERAGE_FOCUS_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor={emailId} className="text-xs font-semibold uppercase tracking-wide text-steel-500">
                Work / Institutional Email
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="desk@institution.com"
                className="mt-1 w-full rounded-md border border-ink-600 bg-ink-950 px-3 py-2 text-sm text-white placeholder-steel-500 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-400 focus:ring-offset-2 focus:ring-offset-ink-950"
              />
            </div>
            <div className="absolute h-0 w-0 overflow-hidden" aria-hidden>
              <label htmlFor={`${emailId}-company`}>Company</label>
              <input id={`${emailId}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <button
              type="submit"
              className="btn-primary shrink-0"
              disabled={status === "sending"}
              onClick={() => track("newsletter_signup_click", { location: "site_form", institutionType })}
            >
              {status === "sending" ? "Registering…" : "Subscribe Free →"}
            </button>
          </div>
        </form>
      )}
      {status === "error" && (
        <p className="mt-3 text-sm text-loss" role="alert">
          That email could not be added. Try again, or write to {SITE.contactEmail}.
        </p>
      )}
    </section>
  );
}

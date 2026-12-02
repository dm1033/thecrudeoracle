"use client";

import { track } from "@vercel/analytics";
import { useId, useState } from "react";
import {
  BEEHIIV_PUBLIC_URL,
  COVERAGE_FOCUS_OPTIONS,
  INSTITUTIONAL_ROLES,
} from "@/lib/newsletter";
import { SITE } from "@/lib/site";

type Status = "idle" | "sending" | "subscribed" | "profile_saved" | "unconfigured" | "error";

const DEFAULT_EYEBROW = "The Daily Bottom Line · Institutional Distribution";
const DEFAULT_HEADING = "The trading day's bottom line, by email";
const DEFAULT_BODY =
  "A weekday morning note from official EIA, CFTC & ICE COT, JODI and UK NSTA public oil data: what moved, why, and what matters next. Information only — not financial advice.";

/**
 * Progressive 1-Step -> 2-Step institutional newsletter capture.
 * Step 1: Single-line Email input (zero upfront dropdown friction).
 * Step 2: Optional post-signup Institution / Desk Role & Coverage Focus selector.
 * When `configured` is false (or `/api/newsletter` returns `unconfigured`),
 * links cleanly to the hosted beehiiv portal without erroring.
 */
export default function NewsletterSignup({
  configured = true,
  location = "site_form",
  eyebrow = DEFAULT_EYEBROW,
  heading = DEFAULT_HEADING,
  body = DEFAULT_BODY,
  buttonLabel = "Get the Daily Bottom Line",
}: {
  configured?: boolean;
  location?: string;
  eyebrow?: string;
  heading?: string;
  body?: string;
  buttonLabel?: string;
}) {
  const emailId = useId();
  const headingId = useId();
  const [email, setEmail] = useState("");
  const [institutionType, setInstitutionType] = useState<string>(INSTITUTIONAL_ROLES[0]);
  const [coverageFocus, setCoverageFocus] = useState<string>(COVERAGE_FOCUS_OPTIONS[0]);
  const [status, setStatus] = useState<Status>("idle");
  const showLink = !configured || status === "unconfigured";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured) return;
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
        body: JSON.stringify({ email }),
      });
      const payload = (await res.json()) as { status?: string };
      if (res.ok && payload.status === "subscribed") setStatus("subscribed");
      else if (res.ok && payload.status === "unconfigured") setStatus("unconfigured");
      else setStatus("error");
    } catch {
      setStatus("error");
    }
  }

  async function onSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, institutionType, coverageFocus }),
      });
    } catch {
      // Optional enrichment never blocks the confirmed subscription state.
    }
    setStatus("profile_saved");
  }

  return (
    <section className="rounded-lg border border-gold-600/40 bg-ink-900 p-6 sm:p-8" aria-labelledby={headingId}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={headingId} className="h2 mt-1">
        {heading}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-steel-400">{body}</p>

      {status === "subscribed" ? (
        <div className="mt-4 space-y-3" role="status">
          <p className="text-sm font-semibold text-gold-300">
            You&apos;re on the list for The Daily Bottom Line. Tailor your desk profile (optional):
          </p>
          <form onSubmit={onSaveProfile} className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <div>
              <label htmlFor={`${emailId}-role`} className="text-xs font-semibold uppercase tracking-wide text-steel-500">
                Institution / Desk Role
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
                Primary Coverage Focus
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
            <button type="submit" className="btn-secondary text-xs">
              Save Desk Profile
            </button>
          </form>
        </div>
      ) : status === "profile_saved" ? (
        <p className="mt-4 text-sm font-semibold text-gold-300" role="status">
          Confirmed — your institutional profile ({institutionType}) is saved for The Daily Bottom Line.
        </p>
      ) : showLink ? (
        <>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-steel-400">
            This button opens our publication sign-up portal in a new tab. No paywall or card required.
          </p>
          <a
            href={BEEHIIV_PUBLIC_URL}
            className="btn-primary mt-4 inline-flex"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("newsletter_signup_click", { location, href: BEEHIIV_PUBLIC_URL })}
          >
            Open the beehiiv sign-up page
          </a>
          <p className="mt-3 text-xs text-steel-500">
            Sign-up page:{" "}
            <a href={BEEHIIV_PUBLIC_URL} className="text-gold-400 underline" target="_blank" rel="noopener noreferrer">
              {BEEHIIV_PUBLIC_URL}
            </a>
          </p>
        </>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor={emailId} className="text-xs font-semibold uppercase tracking-wide text-steel-500">
              Email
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
            onClick={() => track("newsletter_signup_click", { location })}
          >
            {status === "sending" ? "Adding…" : buttonLabel}
          </button>
        </form>
      )}
      {status === "error" ? (
        <p className="mt-3 text-sm text-loss" role="alert">
          That email could not be added. Try again, or write to {SITE.contactEmail}.
        </p>
      ) : null}
    </section>
  );
}

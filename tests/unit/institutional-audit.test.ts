import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseAisDwell } from "@/lib/ais-dwell";
import { betaRequestAllowed } from "@/lib/beta-auth";
import { evaluateAlert, parseAlertRequest, saveSubscription, type AlertSubscription } from "@/lib/beta-alerts";
import { monthLabel, positioningModuleCopy, signedSigma, ukcsModuleCopy, ukcsProductionAnswer } from "@/lib/desk-vintage";
import { parseAlsiSendOut, parseEntsogNominations } from "@/lib/european-flows";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { isDwellHull } from "@/lib/moving-tankers";

describe("live vintage copy", () => {
  const positioning = getGlobalPositioningFeed();
  const nsta = getNstaUkcsFeed();
  const wti = positioning.contracts.find((contract) => contract.id === "cftc-wti");

  it("uses the positioning file's WTI z-score and report date", () => {
    const copy = positioningModuleCopy(positioning);
    expect(wti?.zscore_52w).toEqual(expect.any(Number));
    expect(wti?.report_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(copy.body).toContain(signedSigma(wti?.zscore_52w));
    expect(copy.body).toContain(String(wti?.report_date));
    expect(copy.eyebrow).toContain(String(wti?.report_date));
  });

  it("uses the NSTA file's September vintage, not the August card", () => {
    expect(nsta.summary.period).toBe("2026-09");
    expect(nsta.summary.active_fields).toBe(173);
    expect(nsta.summary.total_kboed).toBe(955.77);
    const copy = ukcsModuleCopy(nsta);
    expect(monthLabel("2026-09")).toBe("September 2026");
    expect(copy.eyebrow).toContain("September 2026");
    expect(copy.eyebrow).toContain("173 fields");
    expect(copy.body).toContain("955.8 kboe/d");
    expect(copy.body).not.toContain("814.6");
    expect(copy.body).not.toContain("170");
    const answer = ukcsProductionAnswer(nsta);
    expect(answer).toContain("September 2026");
    expect(answer).toContain("+1.45% year-on-year");
    expect(answer).not.toContain("decline");
  });
});

describe("AIS dwell", () => {
  it("counts only slow anchored, moored or drifting tanker hulls inside a box", () => {
    expect(isDwellHull(0.4, "At anchor")).toBe(true);
    expect(isDwellHull(0.2, "Under way using engine")).toBe(false);
    expect(isDwellHull(8, "Moored")).toBe(false);
    const feed = parseAisDwell(
      [
        {
          name: "ANCHOR",
          imo: 1234567,
          vessel_type: "Crude Oil Tanker",
          latitude: 25.15,
          longitude: 56.4,
          speed_knots: 0.2,
          nav_status: "At anchor",
          observed_at: "2026-12-11T08:00:00Z",
        },
        {
          name: "SAME",
          imo: 1234567,
          vessel_type: "Crude Oil Tanker",
          latitude: 25.16,
          longitude: 56.41,
          speed_knots: 0.1,
          nav_status: "Moored",
          observed_at: "2026-12-11T09:00:00Z",
        },
        {
          name: "MOVING",
          imo: 1234568,
          vessel_type: "Crude Oil Tanker",
          latitude: 25.15,
          longitude: 56.4,
          speed_knots: 8,
          nav_status: "Under way using engine",
          observed_at: "2026-12-11T08:00:00Z",
        },
      ],
      "2026-12-11T10:00:00Z"
    );
    expect(feed.status).toBe("ok");
    if (feed.status !== "ok") return;
    const fujairah = feed.boxes.find((box) => box.id === "fujairah");
    expect(fujairah?.hulls).toBe(1);
    expect(fujairah?.newestObservation).toBe("2026-12-11T09:00:00Z");
    expect(feed.boxes.find((box) => box.id === "singapore")?.hulls).toBe(0);
  });

  it("is blank when the payload is not a fleet", () => {
    expect(parseAisDwell({ error: true }, "2026-12-11T10:00:00Z").status).toBe("unavailable");
  });
});

describe("European flow parsers", () => {
  it("keeps nomination rows that have a number and drops the rest", () => {
    const card = parseEntsogNominations({
      operationalData: [
        {
          indicator: "Nomination",
          pointLabel: "Bacton",
          operatorLabel: "National Gas",
          directionKey: "entry",
          periodFrom: "2026-12-10T06:00:00+01:00",
          periodTo: "2026-12-11T06:00:00+01:00",
          unit: "kWh/d",
          value: 1200,
          lastUpdateDateTime: "2026-12-10T12:00:00+01:00",
        },
        { indicator: "Nomination", pointLabel: "Empty", value: "", unit: "kWh/d", periodFrom: "2026-12-10", lastUpdateDateTime: "2026-12-10" },
      ],
    });
    expect(card.status).toBe("ok");
    expect(card.numericRows).toBe(1);
    expect(card.rows[0]?.point).toBe("Bacton");
    expect(card.rows[0]?.unit).toBe("kWh/d");
  });

  it("is blank when ENTSOG or ALSI fail", () => {
    expect(parseEntsogNominations({ message: "No result found" }).status).toBe("unavailable");
    expect(parseEntsogNominations(null).rows).toEqual([]);
    expect(parseAlsiSendOut({ dataset: "lng ERROR", error: "access denied", data: [] }).status).toBe("unavailable");
    expect(parseAlsiSendOut(null).sendOutGwhPerDay).toBeNull();
  });

  it("reads an ALSI send-out when the platform returns one", () => {
    const card = parseAlsiSendOut({
      data: [{ gasDayStart: "2026-12-10", sendOut: "4321.5" }],
    });
    expect(card.status).toBe("ok");
    expect(card.gasDay).toBe("2026-12-10");
    expect(card.sendOutGwhPerDay).toBe(4321.5);
  });
});

describe("beta alerts", () => {
  const dirs: string[] = [];

  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it("rejects a missing token and accepts the configured bearer token", () => {
    expect(betaRequestAllowed("Bearer secret", undefined)).toBe(false);
    expect(betaRequestAllowed("Bearer no", "secret")).toBe(false);
    expect(betaRequestAllowed("Bearer secret", "secret")).toBe(true);
  });

  it("stores a subscription and compares a later WPSR week without sending it", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "beta-alerts-"));
    dirs.push(dir);
    const file = path.join(dir, "subs.json");
    const parsed = parseAlertRequest({ condition: "eia_wpsr_release", webhook_url: "https://example.com/hook" }, "2026-12-05");
    expect(typeof parsed).not.toBe("string");
    const subscription = parsed as AlertSubscription;
    expect(subscription.delivery).toBe("not_live");
    expect(subscription.webhook_url).toBe("https://example.com/hook");
    const saved = await saveSubscription(subscription, file);
    expect(saved).toHaveLength(1);
    const evaluation = evaluateAlert(subscription, { wpsrWeek: "2026-12-12", positioning: [], whatChanged: [] });
    expect(evaluation.matched).toBe(true);
    expect(evaluation.delivery).toBe("not_live");
    expect(evaluation.detail).toContain("not delivered");
  });

  it("flags a positioning z-score beyond 2 and ignores a move inside that band", () => {
    const subscription = parseAlertRequest({ condition: "zscore_beyond_2sigma", series: "positioning" }, null) as AlertSubscription;
    const inside = evaluateAlert(subscription, {
      wpsrWeek: null,
      positioning: [{ id: "cftc-wti", label: "NYMEX WTI", as_of: "2026-12-01", z: -1.74 }],
      whatChanged: [],
    });
    expect(inside.matched).toBe(false);
    const outside = evaluateAlert(subscription, {
      wpsrWeek: null,
      positioning: [{ id: "ice-hh", label: "Henry Hub", as_of: "2026-12-01", z: -2.64 }],
      whatChanged: [],
    });
    expect(outside.matched).toBe(true);
    expect(outside.hits[0]?.id).toBe("ice-hh");
    expect(outside.detail).toContain("not a live price trigger");
  });

  it("rejects a non-https webhook", () => {
    expect(typeof parseAlertRequest({ condition: "eia_wpsr_release", webhook_url: "http://example.com" }, null)).toBe("string");
  });
});

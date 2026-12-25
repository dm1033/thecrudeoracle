import { describe, expect, it } from "vitest";
import {
  UKCS_FISCAL_DEFAULT_INPUT,
  operatorFiscalHref,
  operatorLiquidsShare,
  parseUkcsFiscalSearchParams,
  serializeUkcsFiscalSearchParams,
} from "@/lib/ukcs-fiscal-query";
import type { NstaOperatorRow } from "@/lib/nsta-ukcs";

const OPERATOR: NstaOperatorRow = {
  operator_group: "NEO NEXT+ ENERGY",
  field_count: 28,
  oil_kbd: 73.34,
  condensate_kbd: 0.16,
  gas_mmscfd: 707.6,
  total_kboed: 195.49,
};

describe("UKCS fiscal query prefill", () => {
  it("builds an operator deep-link with NSTA gross operated figures", () => {
    const href = operatorFiscalHref(OPERATOR);
    const url = new URL(href, "https://www.thecrudeoracle.com");
    expect(url.pathname).toBe("/tools/ukcs-fiscal");
    expect(url.searchParams.get("operator")).toBe("NEO NEXT+ ENERGY");
    expect(url.searchParams.get("kboed")).toBe("195.49");
    expect(url.searchParams.get("src")).toBe("nsta");
    expect(Number(url.searchParams.get("liquids"))).toBeCloseTo(operatorLiquidsShare(OPERATOR), 3);
  });

  it("pre-fills valid operator query parameters", () => {
    const parsed = parseUkcsFiscalSearchParams({
      operator: "NEO NEXT+ ENERGY",
      kboed: "195.49",
      liquids: "0.376",
      src: "nsta",
    });
    expect(parsed.fromNsta).toBe(true);
    expect(parsed.operator).toBe("NEO NEXT+ ENERGY");
    expect(parsed.input.productionKboed).toBe(195.49);
    expect(parsed.input.liquidsShare).toBe(0.376);
    expect(parsed.input.brentUsdBbl).toBe(UKCS_FISCAL_DEFAULT_INPUT.brentUsdBbl);
  });

  it("falls back to the default preset when query values are missing or invalid", () => {
    const empty = parseUkcsFiscalSearchParams({}, 81.4);
    expect(empty.applied).toBe(false);
    expect(empty.fromNsta).toBe(false);
    expect(empty.input.productionKboed).toBe(55);
    expect(empty.input.brentUsdBbl).toBe(81.4);

    const invalid = parseUkcsFiscalSearchParams({
      operator: "<script>",
      kboed: "9999",
      liquids: "1.8",
      brent: "nope",
      src: "nsta",
    });
    expect(invalid.fromNsta).toBe(false);
    expect(invalid.operator).toBeNull();
    expect(invalid.input.productionKboed).toBe(55);
    expect(invalid.input.liquidsShare).toBe(0.55);
    expect(invalid.input.brentUsdBbl).toBe(72);
  });

  it("round-trips calculator inputs into shareable search parameters", () => {
    const query = serializeUkcsFiscalSearchParams(
      { ...UKCS_FISCAL_DEFAULT_INPUT, productionKboed: 42.5, liquidsShare: 0.61 },
      { operator: "ADURA ENERGY", fromNsta: true },
    );
    const parsed = parseUkcsFiscalSearchParams(new URLSearchParams(query));
    expect(parsed.operator).toBe("ADURA ENERGY");
    expect(parsed.fromNsta).toBe(true);
    expect(parsed.input.productionKboed).toBe(42.5);
    expect(parsed.input.liquidsShare).toBe(0.61);
  });
});

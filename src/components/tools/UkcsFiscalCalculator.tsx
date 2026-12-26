"use client";

import { useEffect, useMemo, useState } from "react";
import { computeUkcsFiscalScenario, type UkcsFiscalInput } from "@/lib/nsta-ukcs";
import {
  defaultUkcsFiscalInput,
  parseUkcsFiscalSearchParams,
  UKCS_FISCAL_PARAM_KEYS,
  serializeUkcsFiscalSearchParams,
  type UkcsFiscalQueryState,
} from "@/lib/ukcs-fiscal-query";
import { buildAttributedCsv } from "@/components/charts/ChartExportBar";
import { downloadText } from "@/lib/artifact-export";

interface Preset {
  label: string;
  description: string;
  input: UkcsFiscalInput;
}

const PRESETS: Preset[] = [
  {
    label: "Mid-Cap UKCS Independent (78% EPL)",
    description: "55 kboe/d net output, 55% oil / 45% UK gas, $24/boe opex, $220m capex, $85m decom under current 38% EPL.",
    input: {
      productionKboed: 55,
      liquidsShare: 0.55,
      brentUsdBbl: 72,
      gasUsdBoe: 62,
      opexUsdBoe: 24,
      capexUsdM: 220,
      decomUsdM: 85,
      eplRate: 0.38,
      eplUpliftRate: 0.0,
    },
  },
  {
    label: "Late-Life Hub & Decommissioning Heavy",
    description: "18 kboe/d mature oil hub, $34/boe opex, $45m capex, $110m annual decom illustrating non-deductible decom against EPL.",
    input: {
      productionKboed: 18,
      liquidsShare: 0.85,
      brentUsdBbl: 72,
      gasUsdBoe: 62,
      opexUsdBoe: 34,
      capexUsdM: 45,
      decomUsdM: 110,
      eplRate: 0.38,
      eplUpliftRate: 0.0,
    },
  },
  {
    label: "Post-2030 Baseline Regime (0% EPL / 40% RFCT+SC)",
    description: "55 kboe/d producer modelled after Energy Profits Levy sunset or ESIM trigger to permanent 30% RFCT + 10% SC.",
    input: {
      productionKboed: 55,
      liquidsShare: 0.55,
      brentUsdBbl: 72,
      gasUsdBoe: 62,
      opexUsdBoe: 24,
      capexUsdM: 220,
      decomUsdM: 85,
      eplRate: 0.0,
      eplUpliftRate: 0.0,
    },
  },
  {
    label: "Platform Electrification (66% EPL Uplift)",
    description: "55 kboe/d producer deploying qualifying decarbonisation capex eligible for the 66% EPL investment allowance.",
    input: {
      productionKboed: 55,
      liquidsShare: 0.55,
      brentUsdBbl: 72,
      gasUsdBoe: 62,
      opexUsdBoe: 22,
      capexUsdM: 260,
      decomUsdM: 60,
      eplRate: 0.38,
      eplUpliftRate: 0.66,
    },
  },
];

function fmtUsdM(v: number): string {
  const abs = Math.abs(v).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return v < 0 ? `-$${abs}m` : `$${abs}m`;
}

export default function UkcsFiscalCalculator({
  defaultBrent = 72,
  initial,
  verifiedOperator = false,
}: {
  defaultBrent?: number;
  initial?: UkcsFiscalQueryState;
  verifiedOperator?: boolean;
}) {
  const [input, setInput] = useState<UkcsFiscalInput>(initial?.input ?? defaultUkcsFiscalInput(defaultBrent));
  const [operator, setOperator] = useState<string | null>(initial?.operator ?? null);
  const [fromNsta, setFromNsta] = useState(Boolean(initial?.fromNsta));
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const verified = verifiedOperator && initial?.input.productionKboed === input.productionKboed &&
    initial.input.liquidsShare === input.liquidsShare;
  const query = serializeUkcsFiscalSearchParams(input, { operator, fromNsta });
  const parsed = parseUkcsFiscalSearchParams(new URLSearchParams(query), defaultBrent);
  const valid = (Object.keys(input) as (keyof UkcsFiscalInput)[]).every((key) => parsed.input[key] === input[key]);

  const result = useMemo(() => computeUkcsFiscalScenario(input), [input]);

  // Sensitivity table across Brent $55 to $95/bbl
  const sensitivityRows = useMemo(() => {
    return [55, 65, 75, 85, 95].map((brent) => {
      const r = computeUkcsFiscalScenario({ ...input, brentUsdBbl: brent });
      return {
        brent: `$${brent}/bbl`,
        ebitda: r.ebitdaUsdM.toFixed(1),
        netTax: r.netTotalTaxUsdM.toFixed(1),
        effRate: `${r.effectiveTaxRatePct.toFixed(1)}%`,
        fcf: r.postTaxFreeCashFlowUsdM.toFixed(1),
        netback: r.postTaxNetbackUsdBoe.toFixed(2),
      };
    });
  }, [input]);

  useEffect(() => {
    setManualLink("");
    setCopied(false);
    if (!valid) return;
    const url = new URL(window.location.href);
    for (const key of UKCS_FISCAL_PARAM_KEYS) url.searchParams.delete(key);
    new URLSearchParams(query).forEach((value, key) => url.searchParams.set(key, value));
    if (window.location.href !== url.href) window.history.replaceState(null, "", url.href);
  }, [query, valid]);

  const setField = <K extends keyof UkcsFiscalInput>(key: K, val: number) => {
    setInput((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
  };

  const applyPreset = (preset: UkcsFiscalInput) => {
    setInput(preset);
    setOperator(null);
    setFromNsta(false);
  };

  const copyScenarioLink = async () => {
    if (!valid) return;
    const href = `${window.location.origin}${window.location.pathname}?${query}`;
    try {
      await navigator.clipboard.writeText(href);
      setManualLink("");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setManualLink(href);
      setCopied(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildAttributedCsv({
      title: `UKCS Fiscal & Cash-Flow Sensitivity (${input.productionKboed} kboe/d, ${(input.eplRate * 100).toFixed(0)}% EPL)`,
      sourceLine: "HM Treasury / HMRC Statutory UKCS Ring-Fence + EPL Model",
      asOf: new Date().toISOString().slice(0, 10),
      columns: [
        { key: "brent", label: "Dated Brent ($/bbl)" },
        { key: "ebitda", label: "Pre-Tax Operating Cash Flow ($m)" },
        { key: "netTax", label: "Net UK Ring-Fence + EPL Tax ($m)" },
        { key: "effRate", label: "Effective Tax Rate (% EBITDA)" },
        { key: "fcf", label: "Post-Tax Free Cash Flow ($m)" },
        { key: "netback", label: "Post-Tax Netback ($/boe)" },
      ],
      rows: sensitivityRows,
    });
    downloadText("ukcs-fiscal-sensitivity.csv", csv);
  };

  return (
    <div className="space-y-6">
      {fromNsta && operator ? (
        <div
          role="status"
          className="rounded-lg border border-brass/60 bg-brass/10 px-4 py-3 text-sm leading-relaxed text-steel-200"
        >
          <strong className="text-white">
            {verified ? "Pre-filled from delayed NSTA PPRS gross operated output" :
              "Edited or unverified scenario based on a delayed NSTA PPRS gross operated output link"}
          </strong>{" "}for{" "}
          <strong className="text-white">{operator}</strong>. NSTA reports gross operated volumes, not net working
          interest. Check the inputs and adjust production to your net WI. Informational model only, not financial or tax advice.
        </div>
      ) : null}
      {/* Preset Scenario Selector */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="h3">Scenario Presets</h2>
            <p className="mt-0.5 text-xs text-steel-400">
              Interactive institutional scenario engine — adjust inputs below to stress-test UKCS operator cash flows.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="whitespace-nowrap rounded border border-brass/50 bg-brass/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-brass hover:bg-brass/20"
            >
              Export Sensitivity CSV
            </button>
            <button
              type="button"
              disabled={!valid}
              onClick={() => void copyScenarioLink()}
              className="whitespace-nowrap rounded border border-border-strong bg-surface-2 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-primary hover:border-brass hover:text-brass"
            >
              {copied ? "Scenario link copied" : "Copy scenario link"}
            </button>
          </div>
        </div>
        {!valid && <p role="alert">Enter values within the stated limits before sharing this scenario.</p>}
        {manualLink && <input className="mt-2 w-full" aria-label="Copy link manually" readOnly value={manualLink} onFocus={(e) => e.target.select()} />}
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.input)}
              className="rounded border border-border-hairline bg-surface-2 p-3 text-left transition hover:border-brass/60"
            >
              <div className="text-xs font-semibold text-white">{p.label}</div>
              <div className="mt-1 text-[11px] leading-snug text-steel-400">{p.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Inputs + Waterfall Output */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card space-y-4 lg:col-span-5">
          <h3 className="h3">Operating & Fiscal Inputs</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-steel-300">
              Net Production (kboe/d)
              <input
                type="number"
                step="0.01"
                min="1"
                max="500"
                value={input.productionKboed}
                onChange={(e) => setField("productionKboed", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              Liquids Share (0.0 – 1.0)
              <input
                type="number"
                step="0.001"
                min="0"
                max="1"
                value={input.liquidsShare}
                onChange={(e) => setField("liquidsShare", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              Realised Brent ($/bbl)
              <input
                type="number"
                step="0.1"
                min="20"
                max="150"
                value={input.brentUsdBbl}
                onChange={(e) => setField("brentUsdBbl", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              Realised UK Gas ($/boe)
              <input
                type="number"
                step="1"
                min="10"
                max="150"
                value={input.gasUsdBoe}
                onChange={(e) => setField("gasUsdBoe", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              Unit Opex ($/boe)
              <input
                type="number"
                step="1"
                min="5"
                max="80"
                value={input.opexUsdBoe}
                onChange={(e) => setField("opexUsdBoe", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              Qualifying Capex ($m/yr)
              <input
                type="number"
                step="10"
                min="0"
                max="2500"
                value={input.capexUsdM}
                onChange={(e) => setField("capexUsdM", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              Decommissioning ($m/yr)
              <input
                type="number"
                step="5"
                min="0"
                max="1500"
                value={input.decomUsdM}
                onChange={(e) => setField("decomUsdM", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="block text-xs text-steel-300">
              EPL Windfall Rate (0.38 = 38%)
              <input
                type="number"
                step="0.01"
                min="0"
                max="0.5"
                value={input.eplRate}
                onChange={(e) => setField("eplRate", parseFloat(e.target.value))}
                className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
          </div>
          <label className="block text-xs text-steel-300">
            EPL Decarbonisation Investment Uplift (0.00 standard post-Nov 2024; 0.66 electrification)
            <input
              type="number"
              step="0.02"
              min="0"
              max="1"
              value={input.eplUpliftRate}
              onChange={(e) => setField("eplUpliftRate", parseFloat(e.target.value))}
              className="mt-1 w-full rounded border border-border-hairline bg-surface-2 px-2.5 py-1.5 font-mono text-sm text-white"
            />
          </label>
        </div>

        <div className="card space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="h3">Annual UKCS Cash-Flow & Tax Waterfall</h3>
            <span className="font-mono text-xs text-brass">
              Headline Marginal Rate: {result.headlineMarginalRatePct.toFixed(0)}%
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded border border-border-hairline bg-surface-2 p-3">
              <div className="font-mono text-[10px] uppercase text-steel-500">Post-Tax Free Cash Flow</div>
              <div className={`mt-1 font-mono text-xl font-bold ${result.postTaxFreeCashFlowUsdM >= 0 ? "text-bull" : "text-bear"}`}>
                {fmtUsdM(result.postTaxFreeCashFlowUsdM)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-steel-400">
                {result.postTaxNetbackUsdBoe.toFixed(2)} $/boe post-tax
              </div>
            </div>
            <div className="rounded border border-border-hairline bg-surface-2 p-3">
              <div className="font-mono text-[10px] uppercase text-steel-500">Net UK Tax Take</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">
                {fmtUsdM(result.netTotalTaxUsdM)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-steel-400">
                {result.effectiveTaxRatePct.toFixed(1)}% of EBITDA
              </div>
            </div>
            <div className="rounded border border-border-hairline bg-surface-2 p-3">
              <div className="font-mono text-[10px] uppercase text-steel-500">Pre-Tax Cash Breakeven</div>
              <div className="mt-1 font-mono text-xl font-bold text-brass">
                ${result.cashBreakevenBrentUsdBbl.toFixed(1)}/bbl
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-steel-400">
                {result.annualVolumeMmboe.toFixed(1)} MMboe/yr net
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                  <th className="py-2 pr-3">Line Item</th>
                  <th className="py-2 px-3 text-right">Annual ($m)</th>
                  <th className="py-2 pl-3">Statutory Basis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline font-mono">
                <tr>
                  <td className="py-2 pr-3 font-sans text-steel-200">Gross Hydrocarbon Revenue</td>
                  <td className="py-2 px-3 text-right text-white">{fmtUsdM(result.grossRevenueUsdM)}</td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">
                    Blended ${result.blendedRealisedUsdBoe.toFixed(2)}/boe
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-steel-200">Lifting & Tariff Opex</td>
                  <td className="py-2 px-3 text-right text-steel-300">-{fmtUsdM(result.opexUsdM)}</td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">Deductible across RFCT, SC & EPL</td>
                </tr>
                <tr className="bg-surface-2/60">
                  <td className="py-2 pr-3 font-sans font-semibold text-white">Operating EBITDA</td>
                  <td className="py-2 px-3 text-right font-semibold text-white">{fmtUsdM(result.ebitdaUsdM)}</td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">Pre-capex, pre-decom cash margin</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-steel-200">Ring-Fence CT (30%) + SC (10%)</td>
                  <td className="py-2 px-3 text-right text-bear">-{fmtUsdM(result.rfctTaxUsdM + result.scTaxUsdM)}</td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">After 100% FYA capex & decom</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans text-steel-200">Energy Profits Levy ({(input.eplRate * 100).toFixed(0)}%)</td>
                  <td className="py-2 px-3 text-right text-bear">-{fmtUsdM(result.eplTaxUsdM)}</td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">
                    100% FYA + {(input.eplUpliftRate * 100).toFixed(0)}% uplift; decom excluded
                  </td>
                </tr>
                {result.decomTaxReliefUsdM > 0 && (
                  <tr>
                    <td className="py-2 pr-3 font-sans text-steel-200">Decom Loss Carryback Relief</td>
                    <td className="py-2 px-3 text-right text-bull">+{fmtUsdM(result.decomTaxReliefUsdM)}</td>
                    <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">40% RFCT+SC relief cap</td>
                  </tr>
                )}
                <tr className="bg-surface-2/80">
                  <td className="py-2 pr-3 font-sans font-semibold text-white">Post-Tax Free Cash Flow</td>
                  <td className={`py-2 px-3 text-right font-bold ${result.postTaxFreeCashFlowUsdM >= 0 ? "text-bull" : "text-bear"}`}>
                    {fmtUsdM(result.postTaxFreeCashFlowUsdM)}
                  </td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-steel-400">
                    After ${input.capexUsdM.toFixed(0)}m capex & ${input.decomUsdM.toFixed(0)}m decom
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Brent Price Sensitivity Matrix */}
      <section className="card">
        <h3 className="h3">Dated Brent Price Sensitivity ($55 – $95/bbl)</h3>
        <p className="mt-1 text-xs text-steel-400">
          Illustrates asymmetric upside capture under the 78% marginal rate and why decommissioning-heavy operators face elevated effective tax rates above 80% of cash flow after capex.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                <th className="py-2 pr-3">Dated Brent</th>
                <th className="py-2 px-3 text-right">EBITDA ($m)</th>
                <th className="py-2 px-3 text-right">Net UK Tax ($m)</th>
                <th className="py-2 px-3 text-right">Eff. Tax / EBITDA</th>
                <th className="py-2 px-3 text-right">Post-Tax FCF ($m)</th>
                <th className="py-2 pl-3 text-right">Post-Tax Netback ($/boe)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline font-mono">
              {sensitivityRows.map((row) => (
                <tr key={row.brent}>
                  <td className="py-2 pr-3 font-semibold text-white">{row.brent}</td>
                  <td className="py-2 px-3 text-right text-steel-200">${row.ebitda}m</td>
                  <td className="py-2 px-3 text-right text-bear">${row.netTax}m</td>
                  <td className="py-2 px-3 text-right text-brass">{row.effRate}</td>
                  <td className={`py-2 px-3 text-right font-semibold ${parseFloat(row.fcf) >= 0 ? "text-bull" : "text-bear"}`}>
                    ${row.fcf}m
                  </td>
                  <td className="py-2 pl-3 text-right text-steel-200">${row.netback}/boe</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

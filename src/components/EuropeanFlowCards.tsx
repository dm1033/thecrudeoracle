import type { ReactNode } from "react";
import type { EuropeanFlows } from "@/lib/european-flows";

function signed(value: number): string {
  return value.toLocaleString("en-GB", { maximumFractionDigits: 0 });
}

function CardShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card flex flex-col">
      <h2 className="text-base font-semibold text-white">{title}</h2>
      {children}
    </section>
  );
}

export default function EuropeanFlowCards({ flows }: { flows: EuropeanFlows }) {
  const nominations = flows.nominations;
  const sendOut = flows.sendOut;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <CardShell title="European pipeline nominations">
        <p className="mt-1 text-xs leading-relaxed text-steel-500">
          ENTSOG Transparency Platform, indicator Nomination. Point rows from this response only. Not a European total. A point name that contains TTF or NBP is the interconnection label. The value is kWh/d, not a price.
        </p>
        {nominations.status === "ok" ? (
          <>
            <p className="mt-3 text-[11px] text-steel-500">
              {nominations.numericRows} nomination {nominations.numericRows === 1 ? "row" : "rows"} with a number. Showing {nominations.rows.length}. Fetched {flows.retrievedAt}.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs text-steel-300">
                <caption className="sr-only">ENTSOG nomination points in this response</caption>
                <thead>
                  <tr className="text-[11px] uppercase tracking-wide text-steel-500">
                    <th className="py-1 pr-2">Point</th>
                    <th className="py-1 pr-2">Direction</th>
                    <th className="py-1 pr-2 text-right">Value</th>
                    <th className="py-1">Gas day</th>
                  </tr>
                </thead>
                <tbody>
                  {nominations.rows.map((row) => (
                    <tr key={`${row.point}-${row.direction}-${row.periodFrom}`} className="border-t border-ink-700">
                      <td className="py-1.5 pr-2">{row.point}</td>
                      <td className="py-1.5 pr-2">{row.direction || "—"}</td>
                      <td className="num py-1.5 pr-2 text-right text-white">
                        {signed(row.value)} {row.unit}
                      </td>
                      <td className="py-1.5 font-mono text-[11px]">{row.periodFrom.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-steel-500">{nominations.lag}</p>
            <p className="mt-2 text-[11px] text-steel-500">
              Source:{" "}
              <a href={nominations.sourceUrl} className="text-gold-400 underline">
                {nominations.source}
              </a>
              . Latest update in this table: {nominations.rows[0]?.updatedAt ?? "—"}.
            </p>
          </>
        ) : (
          <div className="mt-4 rounded border border-ink-700 bg-ink-900 p-3 text-sm leading-relaxed text-steel-300">
            <p className="font-semibold text-white">Data temporarily unavailable</p>
            <p className="mt-1 text-steel-400">No figure is shown. {nominations.reason}</p>
          </div>
        )}
      </CardShell>

      <CardShell title="LNG terminal send-out">
        <p className="mt-1 text-xs leading-relaxed text-steel-500">
          GIE ALSI European Union LNG send-out, beside the AGSI+ storage card. Not an NBP or TTF price.
        </p>
        {sendOut.status === "ok" && sendOut.sendOutGwhPerDay != null ? (
          <>
            <p className="num mt-4 text-lg font-semibold text-white">
              {sendOut.sendOutGwhPerDay.toLocaleString("en-GB", { maximumFractionDigits: 1 })} GWh/d
            </p>
            <p className="mt-1 text-[11px] text-steel-500">Gas day {sendOut.gasDay}. Fetched {flows.retrievedAt}.</p>
            <p className="mt-3 text-[11px] leading-relaxed text-steel-500">{sendOut.lag}</p>
            <p className="mt-2 text-[11px] text-steel-500">
              Source:{" "}
              <a href={sendOut.sourceUrl} className="text-gold-400 underline">
                {sendOut.source}
              </a>
              . GIE publishes the sendOut field in GWh/d.
            </p>
          </>
        ) : (
          <div className="mt-4 rounded border border-ink-700 bg-ink-900 p-3 text-sm leading-relaxed text-steel-300">
            <p className="font-semibold text-white">Data temporarily unavailable</p>
            <p className="mt-1 text-steel-400">No figure is shown. {sendOut.reason}</p>
          </div>
        )}
      </CardShell>
    </div>
  );
}

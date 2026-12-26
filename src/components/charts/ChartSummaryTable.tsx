import type { ChartSummaryRow } from "@/lib/chart-summary";

/** Crawlable, screen-reader accessible summary of a chart without every historical row. */
export default function ChartSummaryTable({
  caption,
  rows,
}: {
  caption: string;
  rows: ChartSummaryRow[];
}) {
  if (!rows.length) return null;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
            <th className="py-1.5 pr-3" scope="col">
              Figure
            </th>
            <th className="py-1.5" scope="col">
              Value
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-hairline">
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-1.5 pr-3 font-sans font-medium text-steel-300">
                {row.label}
              </th>
              <td className="num py-1.5 text-steel-200">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

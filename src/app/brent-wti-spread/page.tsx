import type { Metadata } from "next";
import ModuleLanding, { ChartPending } from "@/components/modules/ModuleLanding";
import SpreadHistoryChart from "@/components/charts/SpreadHistoryChart";
import { getCurveFeed } from "@/lib/curve";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";

const page = MODULE_LANDINGS.spread;

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

export default async function BrentWtiSpreadPage() {
  const feed = await getCurveFeed();
  const rows = (feed?.history ?? []).flatMap((row) =>
    typeof row.brent_wti === "number" ? [{ date: row.date, brent_wti: row.brent_wti }] : []
  );
  const chart =
    rows.length >= 2 ? (
      <SpreadHistoryChart rows={rows} />
    ) : (
      <ChartPending title="Brent minus WTI — EIA daily spot" />
    );
  return <ModuleLanding page={page} chart={chart} />;
}

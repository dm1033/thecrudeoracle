import type { Metadata } from "next";
import ModuleLanding, { ChartPending } from "@/components/modules/ModuleLanding";
import DualCotChart from "@/components/charts/DualCotChart";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";

const page = MODULE_LANDINGS.cot;

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

export default function CftcCotCrudeOilPage() {
  const feed = getGlobalPositioningFeed();
  const wti = feed.contracts.find((contract) => contract.id === "cftc-wti");
  const chart =
    wti && wti.history.length >= 2 ? (
      <DualCotChart contracts={[wti]} />
    ) : (
      <ChartPending title="NYMEX WTI managed money — CFTC COT" />
    );
  return <ModuleLanding page={page} chart={chart} />;
}

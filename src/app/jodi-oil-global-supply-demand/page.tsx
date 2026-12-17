import type { Metadata } from "next";
import ModuleLanding from "@/components/modules/ModuleLanding";
import JodiFlowChart from "@/components/charts/JodiFlowChart";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";

const page = MODULE_LANDINGS.jodi;

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

export default function JodiOilGlobalSupplyDemandPage() {
  const feed = getGlobalInventoriesFeed();
  const rows = feed.economies.map((economy) => ({
    country: economy.country,
    production: economy.crude_production_mbd?.value ?? null,
    intake: economy.refinery_intake_mbd?.value ?? null,
    stockChange: economy.crude_closing_stocks_mb?.mom_change ?? null,
  }));
  return (
    <ModuleLanding
      page={page}
      chart={<JodiFlowChart rows={rows} asOf={feed.as_of} source={feed.source_name} />}
    />
  );
}

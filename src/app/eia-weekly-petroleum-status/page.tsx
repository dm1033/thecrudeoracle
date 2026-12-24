import type { Metadata } from "next";
import ModuleLanding from "@/components/modules/ModuleLanding";
import SeasonalChart from "@/components/viz/SeasonalChart";
import { getEiaSeasonalSuite } from "@/lib/eia-seasonal";
import { compactSeasonalSuite } from "@/lib/chart-payload";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";

const page = MODULE_LANDINGS.eia;

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

export default async function EiaWeeklyPetroleumStatusPage() {
  const seasonal = compactSeasonalSuite(await getEiaSeasonalSuite());
  return (
    <ModuleLanding
      page={page}
      chart={
        <section className="border border-border-hairline" aria-label="Five-year seasonal band">
          <SeasonalChart suite={seasonal} />
        </section>
      }
    />
  );
}

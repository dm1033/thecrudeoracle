import type { Metadata } from "next";
import DeskWidget from "@/components/widget/DeskWidget";
import { pageMeta } from "@/lib/seo";
import { loadWidgetDesk } from "@/lib/widget-desk";
import { WIDGET_MANIFEST_PATH, WIDGET_PATH } from "@/lib/widget-meta";

export const revalidate = 7200;

export const metadata: Metadata = {
  ...pageMeta(
    "Crude Oil Desk Widget",
    "Phone home-screen desk with delayed public EIA Brent, WTI, Henry Hub, US crude stocks, CFTC WTI managed money and STEO implied balance, each with its as-of date.",
    WIDGET_PATH,
    {
      keywords: [
        "oil price widget",
        "Brent crude oil price",
        "WTI crude oil price",
        "EIA crude stocks",
        "CFTC COT",
        "phone home screen",
      ],
    }
  ),
  manifest: WIDGET_MANIFEST_PATH,
  appleWebApp: {
    capable: true,
    title: "Crude Desk",
    statusBarStyle: "black-translucent",
  },
};

export default async function WidgetPage() {
  const desk = await loadWidgetDesk();
  return <DeskWidget desk={desk} />;
}

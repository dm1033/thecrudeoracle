import { SITE } from "@/lib/site";

export function webApplicationLd(input: {
  name: string;
  path: string;
  description: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: input.name,
    url: `${SITE.url}${input.path}`,
    description: input.description,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    publisher: { "@id": `${SITE.url}/#organization` },
  };
}

export function toolsCollectionLd(
  tools: readonly { name: string; path: string }[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Quantitative Crude Oil & Gas Data Tools",
    url: `${SITE.url}/tools`,
    isAccessibleForFree: true,
    publisher: { "@id": `${SITE.url}/#organization` },
    hasPart: tools.map((tool) => ({
      "@type": "WebApplication",
      name: tool.name,
      url: `${SITE.url}${tool.path}`,
      isAccessibleForFree: true,
      applicationCategory: "FinanceApplication",
    })),
  };
}

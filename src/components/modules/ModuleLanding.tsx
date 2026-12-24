import Link from "next/link";
import type { ReactNode } from "react";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import type { EditorialPart, ModuleLandingCopy } from "@/lib/module-landings";

function EditorialFragment({ part }: { part: EditorialPart }) {
  switch (part.type) {
    case "text":
      return part.value;
    case "link":
      if (part.href.startsWith("http://") || part.href.startsWith("https://")) {
        return (
          <a href={part.href} target="_blank" rel="noopener noreferrer">
            {part.value}
          </a>
        );
      }
      return <Link href={part.href}>{part.value}</Link>;
    default: {
      const unreachable: never = part;
      return unreachable;
    }
  }
}

export function ChartPending({ title }: { title: string }) {
  return (
    <figure className="card">
      <figcaption className="text-sm font-semibold text-white">{title}</figcaption>
      <p className="mt-3 text-sm leading-relaxed text-steel-400">
        The source file for this chart is not loaded, so no stand-in series is shown.
      </p>
    </figure>
  );
}

/** Optional lead, then the chart, then the indexable note. The note stays under the chart. */
export default function ModuleLanding({
  page,
  chart,
  lead,
}: {
  page: ModuleLandingCopy;
  chart: ReactNode;
  lead?: ReactNode;
}) {
  const headingId = `${page.path.replaceAll("/", "")}-note`;
  return (
    <>
      <div className="border-b border-ink-700 bg-ink-900">
        <div className="container-site py-6 sm:py-8">
          <p className="eyebrow">{page.eyebrow}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">{page.h1}</h1>
        </div>
      </div>
      <div className="container-site space-y-10 py-8">
        {lead}
        <section aria-label={page.h1}>{chart}</section>
        <article className="prose-dark max-w-3xl border-t border-ink-700 pt-8" aria-labelledby={headingId} data-module-editorial="">
          <h2 id={headingId}>{page.editorial.heading}</h2>
          {page.editorial.paragraphs.map((paragraph, index) => (
            <p key={index}>
              {paragraph.map((part, partIndex) => (
                <EditorialFragment key={partIndex} part={part} />
              ))}
            </p>
          ))}
        </article>
        <DisclaimerBlock />
      </div>
    </>
  );
}

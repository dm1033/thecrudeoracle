import Image from "next/image";

const CRESTS = [
  {
    src: "/brand/crest-analyst.jpg",
    alt: "The Crude Oracle Sector Analyst crest, black and gold with blue gems",
  },
  {
    src: "/brand/crest-teal.jpg",
    alt: "Sector Analyst crest, cream and teal",
  },
  {
    src: "/brand/crest-violet.jpg",
    alt: "Sector Analyst crest, black and gold with violet gems",
  },
] as const;

export default function SectorCrests({ className = "" }: { className?: string }) {
  return (
    <ul className={`grid grid-cols-3 gap-3 ${className}`} aria-label="Sector Analyst crests">
      {CRESTS.map((crest) => (
        <li key={crest.src} className="overflow-hidden border border-ink-700 bg-ink-950">
          <Image
            src={crest.src}
            alt={crest.alt}
            width={1408}
            height={1408}
            className="h-auto w-full"
            sizes="(min-width: 768px) 220px, 30vw"
          />
        </li>
      ))}
    </ul>
  );
}

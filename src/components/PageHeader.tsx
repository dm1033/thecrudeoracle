import Image from "next/image";

export default function PageHeader({
  eyebrow,
  title,
  intro,
  artwork,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  artwork?: "tanker-wake" | "north-sea" | "platform-dusk-sm";
}) {
  return (
    <div className="subhead">
      {artwork && <Image unoptimized priority src={"/images/" + artwork + ".webp"} alt="" width="1000" height="500" />}
      <div className="container-site py-9 sm:py-12">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {intro && <p className="mt-3 max-w-3xl text-sm leading-relaxed text-steel-400 sm:text-base">{intro}</p>}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { deskCommandFor } from "@/lib/desk-command-context";
import { linkedCommand } from "@/lib/desk-links";
import DeskTerminal from "@/components/desk-bot/DeskTerminal";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta(
  "Desk Bot: oil & gas market intelligence",
  "Ask about EIA prices, stocks, world balance, CFTC positioning and supply-route news. Every figure is sourced and dated. Not financial advice.",
  "/desk-bot"
);

export default async function DeskBotPage({ searchParams }: { searchParams?: { cmd?: string | string[] } }) {
  const command = linkedCommand(searchParams?.cmd);
  const result = command ? await deskCommandFor(command) : null;
  return (
    <>
      <div className="border-b border-border-hairline px-4 py-3">
        <p className="eyebrow">Commodities research terminal</p>
        <h1 className="font-serif text-2xl text-ink-primary">Desk Bot</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-secondary">
          Slash commands read the published desk and pin a table. A written question still uses the Desk Lead. Figures stay sourced and dated. This is not investment advice.
        </p>
      </div>
      <DeskTerminal key={command ?? "desk"} linkedResult={result} />
      <div className="container-site py-8">
        <DisclaimerBlock />
      </div>
    </>
  );
}

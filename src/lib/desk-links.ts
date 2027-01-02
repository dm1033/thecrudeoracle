import { CHOKEPOINTS } from "@/lib/chokepoints";

export const DESK_COMMANDS = [
  "/cot-global", "/ukcs-fields", "/global-stocks", "/spread brent-wti",
  "/eia-summary", "/chokepoint hormuz", "/balance-global",
];

// A shared link may only select a known, deterministic table. Never send URL text to AI.
export function linkedCommand(value: string | string[] | undefined): string | null {
  if (typeof value !== "string") return null;
  return DESK_COMMANDS.includes(value) || CHOKEPOINTS.some(({ id }) => value === `/chokepoint ${id}`) ? value : null;
}

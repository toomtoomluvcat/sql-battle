import type { StoryIntro } from "./types";
/** What one story effect such as "power+15" means, in a few words. */
export function effect(f: string): string {
  const [, k, v] = f.match(/^(\w+?)([+-]\d+)$/) ?? ["", f, "0"], n = Math.abs(Number(v));
  switch (k) {
    case "hp": return Number(v) < 0 ? `-${n} HP` : `Heals ${n} HP`;
    case "life": return `+${n} max HP`;
    case "power": return `+${n}% damage`;
    case "skill": return `+${n}% skill`;
    case "guard": return `+${n} shield in the last battle`;
    case "slow": return `Demon King ${n}% slower`;
    case "weaken": return `Demon King starts with ${n}% less HP`;
    case "dawn": return `+${n} HP every morning`;
    default: return f;
  }
}
export const boonText = (tale: StoryIntro | null | undefined, npc: string) => (tale?.boons[npc]?.fx ?? []).map(effect).join(", ");

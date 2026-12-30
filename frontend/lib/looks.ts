/** NPCs that look different from the playable character of the same name. */
const LOOK: Record<string, string> = { goblin: "cook", thief: "vex" };
export const spriteOf = (npc: string) => LOOK[npc] ?? npc;

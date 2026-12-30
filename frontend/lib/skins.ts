/** Every look a player can wear. This is the only file of the website to change for a new skin, next to its drawing in ART (sprites.ts).
 *
 *  To add a skin:
 *  1. Draw it in ART. Its id is the class plus a number: warrior3, thief2. New colours go into PAL.
 *  2. Give it a line below. The type tells what it needs, and its fighting style brings all the ANIMATIONS along.
 *  3. Add the id to `skins` in backend/raid.go, so the server accepts it.
 *  4. Run `node e2e/skins.mjs`: it plays every animation of every look and says what is missing. `node mockup/skins/make.mjs` updates the preview page. */
export type Style = "slash" | "bash" | "thrust" | "dash" | "bolt" | "prayer";
export type Look = {
  /** The name on the skin button. */ label: string;
  /** How it fights. The style decides the attack, the block or dodge, and the class's own move. */ kind: Style;
  /** The colour letter of the sleeve, for the arm that holds the weapon. */ arm: string;
  /** A weapon from TOOL in moves.ts, for a look that is drawn without one. */ tool?: "sword" | "dagger" | "staff" | "cross";
  /** For a look that is drawn with its weapon: the first column of the weapon. It is cut out and moves by itself. */ held?: number;
  /** Three colours of its magic, light to dark. Needed by bolt and prayer. */ col?: [string, string, string];
  /** How many bolts it fires. */ bolts?: number;
  /** A robe instead of legs. */ robe?: boolean;
  /** The first row below the head, when that is not row 8. */ neck?: number;
  /** Loose cloth waves from this row down. */ wave?: number;
};
export const LOOKS: Record<string, Look> = {
  warrior: { label: "Classic", kind: "slash", tool: "sword", arm: "m" },
  warrior2: { label: "Second skin", kind: "slash", tool: "sword", arm: "N" },
  shieldbearer: { label: "Classic", kind: "bash", arm: "m" },
  shieldbearer2: { label: "Second skin", kind: "thrust", held: 13, arm: "H", neck: 7 },
  thief: { label: "Classic", kind: "dash", tool: "dagger", arm: "d" },
  wizard: { label: "Classic", kind: "bolt", tool: "staff", arm: "u", col: ["#ffffff", "#93c4f0", "#2c56c4"], robe: true, wave: 14 },
  wizard2: { label: "Second skin", kind: "bolt", held: 12, arm: "w", col: ["#ffffff", "#ff9aa8", "#c2383f"], bolts: 3, robe: true, wave: 14 },
  bishop: { label: "Classic", kind: "prayer", tool: "cross", arm: "w", col: ["#ffffff", "#fff0b0", "#ffd166"], robe: true },
  bishop2: { label: "Second skin", kind: "prayer", tool: "cross", arm: "A", col: ["#ffffff", "#e2f5b8", "#8fb36b"], robe: true, neck: 8, wave: 14 },
};
/** What every look has to be able to do. A new entry here fails to compile until moves.ts knows how to play it. */
export const ANIMATIONS = ["attack", "hit", "dodge", "fall", "hurt", "weak", "own", "look", "stretch", "think", "wave", "cheer", "sit", "sleep"] as const;
export type Animation = (typeof ANIMATIONS)[number];
/** One number out of every look that has it, as { id: number }. */
export const each = (k: "held" | "neck" | "wave"): Record<string, number> => Object.fromEntries(Object.entries(LOOKS).flatMap(([id, l]) => l[k] === undefined ? [] : [[id, l[k]]]));

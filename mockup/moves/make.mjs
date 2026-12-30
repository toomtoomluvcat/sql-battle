// Packs the game's own drawing code into game.js and moves.js, so the preview shows the real characters, skins and moves. Run: node mockup/moves/make.mjs
import { readFileSync, writeFileSync } from "fs"; import { stripTypeScriptTypes } from "module";
let out = "";
for (const f of ["sprites", "skins", "bosses", "idle", "rooms", "themes"]) {
  let s = stripTypeScriptTypes(readFileSync(new URL(`../../frontend/lib/${f}.ts`, import.meta.url), "utf8")); const names = [...s.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
  s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*"\.\/(\w+)";/gm, (_, n, m) => `const {${n}} = G.${m};`).replace(/^import .*$/gm, "").replace(/^export /gm, "");
  out += `G.${f} = (() => {\n${s}\nreturn { ${names.join(", ")} };\n})();\n`;
}
writeFileSync(new URL("game.js", import.meta.url), `const G = {};\n${out}`);
// moves.ts becomes a plain script: the page plays its tables directly.
let m = stripTypeScriptTypes(readFileSync(new URL("../../frontend/lib/moves.ts", import.meta.url), "utf8")).replace(/^import .*$/gm, "").replace(/^export /gm, ""); m = m.slice(0, m.indexOf("/** What a healthy hero does while waiting"));
writeFileSync(new URL("moves.js", import.meta.url), `const { ART, PAL, wide } = G.sprites, { drawIdle } = G.idle, { LOOKS } = G.skins;\n${m.trim()}\n`);

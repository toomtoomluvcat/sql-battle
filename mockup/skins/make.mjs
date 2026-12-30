// Packs the game's drawings, skins and moves for this page. A new skin in frontend/lib/skins.ts shows up by itself. Run: node mockup/skins/make.mjs
import { readFileSync, writeFileSync } from "fs"; import { stripTypeScriptTypes } from "module";
let out = "const G = { fx: { acts: {}, calm: () => false, typedAt: { t: 0 } } };\n";
for (const f of ["sprites", "skins", "bosses", "idle", "moves", "rooms", "themes"]) {
  let s = stripTypeScriptTypes(readFileSync(new URL(`../../frontend/lib/${f}.ts`, import.meta.url), "utf8")); const names = [...s.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
  s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*"\.\/(\w+)";/gm, (_, n, m) => `const {${n}} = G.${m};`).replace(/^import .*$/gm, "").replace(/^export /gm, "");
  out += `G.${f} = (() => {\n${s}\nreturn { ${names.join(", ")} };\n})();\n`;
}
writeFileSync(new URL("game.js", import.meta.url), out);

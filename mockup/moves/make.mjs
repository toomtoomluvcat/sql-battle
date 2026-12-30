// Packs the game's own drawing code into game.js, so the preview shows the real characters. Run: node mockup/moves/make.mjs
import { readFileSync, writeFileSync } from "fs"; import { stripTypeScriptTypes } from "module";
let out = "";
for (const f of ["sprites", "bosses", "idle", "rooms", "themes"]) {
  let s = stripTypeScriptTypes(readFileSync(new URL(`../../frontend/lib/${f}.ts`, import.meta.url), "utf8")); const names = [...s.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
  s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*"\.\/(\w+)";/gm, (_, n, m) => `const {${n}} = G.${m};`).replace(/^import .*$/gm, "").replace(/^export /gm, "");
  out += `G.${f} = (() => {\n${s}\nreturn { ${names.join(", ")} };\n})();\n`;
}
writeFileSync(new URL("game.js", import.meta.url), `const G = {};\n${out}`);

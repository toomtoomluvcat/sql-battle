/* Formats every reference answer (lowercase too) and checks that only spaces and capitals change. No browser and no server needed. */
import { readFileSync } from "fs"; 
const front = new URL("../frontend/", import.meta.url), { tidy, shout, loadTidy } = await import(new URL("lib/sql.ts", front)); await loadTidy();
const read = f => JSON.parse(readFileSync(new URL("../backend/data/" + f, import.meta.url))), sqls = ["quests.json", "boss_quests.json", "story_quests.json"].flatMap(f => read(f).map(q => q.sql));
const cols = new Set(Object.entries(read("schema.json")).flatMap(([t, c]) => [t, ...c.map(x => x[0])])); let bad = 0, moved = 0;
for (const q of sqls) for (const s of [q, q.replace(/'[^']*'|[A-Z]+/g, x => x[0] === "'" ? x : x.toLowerCase())]) {
  const f = tidy(s); if (f !== s) moved++; if (tidy(f) !== f) { bad++; console.log("NOT STABLE", f); }
  for (const w of f.replace(/'[^']*'/g, "").match(/\b[A-Z_]{2,}\b(?!\()/g) ?? []) if (cols.has(w.toLowerCase())) { bad++; console.log("COLUMN IN CAPITALS", w, "|", f); }
  for (const w of f.replace(/'[^']*'/g, "").match(/\b(select|from|where|join|and|group|order|by|count|sum)\b/g) ?? []) { bad++; console.log("STILL SMALL", w, "|", f); }
}
for (const c of cols) if (shout(c, " ")) { bad++; console.log("COLUMN WOULD BE SHOUTED", c); }
const long = tidy("select h.name, count(*) as n from heroes h join bags b on b.hero_id = h.id where h.level > 3 and h.home = 'select me' group by h.name order by n desc limit 3"); console.log(long);
if (tidy("select from where ((") !== "select from where ((" ) console.log("broken text was changed:", tidy("select from where (("));
console.log(bad || moved < sqls.length ? "FAIL " + bad : `ALL OK ${sqls.length} answers`); process.exit(bad ? 1 : 0);

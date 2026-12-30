import { PostgreSQL, SQLDialect } from "@codemirror/lang-sql";
import type { Completion } from "@codemirror/autocomplete";
/** The words the editor knows. PostgreSQL has hundreds more, but many of them (name, level, day) are columns in our quests. */
const KEYWORDS = "select distinct from where group by having order asc desc nulls limit offset fetch join inner left right full outer cross natural lateral on using as and or not in is between like ilike similar any all some exists case when then else end union intersect except with recursive over partition filter within window rows range preceding following unbounded current values interval";
const TYPES = "int integer bigint smallint numeric decimal real float text varchar char boolean bool date timestamp time";
const FUNCS = "count sum avg min max round floor ceil abs mod power sqrt greatest least coalesce nullif length lower upper trim ltrim rtrim replace substring position concat concat_ws string_agg array_agg bool_and bool_or left right reverse initcap split_part strpos cast extract date_trunc now row_number rank dense_rank ntile lag lead first_value last_value percentile_cont generate_series";
const set = (s: string) => new Set(s.split(" ")), keywords = set(KEYWORDS + " null true false"), types = set(TYPES), funcs = set(FUNCS);
export const dialect = SQLDialect.define({ ...PostgreSQL.spec, keywords: KEYWORDS, types: TYPES, builtin: FUNCS.replace(/\b(left|right|power) /g, "") });
/** The word as it should be written, or null if it is no SQL word. A function only counts when its bracket follows. */
export function shout(word: string, before: string): string | null {
  const w = word.toLowerCase();
  const known = before === "(" ? funcs.has(w) || keywords.has(w) || types.has(w) : keywords.has(w);
  return known && word !== word.toUpperCase() ? word.toUpperCase() : null;
}
export type Tables = Record<string, { cols: string[][] }>;
/** Suggestions, the most useful ones for this quest first. */
export function words(tables: Tables): Completion[] {
  const cols = new Map<string, { ty: string; of: string[] }>();
  for (const t in tables) for (const [c, ty] of tables[t].cols) { const x = cols.get(c); if (x) x.of.push(t); else cols.set(c, { ty, of: [t] }); }
  return [...[...cols].map(([label, x]) => ({ label, type: "column", detail: x.of.join(", "), info: undefined, boost: 3 })), ...Object.keys(tables).map(label => ({ label, type: "table", detail: "table", boost: 2 })),
    ...["GROUP BY", "ORDER BY", "PARTITION BY", "LEFT JOIN", "IS NULL", "IS NOT NULL"].map(label => ({ label, type: "keyword", boost: 1 })),
    ...[...keywords].filter(k => !cols.has(k) && !/^(by|current|within|similar|natural|nulls|fetch|rows|range|preceding|following|unbounded|recursive|lateral)$/.test(k)).map(k => ({ label: k.toUpperCase(), type: "keyword" })),
    ...[...funcs].filter(f => !/^(left|right)$/.test(f)).map(f => ({ label: f.toUpperCase(), type: "function", detail: "function", apply: f.toUpperCase() + "(", boost: -1 }))];
}
const bare = (s: string) => s.replace(/\s+/g, "").toLowerCase(), depth = (l: string) => l.length - l.trimStart().length;
const CLAUSE = /^(SELECT( DISTINCT)?|FROM|WHERE|GROUP BY|HAVING|ORDER BY|PARTITION BY|LIMIT|OFFSET)$/i, WIDE = 64;
/** The formatter gives every clause a line of its own. This puts short clauses on one line, as people write them. */
function compact(text: string): string {
  const L = text.split("\n");
  for (let i = L.length - 1; i >= 0; i--) {
    const k = depth(L[i]), head = L[i].trim(); if (!CLAUSE.test(head) || i + 1 >= L.length || depth(L[i + 1]) <= k) continue;
    let end = i + 1; while (end < L.length && depth(L[end]) > k) end++;
    const body = L.slice(i + 1, end), split = body.some(l => /^\s*(AND|OR|([A-Z]+ )*JOIN)\b/i.test(l)); if (body.some(l => /--|\/\*/.test(l))) continue;
    const one = L[i] + " " + body.map(l => l.trim()).join(" ");
    if (!split && body.every(l => depth(l) === k + 2) && one.length <= WIDE) { L.splice(i, end - i, one); continue; }
    if (/^SELECT/i.test(head) && body.length > 1) continue; // a long list of columns stays one per line
    const back = /^FROM$/i.test(head) || /\($/.test(body[0]);
    L.splice(i, end - i, L[i] + " " + body[0].trim(), ...body.slice(1).map(l => back ? l.slice(2) : l));
  }
  return L.join("\n");
}
let lib: typeof import("sql-formatter") | null = null;
/** The formatter is big, so it loads when the first editor opens. Until then tidy changes nothing. */
export const loadTidy = async () => { lib ??= await import("sql-formatter").catch(() => null); };
/** Tidies a query: new lines, spaces and capitals. Anything it can't read stays as it is, and so does anything that would change more than that. */
export function tidy(q: string): string {
  if (!lib || !q.trim()) return q;
  try {
    const out = compact(lib.formatDialect(q, { dialect: lib.postgresql, tabWidth: 2, expressionWidth: 60 })).replace(/'(?:[^']|'')*'|"[^"]*"|--.*|\/\*[\s\S]*?\*\/|\.\w+|\w+(?=(\s*\()?)/g, (w, open) => /^\w/.test(w) ? shout(w, open ? "(" : " ") ?? w : w);
    return bare(out) === bare(q) ? out : q;
  } catch { return q; }
}

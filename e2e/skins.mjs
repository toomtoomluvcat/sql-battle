/* Plays every animation of every look on a pretend canvas. No browser and no server needed. Run it after adding a skin. */
import { readFileSync } from "fs"; import { registerHooks } from "module";
registerHooks({ resolve: (s, c, next) => next(/^\.\/\w+$/.test(s) ? s + ".ts" : s, c) }); globalThis.matchMedia ??= () => ({ matches: false });
const lib = new URL("../frontend/lib/", import.meta.url), { ANIMATIONS, LOOKS } = await import(new URL("skins.ts", lib)), { ART, PAL, baseOf, wide } = await import(new URL("sprites.ts", lib)), { drawAnimation, lengthOf } = await import(new URL("moves.ts", lib));
const bad = [], go = readFileSync(new URL("../backend/raid.go", import.meta.url), "utf8"), server = [...go.match(/var skins = \[\]string\{(.*)\}/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]), skins = Object.keys(LOOKS).filter(id => baseOf(id) !== id);
for (const id of skins) if (!server.includes(id)) bad.push(`${id}: not in skins of backend/raid.go`); for (const id of server) if (!LOOKS[id]) bad.push(`${id}: the server has it, skins.ts does not`);
for (const [id, l] of Object.entries(LOOKS)) {
  if (!ART[id]) { bad.push(`${id}: no drawing in ART`); continue; }
  const rows = ART[id].map(wide); if (rows.length !== 16 || rows.some(r => r.length !== 16)) bad.push(`${id}: the drawing is not 16 by 16`);
  for (const ch of new Set(rows.join(""))) if (ch !== "." && !PAL[ch]) bad.push(`${id}: colour "${ch}" is not in PAL`); if (!PAL[l.arm]) bad.push(`${id}: arm colour "${l.arm}" is not in PAL`);
  if (/bolt|prayer/.test(l.kind) && l.col?.length !== 3) bad.push(`${id}: ${l.kind} needs three colours in col`); if (!l.tool && !l.held && l.kind !== "bash") bad.push(`${id}: ${l.kind} needs a tool, or held`);
  for (const a of ANIMATIONS) {
    const frames = new Set(); let least = 1e9, far = 0;
    try { for (let u = 0; u < lengthOf(id, a); u += .05) { const px = new Map(), c = { set fillStyle(f) { this.f = f; }, fillRect(x, y, w, h) { if ([x, y, w, h].some(n => !Number.isFinite(n)) || !this.f) throw Error("a rectangle without a size or colour"); far = Math.max(far, Math.abs(x)); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) px.set(x + i + "," + (y + j), this.f); }, save() {}, restore() {}, translate() {}, scale() {} }; drawAnimation(c, id, a, u, 0, 0); least = Math.min(least, px.size); frames.add([...px].sort().join()); } } catch (e) { bad.push(`${id}: ${a} breaks: ${e.message}`); continue; }
    if (least < 60) bad.push(`${id}: ${a} has a nearly empty frame (${least} pixels)`); if (frames.size < 2) bad.push(`${id}: ${a} does not move`); if (far > 90) bad.push(`${id}: ${a} leaves the arena (${far})`);
  }
}
console.log(bad.length ? bad.join("\n") + `\nFAIL ${bad.length}` : `ALL OK ${Object.keys(LOOKS).length} looks, ${ANIMATIONS.length} animations each`); process.exit(bad.length ? 1 : 0);

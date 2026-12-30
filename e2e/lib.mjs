import { firefox } from "playwright"; import fs from "fs"; import os from "os";
export const URL_ = process.env.URL_ ?? "http://localhost:3100", SHOTS = process.env.SHOTS ?? "shots"; fs.mkdirSync(SHOTS, { recursive: true });
const dir = os.homedir() + "/.cache/ms-playwright", ff = fs.readdirSync(dir).filter(x => /^firefox-/.test(x)).sort().at(-1);
export const launch = () => firefox.launch({ executablePath: `${dir}/${ff}/firefox/firefox`, firefoxUserPrefs: { "media.volume_scale": "0.0", "media.cubeb.backend": "null" } });
const read = f => JSON.parse(fs.readFileSync(new URL("../backend/data/" + f, import.meta.url)));
export const answers = Object.fromEntries([...read("quests.json"), ...read("boss_quests.json"), ...read("story_quests.json")].map(q => [q.title, q.sql]));
let bad = 0; export const ok = (n, c, x = "") => { console.log(c ? "ok  " : "FAIL", n, x); if (!c) bad++; };
export const finish = async b => { await b.close(); console.log(bad ? `${bad} FAILED` : "ALL OK"); process.exit(bad ? 1 : 0); };
/** A browser of its own. It takes the first card of every draft, unless a test sets "choose". */
export async function player(b, name, size = { width: 1360, height: 860 }) {
  const c = await b.newContext({ viewport: size }), p = await c.newPage(); p.setDefaultTimeout(15000); await p.addInitScript(() => { setInterval(() => { if (!sessionStorage.getItem("choose")) document.querySelector(".draft .card:not(:disabled)")?.click(); }, 400); }); p.errs = []; p.sent = []; p.on("websocket", w => { p.sent.push("open"); w.on("close", () => p.sent.push("closed")); w.on("framereceived", f => { if (String(f.payload).includes('"bossdown"') && String(f.payload).includes('"t":"event"')) p.bosses = (p.bosses ?? 0) + 1; }); w.on("framesent", f => p.sent.push(String(f.payload).slice(0, 80))); });
  p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && p.errs.push(m.text())); p.name = name; return p;
}
export const code = p => p.evaluate(() => document.querySelector(".cm-content").innerText.replace(/\n$/, ""));
export async function write(p, s) { await p.click(".cm-content"); await p.keyboard.press("Control+a"); await p.keyboard.press("Delete"); if (s) await p.keyboard.insertText(s); }
export const title = async p => (await p.textContent(".pb h3")).replace(/^\d\. /, "");
export async function solve(p, q) { await p.click(`.tab:nth-child(${q + 1})`); await write(p, answers[await title(p)]); await p.waitForTimeout(750); await p.click("#run"); try { await p.waitForSelector(".out h3:has-text('Correct')"); } catch (e) { await p.screenshot({ path: SHOTS + "/fail.png" }); console.log("stuck on", q, await title(p), await p.textContent(".out"), await p.locator(".toast").allTextContents()); throw e; } }
export const score = (p, n = 0) => p.locator(".score").nth(n).textContent().then(Number);
export const ws = (p, t, d = {}) => p.evaluate(([t, d]) => window.__send?.(t, d), [t, d]);
export async function host(p, { mode = "duel", level = "mixed", hero, name = "" } = {}) { await p.goto(URL_); await p.click("text=Start a battle"); if (name) await p.fill("#name", name); await p.click("#next"); await p.click(`.tier:has-text("${{ endless: "Endless", duel: "Duel", story: "Story" }[mode]}")`); await p.click("#next"); await p.click(`.tier:has-text("${{ easy: "Squire", mixed: "Adventurer", medium: "Champion" }[level]}")`); await p.click("#next"); await p.waitForSelector(".code"); if (hero) await p.click(`${mode === "duel" ? ".heroes button" : ".tier"}:has-text("${hero}")`); return p.textContent(".code"); }
export async function join(p, room, hero, raid) { await p.goto(`${URL_}/?room=${room}`); await p.fill("#name", p.name); await p.click("#next"); await p.waitForSelector(".duel"); if (hero) await p.click(`${raid ? ".tier" : ".heroes button"}:has-text("${hero}")`); await p.waitForTimeout(150); await p.click("#ready"); }
export async function pair(a, c) { await join(c, await host(a)); await a.click("#ready:not(:disabled)"); await a.waitForSelector(".cm-content"); await c.waitForSelector(".cm-content"); }
/* Raid: solve whatever quest is on screen. */
export async function strike(p) { const t = await title(p); await write(p, answers[t]); await p.waitForTimeout(720); if (await p.isVisible(".veil, .draft")) return; await p.click("#run", { timeout: 2000 }); await p.waitForFunction(t => !document.querySelector(".pb h3") || document.querySelector(".pb h3").textContent !== t || document.querySelector(".veil, .draft"), t); }

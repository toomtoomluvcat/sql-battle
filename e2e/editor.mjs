/* The code editor: capitals on space, suggestions, colours, and formatting on Run query. */
import { launch, player, ok, finish, write, code, SHOTS, URL_ } from "./lib.mjs";
const [w, h] = (process.env.SIZE ?? "1360x860").split("x").map(Number), SIZE = { width: w, height: h }, b = await launch(), a = await player(b, "Ann", SIZE); await a.goto(URL_); await a.click("text=Practice"); await a.click(".book li:nth-child(3) button"); await a.waitForSelector(".cm-content");
const type = async s => { await a.click(".cm-content"); await a.keyboard.type(s, { delay: 25 }); }, clear = async () => { await a.click(".cm-content"); await a.keyboard.press("Control+a"); await a.keyboard.press("Delete"); }, pop = ".cm-tooltip-autocomplete";
await type("select name from "); ok("capitals come with the space bar", await code(a) === "SELECT name FROM " || (await code(a)).trim() === "SELECT name FROM", JSON.stringify(await code(a)));
await clear(); await type("select 'from where ' as x "); ok("words inside quotes stay small", (await code(a)).trim() === "SELECT 'from where ' AS x", await code(a));
await clear(); await type("select count("); ok("a function gets capitals at its bracket", (await code(a)).startsWith("SELECT COUNT("), await code(a));
await clear(); await type("sel"); await a.waitForSelector(pop); await a.waitForTimeout(150); await a.screenshot({ path: SHOTS + "/editor-pop.png" }); await a.keyboard.press("Tab"); ok("Tab takes a suggestion", (await code(a)) === "SELECT", await code(a));
await clear(); await type("SELECT 1 from"); await a.waitForTimeout(250); await a.keyboard.press("Enter"); await a.keyboard.type("x"); ok("Enter still starts a new line", /^SELECT 1 FROM\n\s*x$/.test(await code(a)), JSON.stringify(await code(a)));
await a.keyboard.press("Escape"); ok("Escape closes only the suggestions", await a.locator(pop).count() === 0 && await a.locator(".cm-content").count() === 1);
await clear(); await write(a, "select kind, count(*) as n, 'x' as t, null as z from items where price > 10 and power < 90 group by kind order by n desc limit 3"); await a.waitForTimeout(800); await a.click("#run"); await a.waitForTimeout(900);
const t = await code(a), hues = await a.evaluate(() => new Set([...document.querySelectorAll(".cm-line span")].map(x => getComputedStyle(x).color)).size); console.log(t);
ok("Run query formats", t.split("\n").length > 4 && t.includes("COUNT(*) AS n") && t.includes("GROUP BY kind"), t); ok("words have different colours", hues >= 5, String(hues)); await a.screenshot({ path: SHOTS + "/editor-run.png" });
await a.click(".cm-content"); await a.keyboard.press("Control+z"); ok("undo brings the old text back", (await code(a)).startsWith("select kind"), await code(a));
ok("no page errors", !a.errs.length, a.errs.join()); await finish(b);

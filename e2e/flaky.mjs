/* A bad connection: a small proxy goes silent the way a dropped link does. Create room must still work, once. */
import net from "net"; import { launch, player, ok, finish } from "./lib.mjs";
const up = new URL(process.env.URL_ ?? "http://localhost:3100"); let dead = false; const live = new Set();
const proxy = net.createServer(c => { const u = net.connect(+up.port, up.hostname), s = { hung: dead }; live.add(s); c.on("data", d => s.hung || u.write(d)); u.on("data", d => s.hung || c.write(d)); for (const [x, y] of [[c, u], [u, c]]) { x.on("close", () => y.destroy()); x.on("error", () => {}); } }).listen(0);
await new Promise(r => proxy.on("listening", r)); const url = `http://localhost:${proxy.address().port}/`, cut = () => { dead = true; live.forEach(s => s.hung = true); };
const b = await launch(), a = await player(b, "Ann"); a.setDefaultTimeout(40000); await a.goto(url); await a.waitForSelector(".net", { state: "detached" }); await a.click("text=Start a battle"); await a.click("#next"); await a.click("#next");
cut(); await a.click("#next"); await a.waitForSelector("#next:disabled"); ok("shows that it is working on it", /Opening|Connecting/.test(await a.textContent("#next")));
await a.waitForTimeout(3000); ok("no room while the link is dead", !await a.isVisible(".code")); dead = false; const t = Date.now(); await a.waitForSelector(".code"); ok("room opens by itself when the link returns", true, ((Date.now() - t) / 1000).toFixed(1) + "s");
const code = await a.textContent(".code"); cut(); await a.waitForSelector(".lost"); ok("a dead link is noticed", true); dead = false; await a.waitForSelector(".lost", { state: "detached" }); ok("back in the same room", await a.textContent(".code") === code);
await a.click("#ready"); await a.waitForSelector(".cm-content"); ok("and it can start", true); const errs = a.errs.filter(e => !/establish a connection|interrupted/.test(e)); ok("no page errors", !errs.length, errs.join()); await finish(b); proxy.close();

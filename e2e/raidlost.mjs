/* Losing a raid. Needs a TEST_FAST server, where bosses attack every second or two. */
import { launch, player, ok, finish, host, SHOTS } from "./lib.mjs";
const b = await launch(), a = await player(b, "Ann"); await host(a, { mode: "raid", hero: "Thief" }); await a.click("#ready"); await a.waitForSelector(".cm-content");
await a.click("text=Logs"); await a.waitForSelector("text=You dodged the boss attack"); ok("timed attacks and dodges are logged", /The boss attacked you for 14/.test(await a.textContent(".logs"))); await a.screenshot({ path: SHOTS + "/logs-attack.png" });
await a.waitForSelector("text=The party has fallen", { timeout: 60000 }); ok("losing all HP ends the raid", true); await a.screenshot({ path: SHOTS + "/raid-lost.png" }); ok("no page errors", !a.errs.length, a.errs.join()); await finish(b);

"use client";
import { useEffect } from "react";
import { Provider } from "react-redux";
import { U, store, useApp, useGo } from "@/store";
import { connect } from "@/lib/socket";
import { setSound } from "@/lib/fx";
import { music, setMusic, soundOf, startMusic } from "@/lib/music";
import { bindNav } from "@/lib/nav";
import { Draft } from "./Cards";
import { Battle } from "./Battle";
import { Sprite } from "./Bits";
import { Lobby, Title } from "./Menus";
import { Practice } from "./Practice";
import { Setup } from "./Setup";
import { Story, StoryEnd } from "./Story";
import { Modals } from "./Modals";
import { EndlessResults, Results } from "./Results";
function Shell() {
  const go = useGo(), tale = useApp(s => s.game.match?.mode === "story"), lastFight = useApp(s => s.game.match?.story?.kind === "boss"), phase = useApp(s => s.game.match?.phase), endless = useApp(s => s.game.match?.mode === "endless"), { screen, toasts, sound, modal } = useApp(s => s.ui), online = useApp(s => s.game.online);
  useEffect(() => {
    connect(); const off = bindNav(), code = new URLSearchParams(location.search).get("room");
    if (code) { history.replaceState(null, "", location.pathname); let has = null; try { has = sessionStorage.getItem("seat"); } catch { /* private mode */ } if (!has) go(U.set({ code: code.slice(0, 4).toUpperCase(), screen: "setup", flow: "join", step: "name" })); }
    return off;
  }, [go]);
  useEffect(() => { setSound(sound); }, [sound]);
  const song = useApp(s => s.ui.music), boss = useApp(s => s.game.match?.mode === "story" ? s.game.tale?.boss.id : s.game.match?.raid.boss?.id), won = useApp(s => { const m = s.game.match; return !!m && (m.mode === "endless" ? !!m.raid.past?.length : m.mode === "story" ? m.raid.won : m.winner === m.seat); });
  const hurry = useApp(s => { const m = s.game.match; if (!m || m.phase !== "battle" || m.mode === "duel") return false; const me = m.players[m.seat]; return m.raid.bossHp > 0 && m.raid.bossHp < m.raid.bossMax * .3 || me.hp > 0 && me.hp < me.maxHp * .3; });
  const fight = phase === "battle" && (endless || tale && lastFight), tune = !phase ? (screen === "practice" ? "practice" : "title") : fight ? soundOf(boss ?? "") : phase === "battle" && !tale ? "duel" : phase === "rest" || phase === "draft" ? "rest" : phase === "done" ? (won ? "win" : "over") : "camp";
  useEffect(() => startMusic(), []);
  useEffect(() => { try { if (localStorage.getItem("music") === "off") go(U.set({ music: false })); } catch { /* private mode */ } }, [go]);
  useEffect(() => { setMusic(song); try { if (song) localStorage.removeItem("music"); else localStorage.setItem("music", "off"); } catch { /* private mode */ } }, [song]);
  useEffect(() => { music(tune, hurry); }, [tune, hurry]);
  return <><div className="app" inert={modal !== null}>{tale && (phase === "battle" && !lastFight || phase === "story") ? <Story /> : tale && phase === "done" ? <StoryEnd /> : phase === "draft" ? <Draft /> : phase === "battle" || phase === "rest" ? <Battle /> : phase === "done" ? (endless ? <EndlessResults /> : <Results />) : phase ? <Lobby /> : screen === "setup" ? <Setup /> : screen === "practice" ? <Practice /> : <Title />}</div>
    {phase && !online && <div className="lost" role="alert">Connection lost. Reconnecting</div>}
    <div className={"toasts" + (phase === "battle" || phase === "story" ? " slim" : "")} role="status">{(phase === "battle" || phase === "story" ? toasts.slice(-1) : toasts).map(t => <div key={t.id} className={"box toast " + t.tone}><Sprite id={t.art} /><div><b>{t.title}</b>{t.text && <><br />{t.text}</>}</div></div>)}</div><Modals /></>;
}
export default function Game() { return <Provider store={store}><Shell /><div id="fx" aria-hidden="true" /></Provider>; }

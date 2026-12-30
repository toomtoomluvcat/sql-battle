/** Original chiptunes, written for this game and played by the browser itself. There are no sound files.
 *  A tune has eight bars of eight steps. Notes are steps of its scale: 0 to 9, then a to e. "-" holds a note, "." is silence. */
import { audio } from "./fx";
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
type Tune = { bpm: number; root: number; scale: number[]; chords: string; lead: string; bass: string; arp: string; kick?: string; snare?: string; hat?: string; voice?: OscillatorType; arpVoice?: OscillatorType; loud?: number };
export const TUNES = {
  title: { bpm: 104, root: 60, scale: MAJOR, chords: "04530434", lead: "4-2-4-5- 6-5-4--- 5-4-2-0- 3-2-1--- 4-2-4-7- 8-7-6--- 5-4-3-5- 4-------", bass: "0..00.4.", arp: "0.2.4.2.", kick: "x...x...", snare: "..x...x.", hat: "x.x.x.x." },
  camp: { bpm: 84, root: 57, scale: DORIAN, chords: "03045340", lead: "0-2-4--- 5-4-3--- 2-4-2-0- 1------- 5-7-5-4- 3-5-3--- 4-3-2-1- 0-------", bass: "0---4---", arp: "0.2.4.7.", voice: "triangle", arpVoice: "triangle" },
  practice: { bpm: 72, root: 55, scale: MAJOR, chords: "05340530", lead: "4---2--- ........ 5---3--- 4------- 7---5--- ........ 3---1--- 0-------", bass: "0-------", arp: "0.4.2.4.", voice: "triangle", arpVoice: "sine", loud: .75 },
  duel: { bpm: 138, root: 57, scale: MINOR, chords: "05360544", lead: "7.7.6.4. 5-4-2-4- 5.5.4.2. 3---1--- 7.7.9.7. b-9-7-5- 6-4-6-8- 8-6-4---", bass: "0.00.0.4", arp: "02420242", kick: "x..x..x.", snare: "..x...x.", hat: "xxxxxxxx" },
  playful: { bpm: 132, root: 60, scale: MAJOR, chords: "04130450", lead: "0.2.4.2. 6.5.4... 1.3.5.3. 5.4.3... 4.4.7.4. 8.6.4... 7.5.3.5. 7...0...", bass: "0...4...", arp: "..2...4.", kick: "x...x...", snare: "...x...x", hat: "..x...x.", voice: "square" },
  grim: { bpm: 112, root: 50, scale: MINOR, chords: "00536544", lead: "0---4-3- 2---0--- 5---7-5- 3------- 6---8-6- 5---4--- 4-5-6-4- 4-------", bass: "0.0.0.0.", arp: "0..2..4.", kick: "x.x.x.x.", snare: "....x...", voice: "sawtooth", loud: .8 },
  eerie: { bpm: 92, root: 54, scale: PHRYGIAN, chords: "01010610", lead: "4------- 5---4--- ....7--- 8------- 4---3-1- 0------- 6---5-3- 1-------", bass: "0-----1-", arp: "0..4..7.", hat: "x.......", voice: "triangle", arpVoice: "square" },
  grand: { bpm: 120, root: 50, scale: HARMONIC, chords: "03405344", lead: "0-0-4--- 5-4-3--- 4-6-8--- 7------- 9-7-5-7- 5-3-5-7- 8-6-4-6- 8-------", bass: "0..00..0", arp: "02470247", kick: "x..x..x.", snare: "....x..x", hat: "x.x.x.x.", voice: "sawtooth", loud: .8 },
  wild: { bpm: 156, root: 52, scale: PHRYGIAN, chords: "00100654", lead: "0.0.1.0. 3.1.0... 1.1.3.5. 4.3.1... 7.7.8.7. 6.5.6... 5.4.5.7. 4.4.4...", bass: "00000000", arp: "0.4.0.7.", kick: "x.x.xx.x", snare: "..x...x.", hat: "xxxxxxxx", voice: "sawtooth", loud: .75 },
  rest: { bpm: 88, root: 60, scale: MAJOR, chords: "03040345", lead: "4-5-7--- 7-5-3--- 2-4-7--- 6------- 4-5-7--- 9-7-5--- 6-7-8--- 7-------", bass: "0---2---", arp: "0.2.4.2.", voice: "triangle", arpVoice: "triangle" },
  win: { bpm: 126, root: 60, scale: MAJOR, chords: "03450345", lead: "0.0.4-7- 7-5-7--- 8.8.6-8- 9------- 7.7.9-7- 5-7-9--- 8-6-8-b- 9-------", bass: "0.0.4.0.", arp: "02420242", kick: "x...x...", snare: "..x...x.", hat: "x.x.x.x." },
  over: { bpm: 72, root: 57, scale: MINOR, chords: "05340540", lead: "4---2-0- ........ 5---3-1- 0------- 4---2-0- ........ 3-2-1--- 0-------", bass: "0-------", arp: "0...4...", voice: "triangle", arpVoice: "triangle" },
} satisfies Record<string, Tune>;
export type TuneId = keyof typeof TUNES;
/** How each boss sounds. */
const SOUND: [TuneId, string][] = [["playful", "gloop honey rollo chompers prism moonwing jack snaggle"], ["grim", "oneye brassbull skullkeep greyfang warden mossback hungry"], ["eerie", "peeper lumi gritwing noggin dutch frostine masks hollow longworm"], ["grand", "maestro mantis idol mogul brine twins demonking"], ["wild", "grumble shard rosamaw weaver ember"]];
export const soundOf = (boss: string): TuneId => SOUND.find(([, l]) => l.split(" ").includes(boss))?.[0] ?? "grim";
const GO = ["pointerdown", "pointerup", "click", "keydown"]; // a touch only counts once the finger is up
const LEVEL = .045, AHEAD = .3;
let on = true, want: TuneId | "" = "", fast = false, now: { id: TuneId; out: GainNode; step: number; at: number } | null = null, hiss: AudioBuffer | undefined;
const num = (c: string) => parseInt(c, 15), hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
function note(a: AudioContext, out: AudioNode, type: OscillatorType, midi: number, t: number, d: number, v: number) {
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setValueAtTime(v * .8, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
}
function drum(a: AudioContext, out: AudioNode, kind: "kick" | "snare" | "hat", t: number) {
  const g = a.createGain(); g.connect(out);
  if (kind === "kick") { const o = a.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); g.gain.setValueAtTime(1.5, t); g.gain.linearRampToValueAtTime(0, t + .13); o.connect(g); o.start(t); o.stop(t + .14); return; }
  if (!hiss) { hiss = a.createBuffer(1, a.sampleRate * .2, a.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), d = kind === "snare" ? .11 : .03; s.buffer = hiss; f.type = "highpass"; f.frequency.value = kind === "snare" ? 1400 : 7000;
  g.gain.setValueAtTime(kind === "snare" ? .55 : .2, t); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f).connect(g); s.start(t); s.stop(t + d);
}
function play(a: AudioContext, p: NonNullable<typeof now>) {
  const s: Tune = TUNES[p.id], len = 30 / s.bpm / (fast ? 1.16 : 1), bars = s.lead.split(" "), bar = Math.floor(p.step / 8) % 8, i = p.step % 8, round = Math.floor(p.step / 64) % 3, t = p.at, chord = +s.chords[bar];
  const pitch = (d: number, oct = 0) => s.root + s.scale[d % 7] + 12 * (Math.floor(d / 7) + oct), held = (l: string, k: number) => { let n = 1; while (l[k + n] === "-") n++; return n; };
  const tune = bars.join(""), k = bar * 8 + i, c = tune[k];
  if (c !== "." && c !== "-" && round < 2) note(a, p.out, s.voice ?? "square", pitch(num(c), round), t, len * held(tune, k) * .94, s.voice === "triangle" ? 1.3 : .55); // the third round leaves the tune out, so it does not get tiring
  const b = s.bass[i]; if (b !== "." && b !== "-") note(a, p.out, "triangle", pitch(chord + num(b), -1), t, len * held(s.bass, i) * .92, 1.25);
  const r = s.arp[i]; if (r !== ".") note(a, p.out, s.arpVoice ?? "square", pitch(chord + num(r), 0), t, len * .8, round === 2 ? .34 : .2);
  (["kick", "snare", "hat"] as const).forEach(d => { if (s[d]?.[i] === "x") drum(a, p.out, d, t); });
  p.step++; p.at += len;
}
function tick() {
  const a = audio(); if (!a || a.state !== "running") return;
  const id = on && !document.hidden ? want : "";
  if (now && now.id !== id) { const g = now.out; g.gain.cancelScheduledValues(a.currentTime); g.gain.setValueAtTime(g.gain.value, a.currentTime); g.gain.linearRampToValueAtTime(0, a.currentTime + .35); setTimeout(() => g.disconnect(), 700); now = null; }
  if (!now && id) { const out = a.createGain(); out.gain.setValueAtTime(0, a.currentTime); out.gain.linearRampToValueAtTime(LEVEL * ((TUNES[id] as Tune).loud ?? 1), a.currentTime + .4); out.connect(a.destination); now = { id, out, step: 0, at: a.currentTime + .15 }; }
  if (now) { if (now.at < a.currentTime - .2) now.at = a.currentTime + .05; while (now.at < a.currentTime + AHEAD) play(a, now); }
}
/** Browsers only allow sound after a click or a key, so the first one starts the music. */
export function startMusic() {
  const wake = () => { const a = audio(); if (a && a.state !== "running") void a.resume(); };
  GO.forEach(k => addEventListener(k, wake)); const timer = setInterval(tick, 60);
  return () => { GO.forEach(k => removeEventListener(k, wake)); clearInterval(timer); };
}
export const setMusic = (v: boolean) => { on = v; };
/** Picks the tune. hurry plays it faster, for the end of a fight. */
export const music = (id: TuneId, hurry = false) => { want = id; fast = hurry; };

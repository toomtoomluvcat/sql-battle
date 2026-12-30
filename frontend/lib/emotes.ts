/** Pixel speech bubbles that pop up over a character's head. Each icon is 9 by 9. */
const COLOR: Record<string, string> = { k: "#3a2f4c", r: "#c2383f", p: "#e88a8a", g: "#5d8a3a", b: "#3f6fb0", l: "#9cc4ea", y: "#e0a02c", w: "#ffffff", s: "#8a8398" };
const ICONS: Record<string, string> = {
  alert: "...kkk... ...kkk... ...kkk... ...kkk... ....k.... ....k.... ......... ...kkk... ...kkk...",
  ask: "..kkkkk.. .kk...kk. .kk...kk. ......kk. ....kkk.. ....kk... ......... ....kk... ....kk...",
  heart: ".rr...rr. rrrr.rrrr rwrrrrrrr rrrrrrrrr .rrrrrrr. ..rrrrr.. ...rrr... ....r.... .........",
  dots: "......... ......... ......... ......... kk.kk.kk. kk.kk.kk. ......... ......... .........",
  sleep: "bbbb..... ..b...... .b....... bbbb..... .....bbbb .......b. ......b.. .....bbbb .........",
  anger: ".rr...rr. ..rr.rr.. rr.....rr .r.....r. ......... .r.....r. rr.....rr ..rr.rr.. .rr...rr.",
  smile: "......... ..k...k.. ..k...k.. ..k...k.. ......... .k.....k. .kk...kk. ..kkkkk.. .........",
  sad: "......... .kk...kk. ..k...k.. ..k...k.. ......... ..kkkkk.. .kk...kk. .k.....k. .........",
  laugh: ".k.....k. k.k...k.k ......... ......... kkkkkkkkk krrrrrrrk .krrprrk. ..kpppk.. ...kkk...",
  cool: "......... kkkkkkkkk kwkkkkwkk kkkk.kkkk .kk...kk. ......... .......k. ..kkkkk.. .........",
  check: "......... ........g .......gg ......gg. gg...gg.. .gg.gg... ..ggg.... ...g..... .........",
  tear: "....b.... ....b.... ...bbb... ...bbb... ..blbbb.. ..blbbb.. ..bllbb.. ...bbb... .........",
  sweat: "......b.. .b....b.. .b...bbb. bbb..blb. blb..bbb. bbb...... .....b... ....bbb.. ....bbb..",
  note: "...kkkkkk ...kkkkkk ...k....k ...k....k ...k....k .kkk..kkk kkkk.kkkk kkkk.kkkk .kk...kk.",
  skull: "..kkkkk.. .kwwwwwk. kwwwwwwwk kwrrwrrwk kwrrwrrwk kwwwkwwwk .kwwwwwk. .kwkwkwk. ..kkkkk..",
  star: "....y.... ....y.... ...yyy... yyyywyyyy .yywyyyy. ..yyyyy.. ..yyyyy.. .yyy.yyy. .yy...yy.",
  hush: "....k.... ....k.... .kk.k.kk. k...k...k ....k.... ....k.... ...kkk... ...k.k... ...kkk...",
  // The boss makes fun of you with these.
  tongue: "......... kkk...k.. ......k.. ......... k.......k .kkkkkkk. ...rrr... ...rpr... ....r....",
  roll: ".kkk.kkk. kwkwkwkwk kwwwkwwwk kwwwkwwwk .kkk.kkk. ......... ......... ..kkkkk.. .........",
  lol: "......... r..rrr.r. r..r.r.r. r..r.r.r. r..r.r.r. rr.rrr.rr ......... .k.k.k.k. k.k.k.k.k",
  clown: "rr.kkk.rr rrkwwwkrr rkwwwwwkr .kwkwkwk. .kwwrwwk. .kwrrrwk. .kwwrwwk. .kkrrrkk. ...kkk...",
  snail: "......k.k ..kkk.k.k .kyyyk.k. kykkyykgk kykyykkgk kyykkykgk .kyyykggk kkkkkgggk .kggggkk.",
  popcorn: ".y.yy.y.. ywyywywy. yyywyyyyy rwrwrwrwr rwrwrwrwr .rwrwrwr. .rwrwrwr. .rwrwrwr. ..rrrrr..",
  trash: "...kkk... kkkkkkkkk ......... .kkkkkkk. .ksksksk. .ksksksk. .ksksksk. .ksksksk. ..kkkkk..",
  thumb: "kkkkkkk.. kyyyyykk. kyyyyyykk kyyyyyyyk kkkyyykk. ..kyyk... ..kyyk... ..kyyk... ...kk....",
  bottle: "...kkk... ...kpk... ..kpppk.. .kkkkkkk. .klllllk. .kwwwwwk. .kwwkkwk. .kwwwwwk. .kkkkkkk.",
  meh: "......... ......... kkkk.kkkk .kk...kk. ......... ......... ..kkkkkk. ......... .........",
};
const FACES: [string, string][] = [["smile", "😀😄😁😊🙂😌🤗😋"], ["laugh", "😂😜🤪"], ["star", "🤩🤓"], ["note", "🥳"], ["heart", "😍🥰🥹"], ["anger", "😡😠🤬😤😒👿"], ["tear", "😢😭🥲"], ["sad", "😔😞🥺😟😣😩😥"], ["alert", "😱😳😮🤯"], ["sweat", "😨😰😬😖😧😅😵"], ["ask", "🤔🧐🤨"], ["cool", "😏😎"], ["skull", "😈"], ["hush", "🤫"], ["sleep", "🥱😴😑"], ["dots", "😶😐"]];
/** The icon for the emoji a line starts with in story.json. */
export const emoteOf = (emoji: string) => FACES.find(([, l]) => emoji && l.includes([...emoji][0]))?.[0] ?? "dots";
/** Draws a bubble whose point sits at x, y. grow runs from 0 to 1 while it pops up. */
export function drawEmote(R: (f: string, x: number, y: number, w: number, h: number) => void, icon: string, x: number, y: number, grow = 1) {
  const W = 17, H = Math.max(4, Math.round(15 * Math.min(1, grow))), l = Math.round(x) - 8, t = Math.round(y) - H - 5, ink = "#2f2740", paper = "#fbf3df", shade = "#d9cbb4";
  R(ink, l + 1, t, W - 2, H + 2); R(ink, l, t + 1, W, H); // outline with cut corners
  for (let i = 0; i < 4; i++) R(ink, l + 4 + i, t + H + 2 + i, W - 8 - i * 2, 1);
  R(paper, l + 1, t + 1, W - 2, H); R(shade, l + 1, t + H - 1, W - 2, 2); for (let i = 0; i < 3; i++) R(shade, l + 5 + i, t + H + 1 + i, W - 10 - i * 2, 1);
  if (grow >= 1) ICONS[icon]?.split(" ").forEach((r, j) => [...r].forEach((c, i) => { if (c !== ".") R(COLOR[c], l + 4 + i, t + 3 + j, 1, 1); }));
}

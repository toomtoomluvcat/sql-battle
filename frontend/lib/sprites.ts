/** Pixel art. Each row is the left half of the drawing and is mirrored to the right. */
export const PAL: Record<string, string> = { k: "#2a120c", b: "#ffeed9", p: "#f08a6c", r: "#a5182a", g: "#ffd166", w: "#ffffff", u: "#2c56c4", l: "#7fa2ff", s: "#1b3785", o: "#d97757", d: "#6d3a22", f: "#ffcf9e", m: "#b9b4c4", h: "#7a3f1d", y: "#f6c453", v: "#7fa63a", c: "#e58fb0" };
export const ART: Record<string, string[]> = {
  hero: ["........","...kkkkk","..khhhhh",".khhhhhh",".khhhhhh",".khhffff",".khfkfff","..kfkfff","..kfffff","...kkkkk","..kuuuug",".kfkuuuu",".kfkgggg","..kkuukk","...kuuk.","...kkkk."],
  warrior: ["......kr",".....krr","...kkkkr","..kmmmmm","..kmmmmm","..kmkkkk","..kmfkff","..kmfkff","...kffff","..krrkkk",".kmmmrrg",".kmkmrrr",".kfkmmmm","..kkmmkk","...kmmk.","...kkkk."],
  shieldbearer: ["........","...kkkkk","..kmmmmm",".kmmmmmm",".kmmmmmm",".kmkkkkk",".kmkgkkk",".kmmmmmk","..kmmmmk",".kkkkkkk",".kuuuuug",".kuuuugg",".kuuuuug","..kuuuug","...kuuuu","....kkkk"],
  bishop: [".......k","......kw",".....kww","....kwwg","...kwwgg","...kwwwg","..kggggg","..kfkfff","..kfkfff","..kffwww","...kwwww","..kwwwwg",".kwwwggg",".kfkwwwg","..kkwwww","...kkkkk"],
  princess: ["...k...k","...kg.kg","...kgggg","..kyyyyy",".kyyyyyy",".kyyffff",".kyfkfff",".kyfkfff",".kypffff",".kyykkkk",".kykcccc",".kykcccw","..kkcccc","..kccccc",".kcccccc",".kkkkkkk"],
  prince: ["...k...k","...kg.kg","...kgggg","..khhhhh","..khffff","..kfkfff","..kfkfff","..kfffff","...kkkkk","..kwwwwg",".krkwwwg",".kfkwwww","..kkgggg","..kkwwkk","...kwwk.","...kkkk."],
  thief: ["........","....kkkk","...kdddd","..kddddd",".kdddddd",".kddkkkk",".kdkgkkk",".kdkkkkk",".kddrrrr","..kkrrrr","..kddddd",".kfkddgg",".kkkdddd","...kddk.","...kkkk.","........"],
  goblin: ["........","....kkkk","...kvvvv","..kvvvvv","kkkvvvvv","kvvvkgvv",".kvvkkvv","..kvvvvv","..kvvwkk","...kvvvv","...kkkkk","..kddddd",".kvkdddg",".kkkdddd","...kvvk.","...kkkk."],
  merchant: ["........","....kkkk","...koooo","..kooooo","..kooogg",".kkkkkkk","..kfkfff","..kfkfff","..khhfff","..khhhkk","...khhhh","..kvvkhh",".kfkvvgg",".kkkvvvv","..kvvvvv","..kkkkkk"],
  wizard: [".......k","......ku",".....kuu","....kuug","...kuuuu",".kkkkkkk","..kfkfff","..kfkfff","..kwwfww","..kwwwww","..kuwwww",".kfkuwww",".kkkuuww","..kuuuuw",".kuuuuuu",".kkkkkkk"],
  bard: ["........","....kkkk","..kkrrrr",".krrrrrr",".kkkkkkk","..khffff","..kfkfff","..kfkfff","..kfffff","...kkkkk","..kvvvvy",".kfkvvyy",".kkkvvvv","..kkddkk","...kddk.","...kkkk."],
};
Object.assign(ART, {
  snaggle: ["...kk..k","..kbbk.k","...kbbkk","...kvvvv","..kvvvvv","kkkvvvvv","kvvvkrvv",".kvvkkvv","..kvvvvv","..kvwkwk","...kvvvv","..kkkkkk",".kppdddd",".kvkddbd",".kkkdddd","..kkkkkk"],
  mossback: ["....kkkk","..kkvvvv",".kvvvvvv",".kmmvvvv","kmmmkkvv","kmmmkgvv","kmmmmmmm","kmmmmmkk","kmmwkkkk","kkmmwmmm","kmkmmmmm","kmkmmmvv","kmkmmvvv","kkkmmmmm",".kmmmkkk",".kkkkk.."],
  hollow: ["..k..k.k","..kg.kgk","..kggggg","..kbbbbb",".kbbbbbb",".kbkkkbb",".kbkrkbb",".kbbbbbk","..kbbbbb","..kbkbkb","...kkkkk",".kuukbkb",".kukkbbb",".kbkkbkb",".kkukbbb","..kkkkkk"],
  ember: ["k.......","kk...k..","krk..kk.","krrk.kok","krrrkkrr","krrrkrrr","krrkrrrr","krkkrgkr","kk.krkkr","...krrrr","..krrrrr","..krrkrr","..krrrrk",".krrkggg",".krrkggg",".kkkkkkk"],
  mogul: ["...k..kk","..kgk.kg","..kggggg","..kkrggr","..kvvvvv","kkkvvvvv","kvvkkvvv",".kvvgkvv","..kvvvvv","..kwkwkk","...kvvvv","..krrrrb",".krrkggg",".kvkrrrr",".kkkrrrr","..kkkkkk"],
  grave: ["........","........","........","........","........","....kkkk","...kmmmm","..kmmmmm","..kmmmkk","..kmmmmk","..kmmmmk","..kmmmmm","..kmmmmm","..kmmmmm",".kkvkmmv",".kkkkkkk"],
});
export const ICON: Record<string, string[]> = {
  slime: ["....k","...kv","..kvv",".kvvv","kvvvv","kvkvv","kvvvv","kvvvv",".kkkk","....."],
  pickpocket: ["..kkk","...kd","..kkk",".kddd","kdddg","kddgg","kdddg","kdddd",".kkkk","....."],
  mirror: [".kkkk","kgggg","kglll","kglww","kglwl","kglll",".kggg","..kkk","...kg","...kk"],
  fog: [".....","...kk","..kww",".kwww","kwwww","kwmwm","kwwww",".kkkk","....."],
  topsy: ["..kkk",".krrr","krrkk","krk..","krk..","krrkk",".krrr","..kkk",".....","....."],
  ink: ["..k.k",".kkkk","kkkkk",".kkkk","kkwkk","kkkkk",".kkkk","k.kkk","..k.k","..k.."],
  frost: ["....u",".u..u","..u.u","...uu","uuuuu","...uu","..u.u",".u..u","....u","....."],
  shrink: ["...kk",".kkcc","kccww","kcccw","kwccc",".kkkk","..kff","..kff","...kk","....."],
  aegis: ["kkkkk","kuuug","kuuug","kuggg","kuuug","kuuug",".kuug","..kug","...kk","....."],
  blessing: ["...kk","...kg",".kkkg",".kggg",".kkkg","...kg","...kg","...kg","...kk","....."],
  cleanse: ["..kkk","...kw","...kw","..kww",".kwll","kllll","kllll","klllw",".kkkk","....."],
  oracle: ["..kkk",".kccc","kccww","kcwkk","kcwkk","kccww",".kccc","..kkk",".kggg",".kkkk"],
  courage: ["....k","...kw","...kw","...kw","...kw","...kw",".kkkk",".kggg","...kd","...kk"],
};
export type Ctx = CanvasRenderingContext2D;
export function draw(c: Ctx, art: string[], x: number, y: number, s: number, flash = false) {
  art.forEach((r, j) => [...r, ...[...r].reverse()].forEach((ch, i) => { if (ch !== ".") { c.fillStyle = flash ? "#fff" : PAL[ch]; c.fillRect(x + i * s, y + j * s, s, s); } }));
}
export const HEROES: [string, string][] = [["hero", "Hero"], ["warrior", "Warrior"], ["shieldbearer", "Shieldbearer"], ["bishop", "Bishop"], ["wizard", "Wizard"], ["thief", "Thief"], ["prince", "Prince"], ["princess", "Princess"], ["bard", "Bard"], ["goblin", "Goblin"], ["merchant", "Merchant"]];

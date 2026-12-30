/** Pixel art. A short row is the left half of the drawing and is mirrored to the right. A row of 16 is drawn as it is. */
export const PAL: Record<string, string> = { k: "#2a120c", b: "#ffeed9", p: "#f08a6c", r: "#a5182a", g: "#ffd166", w: "#ffffff", u: "#2c56c4", l: "#7fa2ff", s: "#1b3785", o: "#d97757", d: "#6d3a22", f: "#ffcf9e", m: "#b9b4c4", h: "#7a3f1d", y: "#f6c453", v: "#7fa63a", c: "#e58fb0", n: "#4a6b30", t: "#3fb0a0", x: "#7b4fa8", e: "#4a3568", a: "#46384a", i: "#e3e8f2", j: "#d9995f", q: "#8b73ad", z: "#ff9a3c", A: "#2f2c3d", B: "#8fb36b", C: "#93c4f0", D: "#5f97d8", E: "#ece5d6", F: "#c9bea8", H: "#c4973f", J: "#94692a", K: "#d3cec3", L: "#9c978d", M: "#bdb1dc", N: "#2f4fa8" };
export const ART: Record<string, string[]> = {
  hero: ["........","...kkkkk","..khhhhh",".khhhhhh",".khhhhhh",".khhffff",".khfkfff","..kfkfff","..kfffff","...kkkkk","..kuuuug",".kfkuuuu",".kfkgggg","..kkuukk","...kuuk.","...kkkk."],
  warrior: ["......kr",".....krr","...kkkkr","..kmmmmm","..kmmmmm","..kmkkkk","..kmfkff","..kmfkff","...kffff","..krrkkk",".kmmmrrg",".kmkmrrr",".kfkmmmm","..kkmmkk","...kmmk.","...kkkk."],
  warrior2: ["....kkkk", "..kkCCCC", ".kCCCCCC", ".kCDCCCC", ".kCCCfCC", ".kCffffC", ".kCfkfff", ".kCfkfff", "..kkffff", ".kEEEEmm", "kEEFNNNw", "kEFkNNff", "kEFkNggg", "kEFkNNkm", "kEFkwwkm", ".kkkkkkm"],
  shieldbearer: ["........","...kkkkk","..kmmmmm",".kmmmmmm",".kmmmmmm",".kmkkkkk",".kmkgkkk",".kmmmmmk","..kmmmmk",".kkkkkkk",".kuuuuug",".kuuuugg",".kuuuuug","..kuuuug","...kuuuu","....kkkk"],
  shieldbearer2: ["................", "k..........k....", "kKk......kKk....", "kKKkkkkkkKKk....", ".kkKKLLKKkk.....", "..kKKLLKKk....k.", "..kKKKKKKk...kLk", "..kfkLLkfk...kLk", ".kKHHHHHHKk..kAk", "kKKHJHHJHKKk.kAk", "krkHHJJHHkrkkfAk", "krkHJHHJHkrkkkAk", "krrkHJJHkrkkiLik", "krrkdHHdkrkiiLii", "krrkddddkrkkiLik", ".kkddkkddkk.kkk."],
  bishop: [".......k","......kw",".....kww","....kwwg","...kwwgg","...kwwwg","..kggggg","..kfkfff","..kfkfff","..kffwww","...kwwww","..kwwwwg",".kwwwggg",".kfkwwwg","..kkwwww","...kkkkk"],
  bishop2: ["....kkkk", "...kBBBB", "..kBBBBB", "..kBBfff", "..kBffff", "..kfgggf", "..kfgkgg", "..kfgggf", "...kffff", ".kkAgAgw", "kAAAAgww", "kAAAAAgw", "kAkAAAgA", "kfkAAAgA", ".kkAAAgA", "..kkkkkk"],
  princess: ["...k...k","...kg.kg","...kgggg","..kyyyyy",".kyyyyyy",".kyyffff",".kyfkfff",".kyfkfff",".kypffff",".kyykkkk",".kykcccc",".kykcccw","..kkcccc","..kccccc",".kcccccc",".kkkkkkk"],
  prince: ["...k...k","...kg.kg","...kgggg","..khhhhh","..khffff","..kfkfff","..kfkfff","..kfffff","...kkkkk","..kwwwwg",".krkwwwg",".kfkwwww","..kkgggg","..kkwwkk","...kwwk.","...kkkk."],
  thief: ["........","....kkkk","...kdddd","..kddddd",".kdddddd",".kddkkkk",".kdkgkkk",".kdkkkkk",".kddrrrr","..kkrrrr","..kddddd",".kfkddgg",".kkkdddd","...kddk.","...kkkk.","........"],
  goblin: ["........","....kkkk","...kvvvv","..kvvvvv","kkkvvvvv","kvvvkgvv",".kvvkkvv","..kvvvvv","..kvvwkk","...kvvvv","...kkkkk","..kddddd",".kvkdddg",".kkkdddd","...kvvk.","...kkkk."],
  merchant: ["........","....kkkk","...koooo","..kooooo","..kooogg",".kkkkkkk","..kfkfff","..kfkfff","..khhfff","..khhhkk","...khhhh","..kvvkhh",".kfkvvgg",".kkkvvvv","..kvvvvv","..kkkkkk"],
  wizard: [".......k","......ku",".....kuu","....kuug","...kuuuu",".kkkkkkk","..kfkfff","..kfkfff","..kwwfww","..kwwwww","..kuwwww",".kfkuwww",".kkkuuww","..kuuuuw",".kuuuuuu",".kkkkkkk"],
  wizard2: ["...kkkkkkk...kk.", "..kiiiiiiik.kggk", ".kiMiiiiiMikkgrg", ".kiiiiiiiiikkgrg", "kkifffffffikkkgk", "ffiftffftfiffkrk", ".kifffffffik.krk", ".kiikfffkiik.krk", "kMikggrggkiMkkrk", "kMkwwgwgwwkMkfrk", "kMkwwgkgwwkMkkrk", "kkgggkwkgggkkkrk", ".kkwwwwwwwkk.krk", ".kwwwwwwwwwk.krk", ".kgggggggggk.krk", "..kddkkkddk...k."],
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
/** The story cast, for the side view. Portraits live in portraits.ts. */
Object.assign(ART, {
  narrator: ["....kkkk", "...kdddd", "..kddddd", ".kdddddd", ".kddffff", ".kdfkfff", ".kdfkfff", ".kdiffii", ".kdiiiii", "..kkiiii", "..kdkiii", ".kdddkii", ".kfkdddk", ".kkkdddd", "..kddddd", "..kkkkkk"],
  vex: ["........", "....kkkk", "...kaaaa", "..kaaaaa", ".kaaaaaa", ".kayyyyy", ".kafkfff", ".kaaffff", ".kaarrrr", "..kkrrrr", "..kaaaaa", ".kfkaagg", ".kkkaaaa", "...kaak.", "...kkkk.", "........"],
  fighter: ["........", "...kkkkk", "..krrrrr", ".krrrrrr", ".kwwwwww", ".krjjjjj", "..kjkjjj", "..kjkjjj", "..kjjjjj", "..kkkkkk", ".kjjkddd", "kjjkdddd", "kjjkdggg", ".kkkdddd", "...kjjk.", "...kkkk."],
  cook: ["...kkkkk", "..kwwwww", "..kwwwww", "..kkwwww", "kkkvvvvv", "kvvvkgvv", ".kvvkkvv", "..kvvvvv", "..kvvwkk", "...kvvvv", "...kkkkk", "..kwwwww", ".kvkwwwk", ".kkkwwww", "...kvvk.", "...kkkk."],
  courtesan: ["....kkkk", "...kaaaa", "...kaaaa", "..kaaaaa", ".kraaaaa", ".kaaffff", ".kafkfff", ".kafkfff", ".kapffff", "..kakkkk", "..kxxxxx", ".kxxxxgx", ".kfkxxxx", "..kxxxxx", ".kxxxxxx", ".kkkkkkk"],
  king: ["..k..k.k", "..kgkgkg", "..kggggg", "..kiiiii", "..kiffff", "..kfkfff", "..kfkfff", "..kiffii", "..kiiiii", ".kwkiiii", ".kwwkiii", ".krrwkii", ".krrrwwi", ".krrrrgg", ".krrrrrr", ".kkkkkkk"],
  executioner: ["........", "....kkkk", "...kaaaa", "..kaaaaa", "..kaaaaa", "..kawkaa", "..kaaaaa", "..kkaaaa", "...kkkkk", ".kjjkaaa", "kjjjkaaa", "kjjkrrrr", "kjjkaaaa", ".kkkaaaa", "...kaak.", "...kkkk."],
  revolutionary: ["........", "...kkkkk", "..krrrrr", ".krrrrrr", ".kkkkkkk", ".kaajjjj", ".kajkjjj", ".kajkjjj", ".kajjjjj", "..kkrrrr", "..kdrrrr", ".kddddrr", ".kjkdddd", ".kkkdggg", "...kaak.", "...kkkk."],
  bandit: ["........", "....kkkk", "..kkrrrr", ".khrrrrr", ".khhhhhh", ".khjjjjj", "..kjkjjj", "..kjkjjj", "..khhjjj", "..kkhhhh", "..knnnnn", ".kjknnkk", ".kjkdddg", ".kkknnnn", "...kddk.", "...kkkk."],
  rebel: ["........", "...kkkkk", "..kyyyyy", ".kyyyyyy", ".kyyffff", ".kyfffff", "..kfkfff", "..kfkfff", "..kyffff", "..kkyyyy", "..kssssg", ".ksssssg", ".kfkssss", ".kfksggg", "..kksskk", "...kkkk."],
  orc: ["......ka", ".....kaa", "...kkkkk", "..knnnnn", "kkknnnnn", "knknkknn", ".kkngknn", "..knnnnn", "..kwnkkk", "..kwnnnn", ".kkkkkkk", "knnkhhhh", "knnkhhgg", "knnkdddd", ".kkkddkk", "..kkkkk."],
  dragon: ["....kk..", "....kgk.", "k...kgkk", "kk..kttt", "kzk.kttt", "kzzkwktt", "kzzkwktt", "kzkktttt", "kk.kttkt", "...ktttt", "..kttyyy", ".kttyyyy", ".kttyyyy", ".kkttyyy", "..kggkkk", "..kkkk.."],
  dragonking: ["k...kk.k", "kk..kgkg", "krk.kggk", "krrkkrrr", "krrkrrrr", "krrkgkrr", "krrkkkrr", "krkkrrrr", "kkk.krkr", "...krrrr", "..krrrrr", ".krrrzzz", ".krrzzzz", ".krrrzzz", ".kggkrrr", ".kkkkkkk"],
  demon: ["k.......", "kgk.....", "kgkkkkkk", ".kkrrrrr", "..krrrrr", "..krgkrr", "..krkkrr", "..krrrrr", "..kkwkkk", "...krrrr", ".kkkkkkk", "krrkwwwk", "krrkwwwk", "krrkaaaa", ".kkkaakk", "...kkkk."],
  demonking: ["kk.....k", "kak.k.kg", "kaakgkgg", ".kakgggg", "..kkaaaa", "..kaiiii", "..kairii", "..kaikii", "..kaiiii", ".kkakiii", "krrkkkkk", "kaarreee", ".kaaarre", ".kaaaaag", "kaaaaaaa", "kkkkkkkk"],
  kraken: ["....kkkk", "...kxxxx", "..kxxxxx", ".kxxxxxx", ".kxxxxxx", ".kxgggxx", ".kxgkgxx", ".kxgggxx", "..kxxxxx", ".kxxxxxx", "kxxkxxkx", "kxkkxxkx", "kxkkxkkx", "kkxkxxkx", ".kxxkxxk", "..kk.kk."],
  scholar: ["..k.....", "..kgkkkk", "..kkiiii", "..kiiiii", "..killll", "..klgggg", "..klgkgl", "..klgggl", "..klllll", "...kklll", "..kttttt", ".kaatttt", ".klkaaag", ".kkkaaaa", "..kaaaaa", "..kkkkkk"],
  trickster: ["kk......", "kgkkk...", ".kkcckkk", "..kcccxx", "..kccxxx", "..kkkkkk", "..kwwwww", "..kwkwww", "..kwkwww", "..krwwww", "...krrrr", "..kkcxcx", ".kwkcxcx", ".kkkxcxc", "...kcck.", "..kgkkk."],
  golemancer: ["...kkkkk", "..kooooo", ".kooookk", ".kogtggg", ".koooooo", ".kofffff", ".kofkfff", ".kofkfff", "..kfffff", "...kkkkk", "..kwdddd", ".kwwdddd", ".kfkdggd", ".kkkdddd", "...khhk.", "...kkkk."],
  golem: ["..kkkkkk", ".kmmmmmm", ".kmvvmmm", ".kmmmmmm", ".kmttkmm", ".kmmmmmm", ".kmmkkkk", "..kkkkkk", "kkkmmmmm", "kmmkmmmm", "kmmkmmkm", "kmmkmkmm", "kmmkmmmm", "kkkkmmmm", "..kmmkkk", "..kkkk.."],
  druid: ["...vk...", "..kvkkkk", "..khvhhh", ".khhhhhh", ".khhjjjj", ".khjkjjj", ".khjkjjj", ".khjjjjj", ".khhkkkk", ".khknnnn", ".khnvnnn", ".kjknnvn", ".kkknnnn", "..knnvnn", ".knnnnnn", ".kkkkkkk"],
  elf: ["........", "...kkkkk", "..kiiiii", ".kiiiiii", ".kiiffff", "kkifffff", "kfkfkfff", ".kkfkfff", ".kifffff", ".kiikkkk", ".kiknnnn", "..knnnng", ".kfknnnn", ".kfkgggg", "..kknnkk", "...kkkk."],
  darkelf: ["........", "...kkkkk", "..kiiiii", ".kiiiiii", ".kiiqqqq", "kkiqqqqq", "kqkqkqqq", ".kkqkqqq", ".kiqqqqq", ".kiikkkk", ".kikaaaa", "..kaaaag", ".kqkaaaa", ".kqkgggg", "..kkaakk", "...kkkk."],
  necromancer: ["........", "....kkkk", "..kkbbbb", "..kbbbbb", ".kabbbbb", ".kabkbbb", ".kabkbbb", ".kabbbbb", ".kaakkkk", "..kxxxxw", ".kxxxxxw", ".kbkxxxx", ".kkkxxxx", "..kxxxxx", ".kxxxxxx", ".kkkkkkk"],
  guardian: ["kh..k...", "khkkhk..", ".khhhkkk", "..khkvvv", "..kkvvnv", ".kvnvvvv", ".kvhhhhh", ".khgghhh", ".khhhhhh", ".kvhhhkk", "kvvvhhhh", "knvvvvnv", "khkvnvvv", "khkvvvvn", ".kkhhkhh", "..kkkkkk"],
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
export const wide = (r: string) => r.length > 8 ? r : r + [...r].reverse().join("");
export function draw(c: Ctx, art: string[], x: number, y: number, s: number, flash = false) {
  art.forEach((r, j) => [...wide(r)].forEach((ch, i) => { if (ch !== ".") { c.fillStyle = flash ? "#fff" : PAL[ch]; c.fillRect(x + i * s, y + j * s, s, s); } }));
}
/** A second look is saved as the character's id plus a 2, such as wizard2. */
export const baseOf = (id: string) => id.replace(/2$/, "");
export const hasSkin = (id: string) => !!ART[baseOf(id) + "2"];
/** The characters people can play. Everyone else is met in the story. */
export const HEROES: [string, string][] = [["warrior", "Warrior"], ["bishop", "Bishop"], ["shieldbearer", "Shieldbearer"], ["wizard", "Wizard"], ["thief", "Thief"]];

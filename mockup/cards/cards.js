/* The roguelike cards of endless mode: the table of the design page and its simulation. The game plays by backend/data/cards.json.
   e holds the numbers of one copy; more copies add up. Words in {} are taken from e, so the text can never disagree with the rules. A * after a number means magic makes it stronger. */
const RARITY = { common: { name: "Common", w: 60 }, rare: { name: "Rare", w: 28 }, epic: { name: "Epic", w: 10 }, legendary: { name: "Legendary", w: 2 } };
/** attack: damage of an easy clear in %. dodge: chance in %. luck: better cards. magic: strength of skills and of every number with a star, in %. */
const CLASSES = {
  warrior: { name: "Warrior", hp: 210, attack: 140, dodge: 3, luck: 5, magic: 70, skill: "Heavy Blade", text: "The strongest arm in the party. The 140 attack is the skill." },
  bishop: { name: "Bishop", hp: 180, attack: 100, dodge: 3, luck: 15, magic: 130, skill: "Healing Hymn", text: "Every clear heals the party for {heal} HP and raises one fallen ally.", e: { heal: 45 } },
  shieldbearer: { name: "Shieldbearer", hp: 270, attack: 90, dodge: 0, luck: 5, magic: 90, skill: "Shield Wall", text: "Every clear gives the party a {wall} HP shield.", e: { wall: 22 } },
  wizard: { name: "Wizard", hp: 200, attack: 115, dodge: 5, luck: 10, magic: 140, skill: "Frost Hex", text: "Every clear delays the boss's next attack. The delay shrinks as you go deeper.", e: { delay: 60 } },
  thief: { name: "Thief", hp: 190, attack: 100, dodge: 30, luck: 25, magic: 80, skill: "Quick Hands", text: "{twice}% of clears strike twice.", e: { twice: 25 } },
};
/** The most that stats can reach, whatever you collect. */
const CAP = { dodge: 60, shield: 90, delay: 75, twice: 75, crit: 60, luck: 100 };
const CARDS = [
  // Warrior
  { id: "giantoath", name: "Oath of the Giant's Blade", of: "warrior", r: "rare", max: 3, art: "greatsword", e: { attack: 15 }, text: "Your blade remembers a bigger hand. [+{attack}% attack]", kind: "Boosts Heavy Blade" },
  { id: "bloodmoon", name: "Bloodmoon Fury", of: "warrior", r: "epic", max: 2, art: "bloodmoon", e: { fury: 40 }, text: "While you are below half HP: [+{fury}% attack]", kind: "New skill" },
  { id: "cleaver", name: "Dragon Cleaver", of: "warrior", r: "legendary", max: 1, art: "cleaver", e: { carry: 100 }, text: "Damage left over when a boss falls [cuts into the next boss], up to {carry}", kind: "New skill" },
  // Bishop
  { id: "embers", name: "Hymn of Embers", of: "bishop", r: "rare", max: 3, art: "hymnal", e: { heal: 8 }, text: "Healing Hymn gives (+{heal}* HP) more", kind: "Boosts Healing Hymn" },
  { id: "bell", name: "Bell of Judgement", of: "bishop", r: "epic", max: 2, art: "bell", e: { bell: 60 }, text: "[{bell}%] of the HP you heal also [strikes the boss]", kind: "New skill" },
  { id: "seconddawn", name: "Saint's Second Dawn", of: "bishop", r: "legendary", max: 1, art: "dawn", e: { dawn: 50 }, text: "Allies you raise wake with (full HP). [Once per run] you rise by yourself with {dawn}% HP", kind: "Boosts Healing Hymn" },
  // Shieldbearer
  { id: "bulwark", name: "Bulwark of Dawn", of: "shieldbearer", r: "rare", max: 3, art: "bulwark", e: { wall: 7 }, text: "Shield Wall gives <+{wall}* shield> more", kind: "Boosts Shield Wall" },
  { id: "thornmail", name: "Vow of Thorns", of: "shieldbearer", r: "epic", max: 2, art: "thorns", e: { thorn: 22 }, text: "When the boss hits your shield, it takes [{thorn}* damage]", kind: "New skill" },
  { id: "aegis", name: "Aegis of the Old Keep", of: "shieldbearer", r: "legendary", max: 1, art: "keep", e: { aegis: 35 }, text: "The whole party enters every room with a <{aegis}* shield>", kind: "New skill" },
  // Wizard
  { id: "moonwell", name: "Moonwell Mending", of: "wizard", r: "rare", max: 2, art: "moonwell", e: { regen: 1 }, text: "Heal (+{regen}* HP) every 10 seconds of a fight", kind: "New skill" },
  { id: "hourglass", name: "Frostbound Hourglass", of: "wizard", r: "epic", max: 2, art: "frostglass", e: { delay: 15 }, text: "Frost Hex delays the boss [{delay}% longer], even in deep rooms", kind: "Boosts Frost Hex" },
  { id: "comet", name: "Call of the Twin Comet", of: "wizard", r: "legendary", max: 1, art: "comet", e: { comet: 90 }, text: "Every third clear a comet follows: [{comet}* damage]", kind: "New skill" },
  // Thief
  { id: "smoke", name: "Cloak of Smoke", of: "thief", r: "rare", max: 3, art: "smoke", e: { dodge: 5 }, text: "The blow lands where you just were. <+{dodge}% dodge>", kind: "Boosts dodge" },
  { id: "twin", name: "Shadow Twin", of: "thief", r: "epic", max: 2, art: "twin", e: { twin: 40, part: 40 }, text: "[{twin}% chance] that your shadow strikes too, for {part}% of your damage", kind: "New skill" },
  { id: "knuckles", name: "Hands of the Magpie King", of: "thief", r: "legendary", max: 1, art: "magpie", e: { twice: 20, luck: 15 }, text: "Quick Hands: [+{twice}% chance]. Also ~+{luck} luck~", kind: "Boosts Quick Hands" },
  // Everyone: common
  { id: "whetstone", name: "Whetstone of Dusk", r: "common", max: 5, art: "whetstone", e: { attack: 8 }, text: "[+{attack}% attack]" },
  { id: "tonic", name: "Heartroot Tonic", r: "common", max: 5, art: "tonic", e: { hp: 20 }, text: "(+{hp} max HP), and heal as much now" },
  { id: "feather", name: "Featherfoot Charm", r: "common", max: 4, art: "feather", e: { dodge: 4 }, text: "<+{dodge}% dodge>" },
  { id: "locket", name: "Four-Leaf Locket", r: "common", max: 4, art: "clover", e: { luck: 10 }, text: "~+{luck} luck~. Rare cards show up more often" },
  { id: "grimoire", name: "Apprentice's Grimoire", r: "common", max: 4, art: "grimoire", e: { magic: 12 }, not: "warrior", text: "~+{magic}% magic~. Your skills grow stronger" },
  { id: "bedroll", name: "Traveller's Bedroll", r: "common", max: 3, art: "bedroll", e: { rest: 8 }, text: "Resting between rooms heals (+{rest}% HP) more" },
  { id: "porridge", name: "Ironbelly Porridge", r: "common", max: 3, art: "porridge", e: { start: 10 }, text: "Enter every room with a <{start}* shield>" },
  { id: "candle", name: "Cartographer's Candle", r: "common", max: 1, art: "candle", e: { sight: 3 }, text: "See the next ~{sight} boss rooms~ and what their quests are about" },
  // Everyone: rare
  { id: "dice", name: "Dice of the Fae", r: "rare", max: 9, art: "dice", e: { redraw: 1 }, text: "Keep it, then ~draw three new cards~ once. It turns to dust after that", once: true },
  { id: "compass", name: "Crossroads Compass", r: "rare", max: 1, art: "compass", e: { choose: 2 }, text: "~Choose the next boss~ from {choose}. If two heroes hold one, fate picks who decides" },
  { id: "banner", name: "First Blood Banner", r: "rare", max: 2, art: "banner", e: { first: 40 }, text: "Your first clear in every room: [+{first} damage]" },
  { id: "sand", name: "Sands of the Slow King", r: "rare", max: 3, art: "sand", e: { slow: 6 }, text: "The boss attacks <{slow}% slower>" },
  { id: "moss", name: "Moonmoss Bandage", r: "rare", max: 3, art: "moss", e: { patch: 4 }, text: "Every clear heals you for (+{patch}* HP)" },
  { id: "sling", name: "Sling of the Small", r: "rare", max: 2, art: "sling", e: { small: 20 }, text: "[+{small}% damage] while the boss has more than half its HP" },
  { id: "knot", name: "Knot of Comrades", r: "rare", max: 2, art: "knot", e: { ally: 8 }, text: "[+{ally}% attack] for every ally who still stands", party: true },
  { id: "borrowed", name: "Borrowed Hour", r: "rare", max: 2, art: "hour", e: { late: 12 }, text: "The first attack of every boss comes <{late} seconds later>" },
  // Everyone: epic
  { id: "toast", name: "The Vampire's Toast", r: "epic", max: 2, art: "goblet", e: { drain: 6 }, text: "Drink (+{drain}% of your damage) back as HP" },
  { id: "gambler", name: "Crown of the Gambler", r: "epic", max: 3, art: "crown", e: { crit: 15 }, text: "[{crit}% chance] of a critical hit: [double damage]" },
  { id: "storm", name: "Storm in a Bottle", r: "epic", max: 2, art: "storm", e: { storm: 14 }, text: "Each time the boss attacks, lightning answers: [{storm}* damage]" },
  { id: "fan", name: "Fortune Teller's Fan", r: "epic", max: 1, art: "fan", e: { cards: 4 }, text: "Choose from ~{cards} cards~ instead of three" },
  { id: "pardon", name: "The Royal Pardon", r: "epic", max: 1, art: "pardon", e: { pardon: 1 }, text: "The boss's <first attack on you> in every room does nothing" },
  // Everyone: legendary
  { id: "phoenix", name: "Last Feather of the Phoenix", r: "legendary", max: 1, art: "phoenix", e: { phoenix: 50 }, text: "When you fall, rise again with ({phoenix}% HP). [Once per run], then it burns away", once: true },
  { id: "underking", name: "Crown of the Underking", r: "legendary", max: 1, art: "underking", e: { attack: 15, hp: 30, magic: 15, luck: 10 }, text: "[+{attack}% attack], (+{hp} max HP), ~+{magic}% magic~ and ~+{luck} luck~" },
  { id: "worldtree", name: "Seed of the Worldtree", r: "legendary", max: 1, art: "worldtree", e: { rest: 30 }, text: "Resting between rooms heals (+{rest}% HP) more" },
  { id: "pact", name: "Pact of the Black Moon", r: "legendary", max: 1, art: "pact", e: { attack: 70, cost: 20 }, text: "[+{attack}% attack], but you lose {cost}% of your max HP" },
  { id: "echo", name: "Echo of the First Word", r: "legendary", max: 1, art: "echo", e: { echo: 60 }, text: "Your first clear in every room strikes [once more], for {echo}% damage" },
];
/** Chance of each rarity, in %, for an amount of luck. */
function odds(luck) { const l = Math.min(CAP.luck, luck) / 100, w = [60, 28 * (1 + l), 10 * (1 + 2 * l), 2 * (1 + 3 * l)], s = w.reduce((a, b) => a + b); return Object.fromEntries(Object.keys(RARITY).map((k, i) => [k, w[i] / s * 100])); }
/** Cards on offer: a rarity by luck, then any card of it that this hero can still take. A class card is twice as likely as a general one. */
function draft(cls, have, luck, party, n = 3, rnd = Math.random) {
  const out = [], free = c => (!c.of || c.of === cls) && c.not !== cls && (!c.party || party) && (have[c.id] ?? 0) < c.max && !out.includes(c);
  while (out.length < n) {
    const o = odds(luck); let x = rnd() * 100, r = "common"; for (const k in o) { if (x < o[k]) { r = k; break; } x -= o[k]; }
    let pool = CARDS.filter(c => c.r === r && free(c)); if (!pool.length) pool = CARDS.filter(free); if (!pool.length) break; const bag = pool.flatMap(c => c.of ? [c, c] : [c]); out.push(bag[Math.floor(rnd() * bag.length)]);
  }
  return out;
}
if (typeof module !== "undefined") module.exports = { RARITY, CLASSES, CAP, CARDS, odds, draft };

// cards.js — the Cinderfall card pool, heroes and keyword glossary.
// Five suits, told apart by colour AND shape: Ember (flame), Tide (drop),
// Thorn (leaf), Gale (swirl), Stone (diamond). Every card is original.
export const SUITS = {
  ember: { name: "Ember", icon: "▲", color: "#ff7a3c", dark: "#5a2410" },
  tide:  { name: "Tide",  icon: "●", color: "#3ca9ff", dark: "#123a5a" },
  thorn: { name: "Thorn", icon: "◆", color: "#58d68a", dark: "#14532d" },
  gale:  { name: "Gale",  icon: "◎", color: "#c792ff", dark: "#3b1d5e" },
  stone: { name: "Stone", icon: "■", color: "#f2c14e", dark: "#5e4712" },
};
export const KEYWORDS = {
  guard: "Guard — enemies must attack this first",
  rush: "Rush — can attack the turn it is played",
  shield: "Shield — ignores the first damage it takes",
  drain: "Drain — damage it deals heals your hero",
  venom: "Venom — destroys any creature it damages",
};
// [name, suit, cost, atk, hp, keywords, text, art glyph]
const CREATURES = [
  ["Cinder Imp", "ember", 1, 2, 1, [], "", "♨"],
  ["Spark Hound", "ember", 2, 3, 2, ["rush"], "", "♞"],
  ["Ash Warden", "ember", 3, 2, 5, ["guard"], "", "♜"],
  ["Magma Brute", "ember", 5, 6, 5, [], "", "♟"],
  ["Phoenix Herald", "ember", 7, 6, 6, ["rush"], "Battlecry: deal 2 to the enemy hero.", "♛"],
  ["Tide Sprite", "tide", 1, 1, 2, ["shield"], "", "♧"],
  ["Reef Guardian", "tide", 2, 2, 3, ["guard"], "", "♜"],
  ["Mist Oracle", "tide", 3, 2, 3, [], "Battlecry: draw a card.", "♝"],
  ["Deep Leviathan", "tide", 8, 9, 8, ["guard"], "", "♚"],
  ["Thorn Pup", "thorn", 1, 1, 1, ["venom"], "", "♣"],
  ["Briar Stalker", "thorn", 3, 4, 2, ["rush"], "", "♞"],
  ["Elder Treant", "thorn", 6, 5, 8, ["guard", "drain"], "", "♜"],
  ["Gale Dancer", "gale", 2, 2, 2, ["rush", "shield"], "", "♧"],
  ["Storm Caller", "gale", 4, 4, 4, [], "Battlecry: deal 1 to all enemy creatures.", "♝"],
  ["Sky Roc", "gale", 6, 7, 5, ["rush"], "", "♛"],
  ["Pebble Golem", "stone", 2, 1, 4, ["guard"], "", "■"],
  ["Runestone Knight", "stone", 4, 3, 6, ["shield", "guard"], "", "♜"],
  ["Mountain King", "stone", 9, 10, 10, ["guard"], "", "♚"],
  ["Ember Witch", "ember", 4, 4, 3, ["drain"], "", "♝"],
  ["Frost Revenant", "tide", 5, 5, 5, ["shield"], "", "♞"],
];
// [name, suit, cost, effect, text, glyph]
const SPELLS = [
  ["Kindle Bolt", "ember", 2, "bolt", "Deal 3 damage to any target.", "⚡"],
  ["Cinder Rain", "ember", 4, "rain", "Deal 2 damage to all enemy creatures.", "☂"],
  ["Healing Tide", "tide", 3, "heal", "Restore 6 life to your hero.", "✚"],
  ["Tome of Tides", "tide", 3, "draw", "Draw 2 cards.", "☰"],
  ["Thorn Blessing", "thorn", 2, "buff", "Give a friendly creature +2/+2.", "✿"],
  ["Gale Step", "gale", 1, "haste", "Give a friendly creature Rush and +1 attack.", "➤"],
  ["Stone Skin", "stone", 2, "armor", "Give a friendly creature Shield and +0/+3.", "⬢"],
  ["Last Ember", "ember", 0, "surge", "Surge gift: give a friendly creature +2/+2.", "★"],
];
export const CARD_POOL = [
  ...CREATURES.map(([name, suit, cost, atk, hp, kw, text, glyph]) =>
    ({ name, suit, cost, atk, hp, kw, text, glyph, kind: "creature" })),
  ...SPELLS.map(([name, suit, cost, effect, text, glyph]) =>
    ({ name, suit, cost, effect, text, glyph, kind: "spell" })),
];
export const cardByName = (name) => CARD_POOL.find((c) => c.name === name);
// A 26-card deck: every creature once, the seven draftable spells once,
// minus Last Ember (surge only), plus second copies of the cheap plays.
export function buildDeckNames() {
  const names = CARD_POOL.filter((c) => c.name !== "Last Ember").map((c) => c.name);
  return [...names, "Cinder Imp", "Tide Sprite", "Spark Hound", "Kindle Bolt"];
}
export const HEROES = [
  { id: "pyra", name: "Pyra, Ember Queen", suit: "ember", glyph: "♛",
    power: "Ember Spark", powerCost: 2,
    powerText: "Deal 1 damage to any target." },
  { id: "neris", name: "Neris, Tide Sage", suit: "tide", glyph: "♝",
    power: "Tide Mend", powerCost: 2,
    powerText: "Restore 2 life. If already full, draw a card instead." },
  { id: "bram", name: "Bram, Thorn Warden", suit: "thorn", glyph: "♜",
    power: "Raise Briar", powerCost: 2,
    powerText: "Summon a 0/2 Briar with Guard." },
];
export const FOE = { id: "morvain", name: "Morvain, Ash Tyrant", suit: "gale",
  glyph: "♚", power: "Ash Hex", powerCost: 2,
  powerText: "Deal 1 damage to any target." };

// engine.js — Cinderfall duel rules: state, turns, combat, spells,
// hero powers, opening draft, mulligan and the comeback surge.
// Pure logic, no DOM: the same engine drives the UI and the AI.
import { CARD_POOL, cardByName, buildDeckNames, HEROES, FOE } from "./cards.js";

let uid = 1;
export function makeRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function newSide(hero, rng) {
  return {
    hero, life: 30, armor: 0, mana: 0, maxMana: 0, fatigue: 0,
    deck: shuffle(buildDeckNames().map(cardByName), rng),
    hand: [], board: [], powerUsed: false, surgeUsed: false,
    stats: { played: 0, damage: 0, kills: 0, spells: 0 },
  };
}
export function newGame({ heroId = "pyra", difficulty = "knight", seed = 1 } = {}) {
  const rng = makeRng(seed);
  const hero = HEROES.find((h) => h.id === heroId) || HEROES[0];
  const g = {
    rng, difficulty, turn: 0, phase: "draft", winner: null,
    you: newSide(hero, rng), foe: newSide(FOE, rng),
    log: [], draftOffer: [], mulliganUsed: false,
  };
  drawCards(g, g.you, 4); drawCards(g, g.foe, 5); // foe compensation: +1 card
  // Opening draft: pick 1 of 3 face-up cards into your starting hand.
  const offer = shuffle([...CARD_POOL.filter((c) => c.cost >= 2 && c.cost <= 5)], rng);
  g.draftOffer = offer.slice(0, 3);
  log(g, `Draft: choose 1 of 3 cards to open with. Morvain starts with an extra card.`);
  return g;
}
export const log = (g, msg) => { g.log.push(msg); if (g.log.length > 60) g.log.shift(); };

export function drawCards(g, side, n) {
  for (let i = 0; i < n; i++) {
    if (!side.deck.length) {
      side.fatigue += 1; hurtHero(g, side, side.fatigue);
      log(g, `${side.hero.name} is out of cards — fatigue ${side.fatigue}!`);
    } else if (side.hand.length < 10) side.hand.push(side.deck.pop());
  }
}
export function pickDraft(g, index) {
  if (g.phase !== "draft") return false;
  const card = g.draftOffer[index]; if (!card) return false;
  g.you.hand.push(card); g.draftOffer = []; g.phase = "mulligan";
  log(g, `You drafted ${card.name}. Mulligan: click cards costing 5+ to swap them, then begin.`);
  return true;
}
export function mulliganSwap(g, handIndex) {
  if (g.phase !== "mulligan" || g.mulliganUsed) return false;
  const card = g.you.hand[handIndex];
  if (!card || card.cost < 5) return false;
  g.you.hand.splice(handIndex, 1);
  g.you.deck.push(card); shuffle(g.you.deck, g.rng);
  drawCards(g, g.you, 1);
  log(g, `Mulligan: swapped ${card.name} for a fresh draw.`);
  return true;
}
export function beginDuel(g) {
  if (g.phase !== "mulligan") return false;
  g.mulliganUsed = true; g.phase = "play";
  startTurn(g, g.you, true);
  log(g, `The duel begins. ${g.you.hero.name} vs ${g.foe.hero.name} — first to fall loses.`);
  return true;
}
export function startTurn(g, side, first = false) {
  if (!first) g.turn += side === g.you ? 1 : 0;
  side.maxMana = Math.min(10, side.maxMana + 1);
  side.mana = side.maxMana; side.powerUsed = false;
  for (const c of side.board) c.ready = true;
  drawCards(g, side, 1);
  maybeSurge(g, side);
}
function maybeSurge(g, side) {
  if (!side.surgeUsed && side.life <= 12 && side.life > 0) {
    side.surgeUsed = true;
    side.hand.push(cardByName("Last Ember"));
    log(g, `★ SURGE! ${side.hero.name} at ${side.life} life gains Last Ember (0-cost +2/+2).`);
    g.surgeFlash = side === g.you ? "you" : "foe";
  }
}
export function hurtHero(g, side, dmg) {
  const blocked = Math.min(side.armor, dmg);
  side.armor -= blocked; side.life -= dmg - blocked;
  checkEnd(g);
}
export function hurtCreature(g, owner, creature, dmg, source = null) {
  if (dmg <= 0) return;
  if (creature.shieldUp) { creature.shieldUp = false; log(g, `${creature.name}'s Shield absorbs the hit.`); return; }
  creature.hp -= dmg;
  if (source?.kw?.includes("venom") && creature.hp > 0) creature.hp = 0;
  if (creature.hp <= 0) {
    owner.board = owner.board.filter((c) => c !== creature);
    log(g, `${creature.name} is destroyed.`);
  }
}
function checkEnd(g) {
  if (g.winner) return;
  if (g.foe.life <= 0 && g.you.life <= 0) g.winner = "draw";
  else if (g.foe.life <= 0) g.winner = "you";
  else if (g.you.life <= 0) g.winner = "foe";
  if (g.winner) g.phase = "over";
}
const foeOf = (g, side) => (side === g.you ? g.foe : g.you);

// Play a card from hand. target: {type:'hero'|'creature', side, creature}
export function playCard(g, side, handIndex, target = null) {
  const card = side.hand[handIndex];
  if (!card || card.cost > side.mana || g.winner) return false;
  const foe = foeOf(g, side);
  if (card.kind === "creature" && side.board.length >= 5) return false;
  if (needsTarget(card) && !validTarget(g, side, card, target)) return false;
  side.hand.splice(handIndex, 1); side.mana -= card.cost; side.stats.played += 1;
  if (card.kind === "creature") {
    const c = { ...card, uid: uid++, maxHp: card.hp, ready: card.kw.includes("rush"),
      shieldUp: card.kw.includes("shield"), justPlayed: true };
    side.board.push(c);
    log(g, `${side.hero.name} plays ${card.name} (${card.atk}/${card.hp}).`);
    if (card.name === "Mist Oracle") drawCards(g, side, 1);
    if (card.name === "Storm Caller") for (const e of [...foe.board]) hurtCreature(g, foe, e, 1, c);
    if (card.name === "Phoenix Herald") { hurtHero(g, foe, 2); side.stats.damage += 2; }
  } else {
    side.stats.spells += 1;
    log(g, `${side.hero.name} casts ${card.name}.`);
    castSpell(g, side, card, target);
  }
  maybeSurge(g, foe); checkEnd(g);
  return true;
}
export function needsTarget(card) {
  return card.kind === "spell" && ["bolt", "buff", "haste", "armor", "surge"].includes(card.effect);
}
export function validTarget(g, side, card, target) {
  if (!target) return false;
  const foe = foeOf(g, side);
  if (card.effect === "bolt") return target.type === "hero" || !!target.creature;
  if (["buff", "haste", "armor", "surge"].includes(card.effect))
    return target.type === "creature" && side.board.includes(target.creature);
  return true;
}
function castSpell(g, side, card, target) {
  const foe = foeOf(g, side);
  switch (card.effect) {
    case "bolt":
      if (target.type === "hero") { hurtHero(g, target.side, 3); if (target.side === foe) side.stats.damage += 3; }
      else hurtCreature(g, target.side, target.creature, 3);
      break;
    case "rain": for (const e of [...foe.board]) hurtCreature(g, foe, e, 2); break;
    case "heal": side.life = Math.min(30, side.life + 6); break;
    case "draw": drawCards(g, side, 2); break;
    case "buff": case "surge": target.creature.atk += 2; target.creature.hp += 2; target.creature.maxHp += 2; break;
    case "haste": target.creature.atk += 1; target.creature.ready = true;
      if (!target.creature.kw.includes("rush")) target.creature.kw = [...target.creature.kw, "rush"]; break;
    case "armor": target.creature.hp += 3; target.creature.maxHp += 3; target.creature.shieldUp = true; break;
  }
}
export function useHeroPower(g, side, target = null) {
  const hero = side.hero, foe = foeOf(g, side);
  if (side.powerUsed || side.mana < hero.powerCost || g.winner) return false;
  if ((hero.id === "pyra" || hero.id === "morvain") && !target) return false;
  if (hero.id === "bram" && side.board.length >= 5) return false;
  side.mana -= hero.powerCost; side.powerUsed = true;
  log(g, `${hero.name} uses ${hero.power}.`);
  if (hero.id === "pyra" || hero.id === "morvain") {
    if (target.type === "hero") { hurtHero(g, target.side, 1); if (target.side === foe) side.stats.damage += 1; }
    else hurtCreature(g, target.side, target.creature, 1);
  } else if (hero.id === "neris") {
    if (side.life >= 30) drawCards(g, side, 1); else side.life = Math.min(30, side.life + 2);
  } else if (hero.id === "bram") {
    side.board.push({ name: "Briar", suit: "thorn", cost: 0, atk: 0, hp: 2, maxHp: 2,
      kw: ["guard"], text: "", glyph: "♣", kind: "creature", uid: uid++,
      ready: false, shieldUp: false, justPlayed: true });
  }
  maybeSurge(g, foe); checkEnd(g);
  return true;
}
export function legalAttackTargets(g, side) {
  const foe = foeOf(g, side);
  const guards = foe.board.filter((c) => c.kw.includes("guard"));
  return guards.length ? guards.map((c) => ({ type: "creature", side: foe, creature: c }))
    : [...foe.board.map((c) => ({ type: "creature", side: foe, creature: c })),
       { type: "hero", side: foe }];
}
export function attack(g, side, attacker, target) {
  const foe = foeOf(g, side);
  if (!attacker.ready || attacker.atk <= 0 || g.winner) return false;
  if (!legalAttackTargets(g, side).some((t) => t.type === target.type && t.creature === target.creature)) return false;
  attacker.ready = false;
  if (target.type === "hero") {
    hurtHero(g, foe, attacker.atk); side.stats.damage += attacker.atk;
    if (attacker.kw.includes("drain")) side.life = Math.min(30, side.life + attacker.atk);
    log(g, `${attacker.name} hits ${foe.hero.name} for ${attacker.atk}. (${foe.life} life left)`);
  } else {
    const def = target.creature;
    log(g, `${attacker.name} attacks ${def.name}.`);
    hurtCreature(g, foe, def, attacker.atk, attacker);
    if (attacker.kw.includes("drain")) side.life = Math.min(30, side.life + attacker.atk);
    // The defender always strikes back, even if the blow destroys it.
    if (def.atk > 0) hurtCreature(g, side, attacker, def.atk, def);
    if (!foe.board.includes(def)) side.stats.kills += 1;
  }
  maybeSurge(g, foe); checkEnd(g);
  return true;
}
export function lethalHint(g) {
  const ready = g.you.board.filter((c) => c.ready).reduce((s, c) => s + c.atk, 0);
  const guards = g.foe.board.some((c) => c.kw.includes("guard"));
  return !guards && ready >= g.foe.life + g.foe.armor && g.foe.life > 0;
}
export { foeOf };

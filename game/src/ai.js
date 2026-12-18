// ai.js — Morvain's brain: readable, counterable choices.
// Squire makes mistakes, Knight trades well, Tyrant hunts lethal and
// holds removal for your biggest threat. Every AI move is logged.
import { playCard, attack, useHeroPower, legalAttackTargets, needsTarget, log } from "./engine.js";

const boardValue = (side) => side.board.reduce((s, c) => s + c.atk * 1.4 + c.hp + (c.kw.includes("guard") ? 1.5 : 0), 0);

function bestBoltTarget(g, side, foe) {
  const killable = foe.board.filter((c) => c.hp <= 3 && !c.shieldUp)
    .sort((a, b) => b.atk - a.atk)[0];
  if (killable && killable.atk >= 3) return { type: "creature", side: foe, creature: killable };
  if (foe.life <= 3) return { type: "hero", side: foe };
  return killable ? { type: "creature", side: foe, creature: killable }
    : { type: "hero", side: foe };
}
// One AI action per call so the UI can animate step by step.
// Returns a label for the move, or null when the AI is done.
export function aiStep(g) {
  const side = g.foe, foe = g.you, diff = g.difficulty;
  if (g.winner) return null;
  const sloppy = diff === "squire" && g.rng() < 0.35;
  // 1) Lethal check (Tyrant/Knight): send everything face if it kills.
  const readyAtk = side.board.filter((c) => c.ready).reduce((s, c) => s + c.atk, 0);
  const guardsUp = foe.board.some((c) => c.kw.includes("guard"));
  // 2) Play the most expensive affordable card (curve play), spells with sense.
  const playable = side.hand.map((c, i) => [c, i])
    .filter(([c]) => c.cost <= side.mana && (c.kind === "spell" || side.board.length < 5))
    .filter(([c]) => c.effect !== "heal" || side.life <= 22)
    .filter(([c]) => c.effect !== "rain" || foe.board.length >= 2)
    .filter(([c]) => !["buff", "haste", "armor", "surge"].includes(c.effect) || side.board.length)
    .sort((a, b) => b[0].cost - a[0].cost);
  if (playable.length && !(diff !== "squire" && readyAtk >= foe.life && !guardsUp)) {
    const [card, i] = sloppy ? playable[(g.rng() * playable.length) | 0] : playable[0];
    let target = null;
    if (needsTarget(card)) {
      target = card.effect === "bolt" ? bestBoltTarget(g, side, foe)
        : { type: "creature", side, creature: [...side.board].sort((a, b) => b.atk - a.atk)[0] };
    }
    if (playCard(g, side, i, target)) return `plays ${card.name}`;
  }
  // 3) Hero power: ping a 1-health threat, else face (never waste on shield).
  if (!side.powerUsed && side.mana >= 2) {
    const ping = foe.board.find((c) => c.hp === 1 && !c.shieldUp);
    const target = ping && diff !== "squire"
      ? { type: "creature", side: foe, creature: ping } : { type: "hero", side: foe };
    if (useHeroPower(g, side, target)) return "uses Ash Hex";
  }
  // 4) Attack: favourable trades first, guards when forced, else face.
  const attackers = side.board.filter((c) => c.ready && c.atk > 0);
  if (attackers.length) {
    const targets = legalAttackTargets(g, side);
    const lethal = !guardsUp && readyAtk >= foe.life + foe.armor;
    for (const atk of attackers) {
      if (lethal || sloppy) {
        const t = targets.find((x) => x.type === "hero") || targets[0];
        if (attack(g, side, atk, t)) return `${atk.name} attacks`;
      }
      const goodTrade = targets.find((t) => t.type === "creature"
        && t.creature.hp <= atk.atk && t.creature.atk < atk.hp && !t.creature.shieldUp);
      const guard = targets.find((t) => t.type === "creature" && t.creature.kw.includes("guard"));
      const face = targets.find((t) => t.type === "hero");
      const t = goodTrade || (face && boardValue(side) >= boardValue(foe) - 4 ? face : guard || face || targets[0]);
      if (t && attack(g, side, atk, t)) return `${atk.name} attacks`;
    }
  }
  return null;
}
export function aiTakeTurn(g) {
  let guard = 0;
  while (!g.winner && guard++ < 40 && aiStep(g)) { /* drain */ }
  log(g, "Morvain ends his turn.");
}

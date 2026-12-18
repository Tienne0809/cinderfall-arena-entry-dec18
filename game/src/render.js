// render.js — draws the arena: heroes, boards, hands, log and banners.
// Cards are big and legible: cost orb, suit shape+colour, attack/life.
import { SUITS, KEYWORDS } from "./cards.js";
import { lethalHint } from "./engine.js";

const $ = (id) => document.getElementById(id);
export function cardEl(card, opts = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement("div");
  el.className = "card" + (opts.cls ? " " + opts.cls : "");
  el.style.borderColor = suit.color;
  el.style.background = `linear-gradient(160deg, ${suit.dark}, #171233 78%)`;
  const kw = (card.kw || []).map((k) => k[0].toUpperCase() + k.slice(1)).join(" · ");
  const stats = card.kind === "creature"
    ? `<div class="stats"><span class="atk">⚔${card.atk}</span>` +
      `<span class="hp${card.hp < (card.maxHp ?? card.hp) ? " hurt" : ""}">♥${card.hp}</span></div>` : "";
  el.innerHTML =
    `<div class="cost">${card.cost}</div>` +
    `<div class="art" style="color:${suit.color}">${card.glyph}</div>` +
    `<div class="name">${card.name}</div>` +
    `<div class="suit" style="color:${suit.color}">${suit.icon} ${suit.name.toUpperCase()} ${card.kind === "spell" ? "SPELL" : ""}</div>` +
    (kw ? `<div class="kw">${kw}${card.shieldUp ? " 🛡" : ""}</div>` : "") +
    `<div class="text">${card.text || ""}</div>${stats}`;
  el.title = [card.name, ...(card.kw || []).map((k) => KEYWORDS[k]), card.text].filter(Boolean).join("\n");
  if (opts.onClick) el.addEventListener("click", (e) => { e.stopPropagation(); opts.onClick(el); });
  return el;
}
function heroRow(el, g, side, isYou, ui) {
  const suit = SUITS[side.hero.suit];
  const targetable = ui.targeting && ui.legalHero === side;
  el.innerHTML =
    `<div class="portrait${targetable ? " targetable" : ""}" data-hero="${isYou ? "you" : "foe"}"
       style="color:${suit.color}" title="${side.hero.power}: ${side.hero.powerText}">${side.hero.glyph}</div>
     <div><div class="heroName">${side.hero.name}${isYou ? " (you)" : ""}</div>
     <div class="deckInfo">${side.hero.power} (${side.hero.powerCost} mana) · deck ${side.deck.length} · hand ${side.hand.length}</div></div>
     <div class="spacer"></div>
     <div class="mana" title="Mana">${"◆".repeat(side.mana)}${"◇".repeat(Math.max(0, side.maxMana - side.mana))} ${side.mana}/${side.maxMana}</div>
     <div class="life${side.life <= 12 ? " low" : ""}">♥ ${side.life}${side.armor ? ` 🛡${side.armor}` : ""}</div>`;
  const p = el.querySelector(".portrait");
  if (targetable) p.addEventListener("click", () => ui.onHeroTarget(side));
}
export function render(g, ui) {
  // Foe hand: card backs with count, so both hands are visible on the table.
  const fh = $("foeHand"); fh.innerHTML = "";
  for (let i = 0; i < g.foe.hand.length; i++) {
    const b = document.createElement("div"); b.className = "cardBack"; b.textContent = "♚";
    fh.appendChild(b);
  }
  heroRow($("foeHero"), g, g.foe, false, ui);
  heroRow($("yourHero"), g, g.you, true, ui);
  const fb = $("foeBoard"); fb.innerHTML = "";
  for (const c of g.foe.board) {
    const t = ui.targeting && ui.legalCreatures.includes(c);
    fb.appendChild(cardEl(c, { cls: t ? "targetable" : "", onClick: t ? () => ui.onCreatureTarget(c) : null }));
  }
  const yb = $("yourBoard"); yb.innerHTML = "";
  for (const c of g.you.board) {
    const sel = ui.selectedAttacker === c;
    const t = ui.targeting && ui.legalCreatures.includes(c);
    yb.appendChild(cardEl(c, {
      cls: [c.ready && c.atk > 0 && ui.myTurn ? "ready" : "sleepy", sel ? "selected" : "", t ? "targetable" : ""].join(" "),
      onClick: () => (t ? ui.onCreatureTarget(c) : ui.onBoardClick(c)),
    }));
  }
  const hand = $("yourHand"); hand.innerHTML = "";
  g.you.hand.forEach((card, i) => {
    const playable = ui.myTurn && card.cost <= g.you.mana
      && (card.kind === "spell" || g.you.board.length < 5);
    hand.appendChild(cardEl(card, {
      cls: [playable ? "playable" : "unplayable", ui.selectedHand === i ? "selected" : ""].join(" "),
      onClick: () => ui.onHandClick(i),
    }));
  });
  $("log").innerHTML = g.log.slice(-30).map((m) => `<div>${m}</div>`).join("");
  $("log").scrollTop = $("log").scrollHeight;
  const power = $("powerBtn");
  power.textContent = `${g.you.hero.glyph} ${g.you.hero.power} (${g.you.hero.powerCost})`;
  power.disabled = !ui.myTurn || g.you.powerUsed || g.you.mana < g.you.hero.powerCost;
  power.title = g.you.hero.powerText;
  $("endBtn").disabled = !ui.myTurn;
  $("endBtn").classList.toggle("glow", ui.myTurn && lethalHint(g));
  $("banner").textContent = ui.banner;
  $("hint").textContent = ui.hint;
}
export function floater(text, color = "#ffd28a") {
  const el = document.createElement("div");
  el.className = "floater"; el.textContent = text; el.style.color = color;
  el.style.left = `${38 + Math.random() * 24}%`; el.style.top = "38%";
  document.body.appendChild(el); setTimeout(() => el.remove(), 1150);
}

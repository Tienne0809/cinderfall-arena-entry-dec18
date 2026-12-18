// main.js — wires the arena: title & hero pick, opening draft, mulligan,
// click/keyboard play, animated Morvain turns, end screens, screenshot staging.
import { HEROES, CARD_POOL, KEYWORDS } from "./cards.js";
import { newGame, pickDraft, mulliganSwap, beginDuel, playCard, attack,
  useHeroPower, startTurn, needsTarget, legalAttackTargets, lethalHint, log } from "./engine.js";
import { aiStep } from "./ai.js";
import { render, cardEl, floater } from "./render.js";
import { sfx, setMuted } from "./audio.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let heroId = "pyra", difficulty = "knight", muted = false;
let g = newGame({ heroId, difficulty, seed: Number(params.get("seed") || (Date.now() % 100000)) });
const ui = { myTurn: false, banner: "Welcome to the Arena", hint: "", targeting: null,
  legalCreatures: [], legalHero: null, selectedHand: -1, selectedAttacker: null,
  onHandClick, onBoardClick, onCreatureTarget, onHeroTarget };
const draw = () => render(g, ui);
function clearTargeting() {
  ui.targeting = null; ui.legalCreatures = []; ui.legalHero = null;
  ui.selectedHand = -1; ui.selectedAttacker = null;
}
function setBanner(b, h = "") { ui.banner = b; ui.hint = h; }

// ---------- title / draft / mulligan ----------
function showTitle() {
  $("endOverlay").classList.remove("show");
  $("titleOverlay").classList.add("show");
  $("draftZone").innerHTML = ""; $("startBtn").style.display = "";
  const picks = $("heroPicks"); picks.innerHTML = "";
  for (const h of HEROES) {
    const d = document.createElement("div");
    d.className = "heroPick" + (h.id === heroId ? " sel" : "");
    d.innerHTML = `<div class="glyph">${h.glyph}</div><b>${h.name}</b>
      <p><b>${h.power}</b> (${h.powerCost} mana)<br>${h.powerText}</p>`;
    d.addEventListener("click", () => { heroId = h.id; sfx.draw(); showTitle(); });
    picks.appendChild(d);
  }
}
$("diffRow").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-diff]"); if (!b) return;
  difficulty = b.dataset.diff;
  for (const x of $("diffRow").querySelectorAll("button")) x.classList.toggle("sel", x === b);
  sfx.draw();
});
$("startBtn").addEventListener("click", () => {
  g = newGame({ heroId, difficulty, seed: (Date.now() % 100000) + 7 });
  clearTargeting(); ui.myTurn = false;
  $("startBtn").style.display = "none";
  const zone = $("draftZone");
  zone.innerHTML = `<p class="sub"><b>Opening draft:</b> pick 1 of 3 cards for your starting hand.
    Morvain already holds an extra card — draft well.</p>`;
  const row = document.createElement("div"); row.className = "pickRow draftPick";
  g.draftOffer.forEach((card, i) => row.appendChild(cardEl(card, { onClick: () => {
    pickDraft(g, i); sfx.play(); floater(`Drafted ${card.name}!`);
    $("titleOverlay").classList.remove("show"); showMulligan();
  } })));
  zone.appendChild(row); draw();
});
function showMulligan() {
  ui.myTurn = false;
  setBanner("Mulligan — swap one expensive card (5+ mana), or begin.",
    "Click a 5+ cost card in your hand to swap it, then press Begin duel.");
  $("endBtn").textContent = "Begin duel ⚔"; $("endBtn").disabled = false;
  draw();
}
function startPlay() {
  beginDuel(g); ui.myTurn = true;
  $("endBtn").textContent = "End turn ➤";
  setBanner(`Your turn — ${g.you.mana} mana. Play cards, attack, use your hero power.`,
    "Glowing creatures can attack. Guard must be attacked first.");
  sfx.draw(); draw();
}

// ---------- player actions ----------
function onHandClick(i) {
  if (g.phase === "mulligan") {
    if (mulliganSwap(g, i)) { sfx.draw(); setBanner("Swapped! Press Begin duel when ready."); }
    else sfx.error();
    draw(); return;
  }
  if (!ui.myTurn || g.winner) return;
  const card = g.you.hand[i];
  if (!card || card.cost > g.you.mana) { sfx.error(); return; }
  if (card.kind === "creature" && g.you.board.length >= 5) {
    setBanner("Your board is full (5 creatures)."); sfx.error(); draw(); return;
  }
  if (needsTarget(card)) {
    clearTargeting(); ui.selectedHand = i; ui.targeting = { kind: "card", index: i };
    if (card.effect === "bolt") {
      ui.legalCreatures = [...g.foe.board, ...g.you.board]; ui.legalHero = g.foe;
      setBanner(`${card.name}: choose any target.`, "Click a creature or Morvain's portrait. Esc cancels.");
    } else {
      ui.legalCreatures = [...g.you.board];
      if (!ui.legalCreatures.length) { setBanner("No friendly creature to target."); clearTargeting(); draw(); return; }
      setBanner(`${card.name}: choose a friendly creature.`);
    }
    draw(); return;
  }
  if (playCard(g, g.you, i)) { sfx[card.kind === "spell" ? "spell" : "play"](); afterPlayerAction(); }
}
function onBoardClick(c) {
  if (!ui.myTurn || g.winner) return;
  if (!c.ready || c.atk <= 0) { setBanner(`${c.name} cannot attack yet (summoning sickness).`); draw(); return; }
  clearTargeting(); ui.selectedAttacker = c; ui.targeting = { kind: "attack", attacker: c };
  const targets = legalAttackTargets(g, g.you);
  ui.legalCreatures = targets.filter((t) => t.creature).map((t) => t.creature);
  ui.legalHero = targets.some((t) => t.type === "hero") ? g.foe : null;
  setBanner(`${c.name} attacks — choose a target.`,
    ui.legalHero ? "Or click Morvain's portrait to go face." : "Guard blocks the way: you must attack it first.");
  draw();
}
function onCreatureTarget(c) {
  const side = g.foe.board.includes(c) ? g.foe : g.you;
  resolveTarget({ type: "creature", side, creature: c });
}
function onHeroTarget(side) { resolveTarget({ type: "hero", side }); }
function resolveTarget(target) {
  const t = ui.targeting; if (!t) return;
  let ok = false;
  if (t.kind === "card") { ok = playCard(g, g.you, t.index, target); if (ok) sfx.spell(); }
  else if (t.kind === "attack") { ok = attack(g, g.you, t.attacker, target); if (ok) { sfx.attack(); floater("⚔ hit!", "#ff9d9d"); } }
  else if (t.kind === "power") { ok = useHeroPower(g, g.you, target); if (ok) sfx.power(); }
  clearTargeting();
  if (ok) afterPlayerAction(); else { sfx.error(); draw(); }
}
$("powerBtn").addEventListener("click", () => {
  if (!ui.myTurn || g.winner) return;
  if (g.you.hero.id === "pyra") {
    clearTargeting(); ui.targeting = { kind: "power" };
    ui.legalCreatures = [...g.foe.board, ...g.you.board]; ui.legalHero = g.foe;
    setBanner("Ember Spark: deal 1 damage — choose a target.");
    draw(); return;
  }
  if (useHeroPower(g, g.you)) { sfx.power(); afterPlayerAction(); }
  else sfx.error();
});
function afterPlayerAction() {
  if (g.surgeFlash) { floater("★ LAST EMBER SURGE ★"); sfx.surge(); g.surgeFlash = null; }
  if (g.winner) return showEnd();
  setBanner(lethalHint(g) ? "⚔ LETHAL on board — send your creatures face!" : "Your turn.",
    "Play more cards, attack, or end your turn (Space).");
  draw();
}
$("endBtn").addEventListener("click", () => {
  if (g.phase === "mulligan") return startPlay();
  if (!ui.myTurn || g.winner) return;
  clearTargeting(); ui.myTurn = false;
  setBanner("Morvain's turn…", "Watch his trades — counter them next turn.");
  draw();
  setTimeout(() => {
    startTurn(g, g.foe); draw();
    const step = () => {
      if (g.winner) return showEnd();
      const moved = aiStep(g);
      if (g.surgeFlash) { floater("★ Morvain surges! ★", "#ff9d9d"); sfx.surge(); g.surgeFlash = null; }
      draw();
      if (moved) { sfx.play(); setTimeout(step, 620); }
      else {
        log(g, "Morvain ends his turn.");
        startTurn(g, g.you); ui.myTurn = true; sfx.draw();
        setBanner(`Your turn — ${g.you.mana} mana, ${g.you.life} life vs Morvain's ${g.foe.life}.`,
          lethalHint(g) ? "⚔ LETHAL on board!" : "Glowing cards and creatures are ready.");
        draw();
      }
    };
    setTimeout(step, 500);
  }, 350);
});
function showEnd() {
  ui.myTurn = false; draw();
  const won = g.winner === "you", drawGame = g.winner === "draw";
  $("endTitle").textContent = won ? "🏆 VICTORY!" : drawGame ? "🤝 DRAW" : "💀 DEFEAT";
  $("endSub").textContent = won
    ? `${g.you.hero.name} shatters the Ash Tyrant. The Arena roars your name!`
    : drawGame ? "Both heroes fall together. The Arena holds its breath…"
    : `Morvain's ash covers the Arena. Draft sharper, trade smarter, surge back.`;
  const s = g.you.stats;
  $("endStats").innerHTML =
    `<div><b>${g.turn + 1}</b>turns</div><div><b>${s.damage}</b>damage dealt</div>
     <div><b>${s.played}</b>cards played</div><div><b>${s.kills}</b>creatures slain</div>`;
  $("endOverlay").classList.add("show");
  sfx[won ? "win" : "lose"]();
}
$("rematchBtn").addEventListener("click", () => { $("endOverlay").classList.remove("show"); $("startBtn").click(); });
$("titleBtn").addEventListener("click", showTitle);
$("newBtn").addEventListener("click", showTitle);
$("soundBtn").addEventListener("click", (e) => {
  muted = !muted; setMuted(muted); e.target.textContent = muted ? "🔇 Muted" : "🔊 Sound";
});
$("codexBtn").addEventListener("click", () => {
  $("codexBody").innerHTML =
    Object.entries(KEYWORDS).map(([k, v]) => `<b>${k}</b> — ${v}<br>`).join("") +
    `<br><b>Opening draft:</b> pick 1 of 3 cards before turn 1.<br>` +
    `<b>Mulligan:</b> swap one 5+ cost card for a fresh draw.<br>` +
    `<b>Last Ember surge:</b> at 12 life or less, gain a free 0-cost +2/+2, once per game.<br>` +
    `<b>Hero power:</b> 2 mana, once per turn — never waste a turn.<br>` +
    `<b>Fatigue:</b> an empty deck burns you for growing damage.<br><br>` +
    `<b>The pool (${CARD_POOL.length} cards):</b> ` +
    CARD_POOL.map((c) => `${c.name} (${c.cost})`).join(" · ");
  $("codexOverlay").classList.add("show");
});
$("codexClose").addEventListener("click", () => $("codexOverlay").classList.remove("show"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { clearTargeting(); draw(); }
  else if (e.key === " " && ui.myTurn) { e.preventDefault(); $("endBtn").click(); }
  else if ((e.key === "p" || e.key === "P") && ui.myTurn) $("powerBtn").click();
  else if (/^[1-9]$/.test(e.key) && ui.myTurn) onHandClick(Number(e.key) - 1);
});

// ---------- screenshot staging: real engine states, fixed seed ----------
function stageShot(kind) {
  g = newGame({ heroId: "pyra", difficulty: "knight", seed: 20261218 });
  pickDraft(g, 0); beginDuel(g); ui.myTurn = true;
  // Build a rich mid-duel table through the real rules.
  const give = (side, names) => { side.hand = names.map((n) => CARD_POOL.find((c) => c.name === n)); };
  g.you.maxMana = g.you.mana = 6; g.foe.maxMana = g.foe.mana = 6; g.turn = 5;
  give(g.you, ["Spark Hound", "Kindle Bolt", "Runestone Knight", "Thorn Blessing"]);
  give(g.foe, ["Cinder Imp", "Mist Oracle", "Cinder Rain"]);
  const put = (side, name, ready = true) => {
    const card = CARD_POOL.find((c) => c.name === name);
    side.board.push({ ...card, uid: 900 + side.board.length + (side === g.foe ? 50 : 0),
      maxHp: card.hp, ready, shieldUp: card.kw.includes("shield"), justPlayed: false });
  };
  put(g.you, "Ash Warden"); put(g.you, "Gale Dancer"); put(g.you, "Ember Witch");
  put(g.foe, "Reef Guardian"); put(g.foe, "Briar Stalker"); put(g.foe, "Storm Caller");
  g.you.life = 19; g.foe.life = 14;
  log(g, "★ SURGE! Pyra at 12 life gains Last Ember (0-cost +2/+2).");
  log(g, "Ember Witch drains Morvain — Pyra heals back to 19.");
  setBanner("Your turn — 6 mana. Lethal is close: trade smart or go face!",
    "Hero power ready (P) · Guard blocks face attacks · Space ends turn");
  if (kind === "win") { g.foe.life = 0; g.winner = "you"; g.phase = "over"; g.turn = 8;
    g.you.stats = { played: 14, damage: 31, kills: 6, spells: 4 }; draw(); showEnd(); return; }
  if (kind === "lose") { g.you.life = 0; g.winner = "foe"; g.phase = "over"; g.turn = 9;
    g.you.stats = { played: 12, damage: 22, kills: 4, spells: 3 }; draw(); showEnd(); return; }
  draw();
}
const shot = params.get("shot");
if (shot === "title") { draw(); showTitle(); }
else if (shot) stageShot(shot);
else { draw(); showTitle(); }

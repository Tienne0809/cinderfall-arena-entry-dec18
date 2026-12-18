# Cinderfall Arena — a card battler duel

![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/Tienne0809/cinderfall-arena-entry-dec18/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/Tienne0809/cinderfall-arena-entry-dec18/reward.svg)

Built for the [make.fun best card game bounty](https://make.fun/bounties/best-card-game-20261218-0000).

Draft your opening card, pick one of three heroes with a once-per-turn hero
power, mulligan an expensive opener, and duel Morvain, the Ash Tyrant, across
five suits — Ember, Tide, Thorn, Gale and Stone — told apart by colour and
shape. Guard, Rush, Shield, Drain and Venom creatures, eight spells, a
Last Ember comeback surge at 12 life, fatigue, three AI difficulties, a duel
log, procedural sound, full keyboard play, and victory/defeat stat screens.

## Play

Open `game/index.html` in a desktop browser (no network, no build step), or:

```sh
node serve.ts   # http://localhost:8080
```

Click a glowing card to play it; click a ready creature, then a target, to
attack. Keys: `1`–`9` play a card, `P` hero power, `Space` end turn,
`Esc` cancel.

## Source layout

- `game/src/cards.js` — card pool, heroes, keyword glossary
- `game/src/engine.js` — duel rules: draft, mulligan, combat, surge
- `game/src/ai.js` — Morvain's readable, counterable brain
- `game/src/render.js` — arena, boards, hands, log
- `game/src/audio.js` — procedural WebAudio effects
- `game/src/main.js` — title, draft flow, input, end screens
- `main.ts` — hands the game in and writes the dossier

MIT licensed. All names, art glyphs and sounds are original.

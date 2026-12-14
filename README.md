# Banner of Ashes — Turn-Based Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Opkyl/tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Opkyl/tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Five heroes, one bridge, and raiders burning the far bank. **Banner of Ashes** is a
complete turn-based tactics game in plain static files: command a knight, archer, ember
mage, cleric and lancer across two hand-built battlefields — the river crossing at the
Ashen Ford, then the walled Gate of Cinders — against brigands, cutthroats, a hexer, a
brute and Varg the Ash Captain.

## How to play

- Click a hero: **blue tiles** are the move, **red tiles** the reach of their weapon
  after moving. Hover a foe to see the **damage forecast** — damage, hit chance, crit,
  counterattack, and exactly which terrain or flank is bending the numbers — then click
  to move into range and strike, or move first and pick from the action menu
  (Attack / Ability / Mend / Wait / Back).
- Every hero acts once per turn, then the enemy phase plays out unit by unit. The
  turn-order strip, phase banner and combat log always say whose move it is and why a
  blow missed.
- **Terrain matters:** forest gives +2 DEF and 18% cover but costs 2 movement; hills
  give +12% aim and +1 range to bows and magic; the banner fort heals; rivers and walls
  block. **Flanking** (an ally beside the foe) adds +2 damage and +12% hit. Archers
  cannot shoot point-blank; defenders counterattack when you end in their range.
- Each class has a cooldown ability: knight's **Bulwark**, archer's **Volley**, mage's
  area **Ember Blast**, cleric's **Radiance** group heal, lancer's **Piercing Charge**.
  The enemy has its own tricks — cleaves, slams, blasts and the captain's war cry.
- Win Chapter I by routing all 7 raiders; in Chapter II rout the garrison **or** seize
  the banner fort and hold it through an enemy phase. Battles end with a score and a
  letter rank (S/A/B/C). Lose all five heroes and the Banner falls.
- Keys: arrows/WASD move the cursor, Enter confirms, Tab cycles ready heroes, E ends
  the turn, Esc cancels, 1–5 pick menu actions, M mutes. Touch taps work too.
- `?seed=N` fixes every combat roll; `?shot=cover|enemy|title|victory` stages the
  screenshot scenes. Sound is synthesized WebAudio — no audio files, no network.

## Layout

- `game/` — the static game (open `game/index.html` via any static server, or
  `node serve.ts`). Source is split into one-job ES modules under `game/src/`:
  `config.js` (terrain and class rulebook), `maps.js` (ASCII battlefields),
  `board.js` (movement/range maths), `combat.js` (forecasts, resolution, abilities),
  `state.js` (turn flow, win/lose, scoring), `enemy-ai.js` (the opposing commander),
  `controller.js` (selection, menus, animated phases), `render.js` + `sprites.js` +
  `hud.js` (battlefield, soldiers, command panel), `fx.js`, `audio.js`, `input.js`,
  `shots.js`, `layout.js`, `random.js`, `units.js`, `main.js`.
- `tests/tactics.test.mjs` — headless rule tests (`node --test tests/tactics.test.mjs`):
  movement costs, weapon rings, forecast maths, abilities, AI legality, and full
  AI-vs-AI battles on both maps.
- `tests/browser-check.mjs` — drives headless Chromium over CDP with real mouse/key
  events, asserts zero console errors, and recaptures the four `screenshots/`.
- `main.ts` / `serve.ts` / `vendor/makefun-game.ts` — the make.fun kit entry points;
  `MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts` writes the dossier.

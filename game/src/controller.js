// The commander's hands: selection, movement and attack overlays, the action menu,
// forecast-then-commit combat, animated enemy phase, keyboard control and screen flow.
// It drives the DOM-free battle in state.js and feeds render.js a plain view object.
import {
  AGAIN_BTN, CANCEL_BTN, CONFIRM_BTN, END_TURN_BTN, HOW_BTN, MUTE_BTN, NEXT_BTN,
  RESTART_BTN, START_BTN, inRect, menuRect, pixelToTile, tileCenter,
} from './layout.js';
import { healTargetsFrom, inWeaponRange, manhattan, reachableTiles, targetsFrom, threatTiles } from './board.js';
import { crossTiles, forecast, resolveAbility, resolveAttack, resolveHeal } from './combat.js';
import { chooseAction } from './enemy-ai.js';
import { addLog, beginEnemyPhase, beginPlayerTurn, checkEnd, checkSeize, createGame, heroesReady } from './state.js';
import { classOf, isAlive } from './units.js';
import { burst, createFx, floater, projectile, showBanner, updateFx } from './fx.js';
import { createAudio } from './audio.js';

export function createController(seed = 1) {
  const audio = createAudio();
  const fx = createFx();
  let state = createGame(seed, 0);
  let screen = 'title';
  let showHow = false;
  let time = 0;
  let generation = 0;
  const tweens = [];
  const ui = {
    mode: 'idle', selectedId: null, inspectId: null, hoverUnitId: null,
    hoverTile: null, mouse: null, cursor: { x: 3, y: 4 },
    reachable: null, threat: null, targetIds: null, abilityTiles: null,
    pathPreview: null, forecast: null, forecastFrom: null,
    menu: null, hintTitle: null, hintLines: null, activeId: null,
    animPos: new Map(),
  };
  let movedFrom = null;
  let pending = null; // { unit, type: 'attack'|'ability'|'heal', target }

  const unitById = (id) => state.units.find((u) => u.id === id) ?? null;
  const selected = () => unitById(ui.selectedId);

  function animate(dur, fn) {
    return new Promise((resolve) => tweens.push({ t: 0, dur, fn, resolve }));
  }
  const wait = (sec) => animate(sec, () => {});
  function update(dt) {
    time += dt;
    updateFx(fx, dt);
    for (const unit of state.units) unit.flash = Math.max(0, unit.flash - dt);
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tween = tweens[i];
      tween.t += dt;
      tween.fn(Math.min(1, tween.t / tween.dur));
      if (tween.t >= tween.dur) {
        tweens.splice(i, 1);
        tween.resolve();
      }
    }
  }

  function clearSelection() {
    ui.selectedId = null;
    ui.reachable = null;
    ui.threat = null;
    ui.targetIds = null;
    ui.abilityTiles = null;
    ui.pathPreview = null;
    ui.forecast = null;
    ui.forecastFrom = null;
    ui.menu = null;
    ui.mode = 'idle';
    pending = null;
  }
  function setHint(title, lines) {
    ui.hintTitle = title;
    ui.hintLines = lines;
  }

  function selectUnit(unit) {
    clearSelection();
    ui.inspectId = null;
    ui.selectedId = unit.id;
    ui.cursor = { x: unit.x, y: unit.y };
    ui.reachable = reachableTiles(state, unit);
    ui.threat = threatTiles(state, unit, ui.reachable);
    ui.mode = 'selected';
    setHint(`${unit.name.toUpperCase()} — ${classOf(unit).name}`,
      [classOf(unit).blurb,
        'Blue: move · Red: weapon reach. Click a foe to strike,',
        'or a blue tile to move first.']);
    audio.select();
  }
  function inspectUnit(unit) {
    clearSelection();
    ui.inspectId = unit.id;
    ui.threat = threatTiles(state, unit);
    ui.mode = 'idle';
    setHint(`${unit.name.toUpperCase()} — ${classOf(unit).name}`,
      [classOf(unit).blurb, 'Red tiles: everywhere this foe can strike',
        'next enemy phase. Stay out, or strike first.']);
    audio.click();
  }

  function startBattle(mapIndex) {
    generation++;
    state = createGame(seed + mapIndex * 7919, mapIndex);
    screen = 'battle';
    showHow = false;
    clearSelection();
    ui.inspectId = null;
    ui.activeId = null;
    showBanner(fx, state.map.name.toUpperCase(), state.map.objective, '#f2c14e');
    audio.drum();
    const first = state.units.find((u) => u.side === 'player');
    selectUnit(first);
  }

  async function animateMove(unit, path) {
    if (path.length < 2) return;
    const gen = generation;
    const points = path.map((t) => tileCenter(t.x, t.y));
    const total = points.length - 1;
    let lastStep = -1;
    await animate(total * 0.16, (k) => {
      const pos = k * total;
      const i = Math.min(total - 1, Math.floor(pos));
      const frac = pos - i;
      const x = points[i].x + (points[i + 1].x - points[i].x) * frac;
      const y = points[i].y + (points[i + 1].y - points[i].y) * frac -
        Math.sin(frac * Math.PI) * 5;
      ui.animPos.set(unit.id, { x, y });
      if (points[i + 1].x !== points[i].x) {
        unit.facing = points[i + 1].x > points[i].x ? 1 : -1;
      }
      if (i !== lastStep) { lastStep = i; audio.step(); }
    });
    ui.animPos.delete(unit.id);
    if (gen !== generation) return;
    unit.x = path[path.length - 1].x;
    unit.y = path[path.length - 1].y;
    unit.movedTiles = path.length - 1;
  }

  function openMenu(unit) {
    ui.mode = 'moved';
    ui.reachable = null;
    ui.threat = null;
    ui.pathPreview = null;
    ui.forecast = null;
    ui.forecastFrom = null;
    const targets = targetsFrom(state, unit, unit.x, unit.y);
    ui.targetIds = new Set(targets.map((t) => t.id));
    const ability = classOf(unit).ability;
    const abilityTargets = ability.target === 'enemy' ? targets : [];
    const items = [
      { key: 'attack', label: '⚔  Attack', sub: targets.length ? `${targets.length} in range` : 'no foe in range',
        disabled: targets.length === 0 },
      { key: 'ability', label: `★  ${ability.name}`,
        sub: unit.cooldown ? `ready in ${unit.cooldown}` : ability.desc.slice(0, 34),
        disabled: unit.cooldown > 0 || (ability.target === 'enemy' && abilityTargets.length === 0) },
    ];
    if (unit.cls === 'cleric') {
      const wounded = healTargetsFrom(state, unit, unit.x, unit.y);
      items.push({ key: 'heal', label: '✚  Mend', sub: wounded.length ? `heal ${wounded.length} wounded` : 'nobody wounded',
        disabled: wounded.length === 0 });
    }
    items.push({ key: 'wait', label: '◷  Wait', sub: 'end this hero\'s turn', disabled: false });
    items.push({ key: 'back', label: '↩  Back', sub: 'undo the move', disabled: false });
    ui.menu = items;
    setHint('CHOOSE AN ACTION', ['Ringed foes can be struck now.',
      'Hover one to preview the forecast.']);
  }

  function forecastFor(unit, target, type, fromX = unit.x, fromY = unit.y) {
    if (type === 'heal') {
      return { attacker: unit, defender: target, heal: true,
        f: { dmg: Math.min(14, target.maxHp - target.hp), notes: [] } };
    }
    const ability = classOf(unit).ability;
    const opts = {};
    if (type === 'ability') {
      if (ability.id === 'charge') opts.bonusDamage = unit.movedTiles >= 3 ? 4 : 2;
      if (ability.id === 'slam') { opts.bonusDamage = 4; opts.noCounter = true; }
      if (ability.id === 'cleave') opts.bonusDamage = 3;
      if (ability.id === 'blast') { opts.bonusDamage = 2; opts.noCounter = true; }
      if (ability.id === 'volley') opts.noCounter = true;
    }
    const f = forecast(state, unit, target, fromX, fromY, opts);
    if (type === 'ability') f.notes = [ability.desc, ...f.notes].slice(0, 2);
    return { attacker: unit, defender: target, heal: false, f };
  }

  function presentEvents(events) {
    for (const event of events) {
      addLog(state, event.log, event.type);
      const target = event.defender ?? event.unit;
      if (!target) continue;
      const c = tileCenter(target.x, target.y);
      if (event.type === 'hit' || event.type === 'crit') {
        floater(fx, c.x, c.y - 58, `-${event.dmg}`,
          event.type === 'crit' ? '#ffd970' : '#ff6a55', event.type === 'crit');
        burst(fx, c.x, c.y - 12, event.type === 'crit' ? '#ffd970' : '#ff8a5a',
          event.type === 'crit' ? 26 : 15);
        if (event.type === 'crit') { audio.crit(); fx.shake = 7; }
      } else if (event.type === 'miss') {
        floater(fx, c.x, c.y - 58, 'MISS', '#cfd6df');
        audio.miss();
      } else if (event.type === 'heal') {
        floater(fx, c.x, c.y - 58, `+${event.dmg}`, '#5ee08a');
        burst(fx, c.x, c.y - 16, '#8fe8a8', 14, 80);
        audio.heal();
      } else if (event.type === 'death') {
        burst(fx, c.x, c.y - 14, '#e8dcc0', 30, 170);
        floater(fx, c.x, c.y - 66, 'FALLEN', '#f5eedd', true);
        audio.death();
        fx.shake = Math.max(fx.shake, 5);
      }
    }
  }

  async function executeAnimated(unit, type, target) {
    const gen = generation;
    ui.activeId = unit.id;
    if (target) unit.facing = target.x >= unit.x ? 1 : -1;
    const weapon = classOf(unit).weapon;
    const dist = target ? manhattan(unit.x, unit.y, target.x, target.y) : 0;
    if (target && dist > 1 && (weapon === 'bow' || weapon === 'magic')) {
      const from = tileCenter(unit.x, unit.y);
      const to = tileCenter(target.x, target.y);
      projectile(fx, { x: from.x, y: from.y - 26 }, { x: to.x, y: to.y - 20 },
        weapon === 'bow' ? 'arrow' : 'magic');
      if (weapon === 'bow') audio.bow(); else audio.magic();
      await wait(0.42);
    } else if (target && type !== 'heal') {
      // Melee lunge toward the foe and back.
      const home = tileCenter(unit.x, unit.y);
      const foe = tileCenter(target.x, target.y);
      const dx = (foe.x - home.x) * 0.38, dy = (foe.y - home.y) * 0.38;
      await animate(0.3, (k) => {
        const s = Math.sin(k * Math.PI);
        ui.animPos.set(unit.id, { x: home.x + dx * s, y: home.y + dy * s });
      });
      ui.animPos.delete(unit.id);
      audio.sword();
    }
    if (gen !== generation) return;
    let events;
    if (type === 'attack') events = resolveAttack(state, unit, target, state.rng);
    else if (type === 'ability') {
      events = resolveAbility(state, unit, target, state.rng);
      const ability = classOf(unit).ability;
      if (ability.id === 'blast' && target) {
        const c = tileCenter(target.x, target.y);
        burst(fx, c.x, c.y - 10, '#ff8a3a', 42, 220);
        fx.shake = 9;
        audio.blast();
      } else if (ability.id === 'volley') audio.bow();
      else if (ability.id === 'radiance') audio.heal();
      else if (ability.id === 'rally') audio.drum();
    } else if (type === 'heal') events = resolveHeal(state, unit, target);
    else events = [];
    presentEvents(events);
    ui.activeId = null;
    await wait(0.55);
  }

  function finishUnit(unit) {
    unit.acted = true;
    clearSelection();
    if (checkEnd(state)) { endBattle(); return; }
    if (heroesReady(state) === 0) {
      setHint('ALL HEROES HAVE ACTED', ['The enemy phase begins...']);
      setTimeout(() => { if (screen === 'battle') endTurn(); }, 650);
      return;
    }
    const next = state.units.find((u) => u.side === 'player' && isAlive(u) && !u.acted);
    if (next) selectUnit(next);
  }

  function endBattle() {
    screen = 'end';
    clearSelection();
    ui.hintLines = null;
    if (state.phase === 'victory') audio.victory(); else audio.defeat();
  }

  async function confirmPending() {
    if (!pending) return;
    const { unit, type, target } = pending;
    pending = null;
    ui.mode = 'animating';
    ui.menu = null;
    ui.forecast = null;
    ui.targetIds = null;
    ui.abilityTiles = null;
    await executeAnimated(unit, type, target);
    if (screen !== 'battle') return;
    finishUnit(unit);
  }

  async function moveThenMenu(unit, node) {
    ui.mode = 'animating';
    movedFrom = { x: unit.x, y: unit.y };
    ui.pathPreview = null;
    await animateMove(unit, node.path);
    if (screen !== 'battle') return;
    openMenu(unit);
  }

  async function moveThenForecast(unit, node, target) {
    ui.mode = 'animating';
    movedFrom = { x: unit.x, y: unit.y };
    await animateMove(unit, node.path);
    if (screen !== 'battle') return;
    ui.reachable = null;
    ui.threat = null;
    pending = { unit, type: 'attack', target };
    ui.forecast = forecastFor(unit, target, 'attack');
    ui.forecastFrom = null;
    ui.mode = 'forecast';
    ui.menu = null;
    audio.click();
  }

  async function endTurn() {
    if (state.phase !== 'player' || screen !== 'battle') return;
    const gen = generation;
    clearSelection();
    ui.inspectId = null;
    beginEnemyPhase(state);
    ui.mode = 'enemy';
    showBanner(fx, 'ENEMY PHASE', `Turn ${state.turn} — hold the line`, '#ff6a55');
    audio.drum();
    setHint('ENEMY PHASE', ['The raiders move. Watch the red reach',
      'of their archers and hexer.']);
    await wait(1.15);
    const order = state.units
      .filter((u) => u.side === 'enemy' && isAlive(u))
      .sort((a, b) => (a.cls === 'captain') - (b.cls === 'captain') || a.id - b.id);
    for (const foe of order) {
      if (gen !== generation || screen !== 'battle') return;
      if (!isAlive(foe) || checkEnd(state)) break;
      const choice = chooseAction(state, foe);
      if (!choice) continue;
      ui.activeId = foe.id;
      ui.threat = threatTiles(state, foe);
      await animateMove(foe, choice.node.path);
      if (gen !== generation) return;
      const target = choice.action.targetId ? unitById(choice.action.targetId) : null;
      if (choice.action.type !== 'wait') {
        await executeAnimated(foe, choice.action.type, target);
      } else {
        await wait(0.22);
      }
      foe.acted = true;
      ui.activeId = null;
      ui.threat = null;
      if (checkEnd(state)) break;
      await wait(0.28);
    }
    if (gen !== generation || screen !== 'battle') return;
    if (checkEnd(state) || checkSeize(state)) { endBattle(); return; }
    beginPlayerTurn(state);
    ui.mode = 'idle';
    showBanner(fx, `TURN ${state.turn}`, 'Your move, Commander', '#7fd4e8');
    audio.drum();
    const first = state.units.find((u) => u.side === 'player' && isAlive(u) && !u.acted);
    if (first) selectUnit(first);
  }

  function menuAction(key) {
    const unit = selected();
    if (!unit || ui.mode !== 'moved') return;
    audio.click();
    if (key === 'wait') {
      addLog(state, `${unit.name} holds position.`, 'info');
      finishUnit(unit);
    } else if (key === 'back') {
      const from = movedFrom ?? { x: unit.x, y: unit.y };
      unit.x = from.x; unit.y = from.y; unit.movedTiles = 0;
      selectUnit(unit);
    } else if (key === 'attack' || key === 'heal') {
      const targets = key === 'attack'
        ? targetsFrom(state, unit, unit.x, unit.y)
        : healTargetsFrom(state, unit, unit.x, unit.y);
      ui.mode = 'targeting';
      pending = { unit, type: key, target: null };
      ui.targetIds = new Set(targets.map((t) => t.id));
      ui.menu = null;
      setHint(key === 'attack' ? 'CHOOSE A TARGET' : 'CHOOSE WHO TO MEND',
        ['Hover for the forecast, click to commit.', 'Esc goes back.']);
    } else if (key === 'ability') {
      const ability = classOf(unit).ability;
      if (ability.target === 'self') {
        pending = { unit, type: 'ability', target: null };
        confirmPending();
      } else {
        ui.mode = 'targeting';
        pending = { unit, type: 'ability', target: null };
        ui.targetIds = new Set(targetsFrom(state, unit, unit.x, unit.y).map((t) => t.id));
        ui.menu = null;
        setHint(`★ ${ability.name.toUpperCase()}`, [ability.desc, 'Click a ringed foe. Esc goes back.']);
      }
    }
  }

  function clickTile(tile) {
    if (state.phase !== 'player' || ui.mode === 'animating' || ui.mode === 'enemy') return;
    ui.cursor = tile;
    const clicked = state.units.find((u) => isAlive(u) && u.x === tile.x && u.y === tile.y);
    const unit = selected();

    if (ui.mode === 'forecast') {
      if (pending && clicked?.id === pending.target?.id) confirmPending();
      return;
    }
    if (ui.mode === 'targeting' && pending) {
      if (clicked && ui.targetIds?.has(clicked.id)) {
        pending.target = clicked;
        ui.forecast = forecastFor(pending.unit, clicked, pending.type);
        ui.mode = 'forecast';
        ui.abilityTiles = null;
        audio.click();
      } else {
        pending = null;
        openMenu(unit);
      }
      return;
    }
    if (ui.mode === 'moved' && unit) {
      if (clicked && clicked.side === 'enemy' &&
          inWeaponRange(state, unit, unit.x, unit.y, clicked.x, clicked.y)) {
        pending = { unit, type: 'attack', target: clicked };
        ui.forecast = forecastFor(unit, clicked, 'attack');
        ui.mode = 'forecast';
        ui.menu = null;
        audio.click();
      }
      return;
    }
    // idle / selected
    if (clicked?.side === 'player' && !clicked.acted) {
      if (clicked.id !== ui.selectedId) selectUnit(clicked);
      else moveThenMenu(clicked, ui.reachable.get(`${tile.x},${tile.y}`));
      return;
    }
    if (unit && ui.mode === 'selected') {
      if (clicked?.side === 'enemy') {
        // Best tile to strike this foe from: current spot first, then best trade.
        let bestNode = null;
        let bestScore = -Infinity;
        for (const node of ui.reachable.values()) {
          if (!inWeaponRange(state, unit, node.x, node.y, clicked.x, clicked.y)) continue;
          const f = forecast(state, unit, clicked, node.x, node.y);
          const score = f.dmg * 2 + f.hit / 10 - (f.counter?.dmg ?? 0) * 1.6 -
            (node.x === unit.x && node.y === unit.y ? -6 : 0);
          if (score > bestScore) { bestScore = score; bestNode = node; }
        }
        if (bestNode) { moveThenForecast(unit, bestNode, clicked); return; }
        inspectUnit(clicked);
        return;
      }
      const node = ui.reachable?.get(`${tile.x},${tile.y}`);
      if (node && !clicked) { moveThenMenu(unit, node); return; }
    }
    if (clicked) inspectUnit(clicked);
    else {
      clearSelection();
      ui.inspectId = null;
      setHint('COMMAND', ['Click a hero to move and strike.',
        'Tab cycles heroes · E ends the turn.']);
    }
  }

  function hover(px, py) {
    ui.mouse = { x: px, y: py };
    const tile = pixelToTile(px, py);
    ui.hoverTile = tile;
    ui.hoverUnitId = tile
      ? state.units.find((u) => isAlive(u) && u.x === tile.x && u.y === tile.y)?.id ?? null
      : null;
    if (screen !== 'battle' || state.phase !== 'player') return;
    const unit = selected();
    ui.pathPreview = null;
    if (ui.mode === 'selected' && unit && tile) {
      const node = ui.reachable?.get(`${tile.x},${tile.y}`);
      if (node && node.path.length > 1) ui.pathPreview = node.path;
      const hoveredUnit = unitById(ui.hoverUnitId);
      if (hoveredUnit?.side === 'enemy') {
        let bestNode = null;
        let bestScore = -Infinity;
        for (const candidate of ui.reachable.values()) {
          if (!inWeaponRange(state, unit, candidate.x, candidate.y, hoveredUnit.x, hoveredUnit.y)) continue;
          const f = forecast(state, unit, hoveredUnit, candidate.x, candidate.y);
          const score = f.dmg * 2 + f.hit / 10 - (f.counter?.dmg ?? 0) * 1.6 -
            (candidate.x === unit.x && candidate.y === unit.y ? -6 : 0);
          if (score > bestScore) { bestScore = score; bestNode = candidate; }
        }
        if (bestNode) {
          ui.forecast = forecastFor(unit, hoveredUnit, 'attack', bestNode.x, bestNode.y);
          ui.forecastFrom = { x: bestNode.x, y: bestNode.y };
          ui.pathPreview = bestNode.path.length > 1 ? bestNode.path : ui.pathPreview;
        } else { ui.forecast = null; ui.forecastFrom = null; }
      } else {
        ui.forecast = null;
        ui.forecastFrom = null;
      }
    } else if ((ui.mode === 'moved' || ui.mode === 'targeting') && unit && ui.hoverUnitId) {
      const hoveredUnit = unitById(ui.hoverUnitId);
      const type = ui.mode === 'targeting' ? pending?.type ?? 'attack' : 'attack';
      const valid = ui.mode === 'targeting'
        ? ui.targetIds?.has(hoveredUnit.id)
        : hoveredUnit.side === 'enemy' &&
          inWeaponRange(state, unit, unit.x, unit.y, hoveredUnit.x, hoveredUnit.y);
      if (valid) {
        ui.forecast = forecastFor(unit, hoveredUnit, type);
        if (type === 'ability' &&
            ['blast', 'volley'].includes(classOf(unit).ability.id)) {
          ui.abilityTiles = new Set(crossTiles(hoveredUnit.x, hoveredUnit.y)
            .map((t) => `${t.x},${t.y}`));
        }
      } else if (ui.mode === 'moved') ui.forecast = null;
    } else if (ui.mode === 'moved') {
      ui.forecast = null;
      ui.abilityTiles = null;
    }
  }

  function click(px, py) {
    audio.unlock();
    if (screen === 'title') {
      if (inRect(px, py, START_BTN)) { audio.click(); startBattle(0); }
      else if (inRect(px, py, HOW_BTN)) { audio.click(); showHow = !showHow; }
      return;
    }
    if (inRect(px, py, MUTE_BTN)) { audio.toggleMute(); return; }
    if (inRect(px, py, RESTART_BTN)) { startBattle(state.mapIndex); return; }
    if (screen === 'end') {
      if (state.phase === 'victory' && state.mapIndex === 0 && inRect(px, py, NEXT_BTN)) {
        startBattle(1);
      } else if (inRect(px, py, AGAIN_BTN)) {
        startBattle(state.phase === 'victory' ? 0 : state.mapIndex);
      }
      return;
    }
    if (inRect(px, py, END_TURN_BTN)) { endTurn(); return; }
    if (ui.mode === 'forecast') {
      if (inRect(px, py, CONFIRM_BTN)) { confirmPending(); return; }
      if (inRect(px, py, CANCEL_BTN)) {
        const unit = pending?.unit;
        pending = null;
        ui.forecast = null;
        if (unit) openMenu(unit);
        return;
      }
    }
    if (ui.menu?.length && ui.mode === 'moved') {
      for (let i = 0; i < ui.menu.length; i++) {
        if (inRect(px, py, menuRect(i)) && !ui.menu[i].disabled) {
          menuAction(ui.menu[i].key);
          return;
        }
      }
    }
    const tile = pixelToTile(px, py);
    if (tile) clickTile(tile);
  }

  function key(code) {
    audio.unlock();
    if (code === 'KeyM') { audio.toggleMute(); return; }
    if (screen === 'title') {
      if (code === 'Enter' || code === 'Space') startBattle(0);
      if (code === 'KeyH') showHow = !showHow;
      return;
    }
    if (screen === 'end') {
      if (code === 'Enter' || code === 'Space') {
        startBattle(state.phase === 'victory' && state.mapIndex === 0 ? 1 : state.mapIndex);
      }
      return;
    }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
      KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    if (arrows[code]) {
      const [dx, dy] = arrows[code];
      ui.cursor = {
        x: Math.max(0, Math.min(11, ui.cursor.x + dx)),
        y: Math.max(0, Math.min(8, ui.cursor.y + dy)),
      };
      const c = tileCenter(ui.cursor.x, ui.cursor.y);
      hover(c.x, c.y);
      return;
    }
    if (code === 'Enter' || code === 'Space') {
      if (ui.mode === 'forecast') confirmPending();
      else clickTile({ ...ui.cursor });
    } else if (code === 'Escape') {
      if (ui.mode === 'forecast' || ui.mode === 'targeting') {
        const unit = selected();
        pending = null;
        ui.forecast = null;
        ui.abilityTiles = null;
        if (unit) openMenu(unit);
      } else if (ui.mode === 'moved') menuAction('back');
      else { clearSelection(); ui.inspectId = null; }
    } else if (code === 'Tab') {
      const ready = state.units.filter((u) => u.side === 'player' && isAlive(u) && !u.acted);
      if (ready.length && state.phase === 'player' && ui.mode !== 'animating') {
        const idx = ready.findIndex((u) => u.id === ui.selectedId);
        selectUnit(ready[(idx + 1) % ready.length]);
      }
    } else if (code === 'KeyE') endTurn();
    else if (code === 'KeyR') startBattle(state.mapIndex);
    else if (/^Digit[1-5]$/.test(code) && ui.mode === 'moved') {
      const item = ui.menu?.[Number(code.slice(5)) - 1];
      if (item && !item.disabled) menuAction(item.key);
    }
  }

  return {
    get state() { return state; },
    get screen() { return screen; },
    ui, fx, audio,
    update, click, hover, key, startBattle, selectUnit, inspectUnit, endTurn,
    setScreen(value) { screen = value; },
    setShowHow(value) { showHow = value; },
    view() {
      return { state, screen, showHow, ui, fx, time, muted: audio.muted };
    },
  };
}

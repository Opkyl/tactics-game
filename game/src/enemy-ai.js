// The opposing commander, also used to play the heroes in headless simulation tests.
// For every tile a unit can reach it weighs every attack, heal and ability by expected
// damage, kill value and the danger of standing there afterwards — so archers keep their
// distance, brutes take the bridge, and nobody stands in a blast cross for free.
import { forecast } from './combat.js';
import { healTargetsFrom, manhattan, reachableTiles, targetsFrom, terrainAt, threatTiles } from './board.js';
import { classOf, isAlive } from './units.js';
import { addLog } from './state.js';
import { resolveAbility, resolveAttack, resolveHeal } from './combat.js';

function dangerAt(state, unit, x, y, threatCache) {
  // The worst attacker counts in full; the rest only partly, since a whole squad
  // rarely gets to focus one tile — otherwise nobody would ever cross the bridge.
  const hits = [];
  for (const foe of state.units) {
    if (!isAlive(foe) || foe.side === unit.side) continue;
    if (!threatCache.get(foe.id).has(`${x},${y}`)) continue;
    const f = forecast(state, foe, unit, foe.x, foe.y, { noCounter: true });
    hits.push((f.dmg * f.hit) / 100);
  }
  hits.sort((a, b) => b - a);
  return (hits[0] ?? 0) + hits.slice(1).reduce((sum, h) => sum + h, 0) * 0.3;
}

export function chooseAction(state, unit) {
  const reachable = reachableTiles(state, unit);
  const foes = state.units.filter((u) => isAlive(u) && u.side !== unit.side);
  const threatCache = new Map(foes.map((f) => [f.id, threatTiles(state, f)]));
  const ability = classOf(unit).ability;
  let best = null;
  const consider = (score, node, action) => {
    if (!best || score > best.score) best = { score, node, action };
  };

  for (const node of reachable.values()) {
    const terrain = terrainAt(state, node.x, node.y);
    const safety = terrain.def * 2.2 + terrain.avoid * 0.06 -
      dangerAt(state, unit, node.x, node.y, threatCache) * 0.42;
    const moved = node.path.length - 1;

    // Attacks from here.
    for (const target of targetsFrom(state, unit, node.x, node.y)) {
      const f = forecast(state, unit, target, node.x, node.y);
      let score = (f.dmg * f.hit) / 100 * 3 + safety;
      if (f.lethal) score += 34 + target.atk;
      if (target.cls === 'cleric' || target.cls === 'mage' || target.cls === 'hexer') score += 7;
      if (f.counter) score -= (f.counter.dmg * f.counter.hit) / 100 * 1.7;
      if (f.counter?.lethal) score -= 26;
      consider(score, node, { type: 'attack', targetId: target.id });
      // Targeted ability on the same foe, when it is off cooldown.
      if (unit.cooldown === 0 && ability.target === 'enemy') {
        let bonus = 0;
        if (ability.id === 'blast') {
          const caught = foes.filter((foe) => manhattan(foe.x, foe.y, target.x, target.y) <= 1).length;
          bonus = caught * 13;
        } else if (ability.id === 'volley') {
          const caught = foes.filter((foe) => foe.id !== target.id &&
            manhattan(foe.x, foe.y, target.x, target.y) === 1).length;
          bonus = caught * 8 + 2;
        } else if (ability.id === 'charge') bonus = moved >= 3 ? 11 : 5;
        else if (ability.id === 'slam') bonus = 10;
        else if (ability.id === 'cleave') bonus = 8;
        if (bonus > 4) consider(score + bonus, node, { type: 'ability', targetId: target.id });
      }
    }
    // Healing, for clerics.
    if (unit.cls === 'cleric') {
      for (const ally of healTargetsFrom(state, unit, node.x, node.y)) {
        const missing = ally.maxHp - ally.hp;
        consider(Math.min(14, missing) * 2.6 + safety, node,
          { type: 'heal', targetId: ally.id });
      }
    }
    // Self abilities when they clearly pay.
    if (unit.cooldown === 0 && ability.target === 'self') {
      if (ability.id === 'bulwark') {
        const exposed = dangerAt(state, unit, node.x, node.y, threatCache);
        if (exposed > 5) consider(exposed * 1.4 + safety, node, { type: 'ability', targetId: null });
      } else if (ability.id === 'rally') {
        const allies = state.units.filter((u) => isAlive(u) && u.side === unit.side &&
          u.id !== unit.id && manhattan(u.x, u.y, node.x, node.y) === 1).length;
        if (allies >= 2) consider(16 + safety, node, { type: 'ability', targetId: null });
      } else if (ability.id === 'radiance') {
        const wounded = state.units.filter((u) => isAlive(u) && u.side === unit.side &&
          manhattan(u.x, u.y, node.x, node.y) <= 2 && u.hp < u.maxHp).length;
        if (wounded >= 2) consider(wounded * 12 + safety, node, { type: 'ability', targetId: null });
      }
    }
    // No fight here: advance on the nearest foe (ranged units stop at their ring),
    // preferring cover on the way. The captain holds his fort until foes are close.
    if (foes.length) {
      const nearest = Math.min(...foes.map((f) => manhattan(node.x, node.y, f.x, f.y)));
      const [minRange, maxRange] = classOf(unit).range;
      let score = safety - nearest * 4.2;
      if (maxRange > 1 && nearest >= minRange && nearest <= maxRange + 1) score += 4;
      if (unit.cls === 'captain' && state.grid[unit.y][unit.x] === 'T' && nearest > 4) {
        score = node.x === unit.x && node.y === unit.y ? 30 : score - 30;
      }
      consider(score, node, { type: 'wait', targetId: null });
    }
  }
  return best;
}

/** Apply a chosen action instantly (simulation and tests); returns combat events. */
export function executeAction(state, unit, choice) {
  const { node, action } = choice;
  unit.movedTiles = node.path.length - 1;
  unit.x = node.x;
  unit.y = node.y;
  unit.acted = true;
  const target = action.targetId
    ? state.units.find((u) => u.id === action.targetId) : null;
  let events = [];
  if (action.type === 'attack' && target && isAlive(target)) {
    events = resolveAttack(state, unit, target, state.rng);
  } else if (action.type === 'ability') {
    events = resolveAbility(state, unit, target, state.rng);
  } else if (action.type === 'heal' && target) {
    events = resolveHeal(state, unit, target);
  }
  for (const event of events) addLog(state, event.log, event.type);
  return events;
}

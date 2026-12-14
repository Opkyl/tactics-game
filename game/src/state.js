// The battle itself, DOM-free so tests can play whole wars headlessly: units on a map,
// turn/phase flow, fort healing, cooldowns ticking, win and loss detection, and the
// end-of-battle score and rank. The controller drives it; the renderer only reads it.
import { MAPS } from './maps.js';
import { createUnit, isAlive } from './units.js';
import { terrainAt } from './board.js';
import { createRandom } from './random.js';

export function createGame(seed = 1, mapIndex = 0) {
  const map = MAPS[mapIndex];
  const state = {
    seed, mapIndex, map,
    grid: map.rows.map((row) => row.split('')),
    units: [
      ...map.heroes.map((s) => createUnit(s.cls, 'player', s.name, s.x, s.y)),
      ...map.foes.map((s) => createUnit(s.cls, 'enemy', s.name, s.x, s.y, map.enemyBonus)),
    ],
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'victory' | 'defeat'
    rng: createRandom(seed),
    log: [],
    stats: { kills: 0, losses: 0, damageDealt: 0 },
    seized: false,
  };
  addLog(state, `${map.name}: ${map.objective}.`, 'banner');
  addLog(state, 'Your move, Commander. Click a hero to see where they can go.', 'hint');
  return state;
}

export function addLog(state, text, kind = 'info') {
  state.log.push({ text, kind, turn: state.turn });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}
export const aliveUnits = (state, side) =>
  state.units.filter((u) => isAlive(u) && (!side || u.side === side));
export const heroesReady = (state) =>
  aliveUnits(state, 'player').filter((u) => !u.acted).length;

/** Check rout / seize / wipe and stamp the phase. Returns true when the battle ended. */
export function checkEnd(state) {
  if (state.phase === 'victory' || state.phase === 'defeat') return true;
  if (aliveUnits(state, 'enemy').length === 0) {
    state.phase = 'victory';
    addLog(state, 'The field is ours. The Banner still flies!', 'banner');
    return true;
  }
  if (aliveUnits(state, 'player').length === 0) {
    state.phase = 'defeat';
    addLog(state, 'The Banner falls in the ash...', 'banner');
    return true;
  }
  return false;
}

/** A hero ending the enemy phase alive on the banner fort seizes it (map 2). */
export function checkSeize(state) {
  const holder = aliveUnits(state, 'player')
    .find((u) => state.grid[u.y][u.x] === 'T');
  if (holder && state.mapIndex === 1) {
    state.seized = true;
    state.phase = 'victory';
    addLog(state, `${holder.name} holds the banner fort — the gate is ours!`, 'banner');
    return true;
  }
  return false;
}

function refreshSide(state, side) {
  for (const unit of aliveUnits(state, side)) {
    unit.acted = false;
    unit.movedTiles = 0;
    unit.guard = 0;
    unit.rally = 0;
    if (unit.cooldown > 0) unit.cooldown--;
    const heal = terrainAt(state, unit.x, unit.y).heal;
    if (heal && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + heal);
      addLog(state, `${unit.name} recovers ${heal} HP at the banner fort.`, 'heal');
    }
  }
}
export function beginEnemyPhase(state) {
  state.phase = 'enemy';
  refreshSide(state, 'enemy');
  addLog(state, `— Turn ${state.turn}: enemy phase —`, 'banner');
}
export function beginPlayerTurn(state) {
  state.turn++;
  state.phase = 'player';
  refreshSide(state, 'player');
  addLog(state, `— Turn ${state.turn}: your move —`, 'banner');
}

/** Score and letter rank for the victory / defeat summary. */
export function battleScore(state) {
  const survivors = aliveUnits(state, 'player').length;
  const hpLeft = aliveUnits(state, 'player').reduce((sum, u) => sum + u.hp, 0);
  const score = state.stats.kills * 300 + survivors * 250 + hpLeft * 5 +
    Math.max(0, 14 - state.turn) * 120 + (state.seized ? 500 : 0);
  const rank = state.phase !== 'victory' ? '—'
    : score >= 3400 ? 'S' : score >= 2800 ? 'A' : score >= 2100 ? 'B' : 'C';
  return { score, rank, survivors };
}

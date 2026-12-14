// Grid mathematics with no DOM in sight: terrain lookup, Dijkstra movement ranges that
// respect forest/hill costs and bodies on the field, weapon-range rings (a hill stretches
// ranged weapons), and the full threat zone a unit projects over its move.
import { TERRAIN } from './config.js';
import { classOf, isAlive } from './units.js';
import { COLS, ROWS } from './layout.js';

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const terrainCharAt = (state, x, y) => state.grid[y][x];
export const terrainAt = (state, x, y) => TERRAIN[terrainCharAt(state, x, y)];
export const unitAt = (state, x, y) =>
  state.units.find((u) => isAlive(u) && u.x === x && u.y === y) ?? null;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Every tile `unit` can end its move on, with the cheapest path to each. Enemies block
 *  passage entirely; allies can be passed through but not stopped on. */
export function reachableTiles(state, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const prev = best.get(key(nx, ny));
      if (!prev || cost < prev.cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(key(nx, ny), node);
        queue.push(node);
      }
    }
  }
  // Tiles occupied by allies are pass-through only, never a destination.
  for (const [k, node] of best) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

/** Weapon range [min, max] for a unit standing at (x, y) — hills stretch ranged weapons. */
export function rangeAt(state, unit, x, y) {
  const [min, max] = classOf(unit).range;
  const bonus = max > 1 ? terrainAt(state, x, y).rangeBonus : 0;
  return [min, max + bonus];
}
export const inWeaponRange = (state, unit, fromX, fromY, tx, ty) => {
  const [min, max] = rangeAt(state, unit, fromX, fromY);
  const d = manhattan(fromX, fromY, tx, ty);
  return d >= min && d <= max;
};

/** All tiles a unit could strike this turn: weapon ring from every reachable tile. */
export function threatTiles(state, unit, reachable = reachableTiles(state, unit)) {
  const threat = new Set();
  for (const node of reachable.values()) {
    const [min, max] = rangeAt(state, unit, node.x, node.y);
    for (let dy = -max; dy <= max; dy++) {
      for (let dx = -max; dx <= max; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < min || d > max) continue;
        const x = node.x + dx, y = node.y + dy;
        if (inBounds(x, y)) threat.add(key(x, y));
      }
    }
  }
  return threat;
}

/** Enemies `unit` could attack if it stood at (x, y). */
export function targetsFrom(state, unit, x, y) {
  return state.units.filter((u) =>
    isAlive(u) && u.side !== unit.side && inWeaponRange(state, unit, x, y, u.x, u.y));
}
/** Wounded allies a cleric could mend from (x, y), range 1-2. */
export function healTargetsFrom(state, unit, x, y) {
  return state.units.filter((u) =>
    isAlive(u) && u.side === unit.side && u.hp < u.maxHp &&
    manhattan(x, y, u.x, u.y) >= 1 && manhattan(x, y, u.x, u.y) <= 2);
}

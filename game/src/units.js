// One soldier on the field: class stats copied in at creation, then live battle state —
// position, wounds, whether it has acted this turn, ability cooldown and temporary buffs.
import { CLASSES } from './config.js';

let nextId = 1;
export function createUnit(cls, side, name, x, y, bonus = { hp: 0, atk: 0 }) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, side, name, x, y,
    maxHp: c.hp + bonus.hp, hp: c.hp + bonus.hp,
    atk: c.atk + bonus.atk, def: c.def, spd: c.spd, move: c.move,
    acted: false, cooldown: 0, movedTiles: 0,
    guard: 0, // Bulwark defence bonus, expires at owner's next turn
    rally: 0, // War Cry attack bonus, expires at owner's next turn
    facing: side === 'player' ? 1 : -1,
    flash: 0, // hit-flash timer for the renderer
    dead: false,
  };
}
export const classOf = (unit) => CLASSES[unit.cls];
export const isAlive = (unit) => !unit.dead && unit.hp > 0;
export const hpFraction = (unit) => Math.max(0, unit.hp / unit.maxHp);

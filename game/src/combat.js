// Combat arithmetic and resolution: the damage forecast shown before you commit (terrain
// defence, forest cover, hill aim, flanking, counterattack), then the rolled result with
// a plain-language reason for every hit, miss and death. Abilities and healing live here too.
import { FLANK_DAMAGE, FLANK_HIT, HEAL_AMOUNT, RADIANCE_AMOUNT } from './config.js';
import { DIRS, inBounds, inWeaponRange, manhattan, terrainAt, unitAt } from './board.js';
import { classOf, isAlive } from './units.js';
import { rollPercent } from './random.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Is an ally of the attacker standing beside the defender? That is a flank. */
export function isFlanking(state, attacker, defender) {
  return state.units.some((u) => isAlive(u) && u.side === attacker.side &&
    u.id !== attacker.id && manhattan(u.x, u.y, defender.x, defender.y) === 1);
}
function guardBonus(state, defender) {
  // A Bulwark knight shields adjacent allies as well as himself.
  const shielded = state.units.some((u) => isAlive(u) && u.side === defender.side &&
    u.guard > 0 && manhattan(u.x, u.y, defender.x, defender.y) <= 1);
  return shielded ? 3 : 0;
}

/** The full forecast for attacker (standing at fromX/fromY) striking defender. */
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y, opts = {}) {
  const atkTerrain = terrainAt(state, fromX, fromY);
  const defTerrain = terrainAt(state, defender.x, defender.y);
  const flank = isFlanking(state, attacker, defender);
  const magic = classOf(attacker).weapon === 'magic';
  const armour = magic ? Math.ceil(defender.def / 2) : defender.def;
  let power = attacker.atk + attacker.rally + (opts.bonusDamage ?? 0);
  if (flank) power += FLANK_DAMAGE;
  if (atkTerrain.hit > 0 && defTerrain.hit === 0) power += 1; // height advantage
  const dmg = Math.max(1, power - armour - defTerrain.def - guardBonus(state, defender));
  const hit = clamp(88 + atkTerrain.hit + (flank ? FLANK_HIT : 0) +
    (attacker.spd - defender.spd) * 2 - defTerrain.avoid - defender.spd, 30, 100);
  const crit = clamp(6 + (attacker.spd - defender.spd) * 2, 0, 30);
  let counter = null;
  if (!opts.noCounter && isAlive(defender) &&
      inWeaponRange(state, defender, defender.x, defender.y, fromX, fromY)) {
    const c = forecastRaw(state, defender, attacker, defender.x, defender.y, fromX, fromY);
    counter = { dmg: c.dmg, hit: c.hit, crit: c.crit, lethal: c.dmg >= attacker.hp };
  }
  return {
    dmg, hit, crit, flank, counter,
    lethal: dmg >= defender.hp,
    notes: [
      defTerrain.def ? `${defTerrain.name} +${defTerrain.def} DEF` : null,
      defTerrain.avoid ? `${defTerrain.name} cover -${defTerrain.avoid}% hit` : null,
      atkTerrain.hit ? `Hill aim +${atkTerrain.hit}%` : null,
      flank ? `Flanked +${FLANK_DAMAGE} dmg` : null,
      magic ? 'Magic halves armour' : null,
    ].filter(Boolean),
  };
}
function forecastRaw(state, attacker, defender, fromX, fromY, defX, defY) {
  const defTerrain = terrainAt(state, defX, defY);
  const magic = classOf(attacker).weapon === 'magic';
  const armour = magic ? Math.ceil(defender.def / 2) : defender.def;
  const dmg = Math.max(1, attacker.atk + attacker.rally - armour - defTerrain.def);
  const hit = clamp(88 + terrainAt(state, fromX, fromY).hit +
    (attacker.spd - defender.spd) * 2 - defTerrain.avoid - defender.spd, 30, 100);
  return { dmg, hit, crit: clamp(6 + (attacker.spd - defender.spd) * 2, 0, 30) };
}

function strike(state, attacker, defender, rng, opts, events, isCounter = false) {
  const f = forecast(state, attacker, defender, attacker.x, attacker.y,
    { ...opts, noCounter: true });
  const roll = rollPercent(rng);
  if (roll >= f.hit) {
    const cover = terrainAt(state, defender.x, defender.y);
    const why = cover.avoid ? `the ${cover.name.toLowerCase()} cover spoils the aim`
      : defender.spd >= 7 ? `${defender.name} is too quick` : 'the blow goes wide';
    events.push({ type: 'miss', attacker, defender, isCounter,
      log: `${attacker.name} ${isCounter ? 'counters' : 'attacks'} ${defender.name} — MISS (${f.hit}%): ${why}.` });
    return;
  }
  const crit = rollPercent(rng) < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 0.35;
  if (attacker.side === 'player') state.stats.damageDealt += dmg;
  events.push({ type: crit ? 'crit' : 'hit', attacker, defender, dmg, isCounter,
    log: `${attacker.name} ${isCounter ? 'counters' : 'hits'} ${defender.name} for ${dmg}${crit ? ' — CRITICAL!' : ''}` +
      `${f.flank && !isCounter ? ' (flanked)' : ''}. ${defender.name} ${defender.hp}/${defender.maxHp} HP.` });
  if (defender.hp <= 0 && !defender.dead) {
    defender.dead = true;
    if (defender.side === 'enemy') state.stats.kills++;
    else state.stats.losses++;
    events.push({ type: 'death', unit: defender,
      log: `${defender.name} falls${defender.side === 'enemy' ? '!' : '... the Banner mourns.'}` });
  }
}

/** A normal attack plus the defender's counterattack when it survives in range. */
export function resolveAttack(state, attacker, defender, rng, opts = {}) {
  const events = [];
  strike(state, attacker, defender, rng, opts, events);
  if (!opts.noCounter && isAlive(defender) && isAlive(attacker) &&
      inWeaponRange(state, defender, defender.x, defender.y, attacker.x, attacker.y)) {
    strike(state, defender, attacker, rng, {}, events, true);
  }
  return events;
}

export function resolveHeal(state, healer, target, amount = HEAL_AMOUNT) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  return [{ type: 'heal', attacker: healer, defender: target, dmg: healed,
    log: `${healer.name} mends ${target.name} for ${healed} HP (${target.hp}/${target.maxHp}).` }];
}

/** Tiles an area ability centred on (x, y) covers: the cross. */
export const crossTiles = (x, y) =>
  [{ x, y }, ...DIRS.map(([dx, dy]) => ({ x: x + dx, y: y + dy }))]
    .filter((t) => inBounds(t.x, t.y));

/** Fire a class ability. `target` is a unit for targeted abilities, null for self ones. */
export function resolveAbility(state, unit, target, rng) {
  const ability = classOf(unit).ability;
  unit.cooldown = ability.cooldown;
  const events = [{ type: 'ability', attacker: unit, defender: target,
    log: `${unit.name} uses ${ability.name}!` }];
  const foesNear = (x, y, includeCentre) => crossTiles(x, y)
    .filter((t) => includeCentre || t.x !== x || t.y !== y)
    .map((t) => unitAt(state, t.x, t.y))
    .filter((u) => u && u.side !== unit.side);
  switch (ability.id) {
    case 'bulwark':
      unit.guard = 5;
      events[0].log = `${unit.name} raises Bulwark: +5 DEF, shielding allies beside him.`;
      break;
    case 'radiance':
      for (const ally of state.units.filter((u) => isAlive(u) && u.side === unit.side &&
          manhattan(u.x, u.y, unit.x, unit.y) <= 2 && u.hp < u.maxHp)) {
        events.push(...resolveHeal(state, unit, ally, RADIANCE_AMOUNT));
      }
      if (events.length === 1) events[0].log = `${unit.name}'s Radiance finds no wounds to mend.`;
      break;
    case 'rally': {
      const allies = state.units.filter((u) => isAlive(u) && u.side === unit.side &&
        u.id !== unit.id && manhattan(u.x, u.y, unit.x, unit.y) === 1);
      for (const ally of allies) ally.rally = 3;
      events[0].log = `${unit.name} sounds the War Cry: ${allies.length} allies gain +3 ATK.`;
      break;
    }
    case 'volley': {
      events.push(...resolveAttack(state, unit, target, rng, { noCounter: true }));
      for (const splash of foesNear(target.x, target.y, false)) {
        const dmg = Math.max(1, Math.round(forecast(state, unit, splash).dmg / 2));
        splash.hp = Math.max(0, splash.hp - dmg);
        splash.flash = 0.35;
        events.push({ type: 'hit', attacker: unit, defender: splash, dmg,
          log: `Stray arrows catch ${splash.name} for ${dmg}.` });
        if (splash.hp <= 0 && !splash.dead) {
          splash.dead = true;
          if (splash.side === 'enemy') state.stats.kills++; else state.stats.losses++;
          events.push({ type: 'death', unit: splash, log: `${splash.name} falls!` });
        }
      }
      break;
    }
    case 'blast':
      for (const victim of foesNear(target.x, target.y, true)) {
        events.push(...resolveAttack(state, unit, victim, rng,
          { noCounter: true, bonusDamage: 2 }));
      }
      break;
    case 'charge':
      events.push(...resolveAttack(state, unit, target, rng,
        { bonusDamage: unit.movedTiles >= 3 ? 4 : 2 }));
      break;
    case 'cleave': {
      events.push(...resolveAttack(state, unit, target, rng, { bonusDamage: 3 }));
      const bx = target.x + Math.sign(target.x - unit.x);
      const by = target.y + Math.sign(target.y - unit.y);
      const behind = inBounds(bx, by) ? unitAt(state, bx, by) : null;
      if (behind && behind.side !== unit.side && isAlive(behind)) {
        const dmg = 4;
        behind.hp = Math.max(0, behind.hp - dmg);
        behind.flash = 0.35;
        events.push({ type: 'hit', attacker: unit, defender: behind, dmg,
          log: `The cleave carries through to ${behind.name} for ${dmg}.` });
        if (behind.hp <= 0 && !behind.dead) {
          behind.dead = true;
          if (behind.side === 'enemy') state.stats.kills++; else state.stats.losses++;
          events.push({ type: 'death', unit: behind, log: `${behind.name} falls!` });
        }
      }
      break;
    }
    case 'slam':
      events.push(...resolveAttack(state, unit, target, rng,
        { bonusDamage: 4, noCounter: true }));
      break;
    default:
      break;
  }
  return events;
}

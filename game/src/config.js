// The rulebook numbers: what each terrain tile does to movement, defence and aim, and the
// ten unit classes — five heroes of the Banner and five kinds of foe — with their stats,
// weapon ranges and one signature ability each. Pure data; the rules live in combat.js.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0, hit: 0, rangeBonus: 0, heal: 0 },
  '=': { name: 'Road', cost: 1, def: 0, avoid: 0, hit: 0, rangeBonus: 0, heal: 0 },
  F: { name: 'Forest', cost: 2, def: 2, avoid: 18, hit: 0, rangeBonus: 0, heal: 0 },
  H: { name: 'Hill', cost: 2, def: 1, avoid: 8, hit: 12, rangeBonus: 1, heal: 0 },
  B: { name: 'Bridge', cost: 1, def: 0, avoid: 0, hit: 0, rangeBonus: 0, heal: 0 },
  T: { name: 'Banner fort', cost: 1, def: 2, avoid: 10, hit: 0, rangeBonus: 0, heal: 4 },
  W: { name: 'River', cost: Infinity, def: 0, avoid: 0, hit: 0, rangeBonus: 0, heal: 0 },
  '#': { name: 'Stone wall', cost: Infinity, def: 0, avoid: 0, hit: 0, rangeBonus: 0, heal: 0 },
};

// weapon: how the attack is animated. range is [min, max] in Manhattan tiles; a hill adds
// +1 to max for ranged classes. ability.cooldown counts that unit's own turns.
export const CLASSES = {
  knight: {
    name: 'Knight', hp: 34, atk: 13, def: 7, spd: 4, move: 4, range: [1, 1], weapon: 'sword',
    blurb: 'Armoured wall of the Banner. Holds bridges and doors.',
    ability: { id: 'bulwark', name: 'Bulwark', cooldown: 3, target: 'self',
      desc: '+5 DEF and guards adjacent allies until your next turn.' },
  },
  archer: {
    name: 'Archer', hp: 23, atk: 12, def: 3, spd: 7, move: 4, range: [2, 3], weapon: 'bow',
    blurb: 'Longbow over the river. Cannot shoot point-blank.',
    ability: { id: 'volley', name: 'Volley', cooldown: 3, target: 'enemy',
      desc: 'Arrows rain on a foe and every enemy beside it (half damage).' },
  },
  mage: {
    name: 'Ember Mage', hp: 21, atk: 14, def: 3, spd: 5, move: 3, range: [1, 2], weapon: 'magic',
    blurb: 'Glass cannon. Fire ignores a good deal of armour.',
    ability: { id: 'blast', name: 'Ember Blast', cooldown: 3, target: 'enemy',
      desc: 'Explodes on a tile: full damage to all enemies in the cross.' },
  },
  cleric: {
    name: 'Cleric', hp: 24, atk: 8, def: 4, spd: 6, move: 4, range: [1, 2], weapon: 'staff',
    blurb: 'Mends wounds at range 1-2. Keep her behind the line.',
    ability: { id: 'radiance', name: 'Radiance', cooldown: 3, target: 'self',
      desc: 'Heals every ally within 2 tiles for 9 HP.' },
  },
  lancer: {
    name: 'Lancer', hp: 28, atk: 12, def: 5, spd: 8, move: 6, range: [1, 1], weapon: 'lance',
    blurb: 'Fastest hooves on the field. Flanks and finishes.',
    ability: { id: 'charge', name: 'Piercing Charge', cooldown: 2, target: 'enemy',
      desc: '+4 damage after moving 3+ tiles, +2 otherwise.' },
  },
  brigand: {
    name: 'Brigand', hp: 22, atk: 10, def: 3, spd: 5, move: 4, range: [1, 1], weapon: 'axe',
    blurb: 'Axe for hire. Hits hard, folds under focus fire.',
    ability: { id: 'cleave', name: 'Cleave', cooldown: 3, target: 'enemy',
      desc: '+3 damage, and splashes the foe behind the target.' },
  },
  cutthroat: {
    name: 'Cutthroat', hp: 18, atk: 9, def: 2, spd: 8, move: 4, range: [2, 3], weapon: 'bow',
    blurb: 'Crossbow in the treeline. Punishes anyone in the open.',
    ability: { id: 'volley', name: 'Volley', cooldown: 3, target: 'enemy',
      desc: 'Bolts rain on a foe and every enemy beside it (half damage).' },
  },
  hexer: {
    name: 'Hexer', hp: 18, atk: 11, def: 2, spd: 5, move: 3, range: [1, 2], weapon: 'magic',
    blurb: 'Ash-cult firebrand. Never let two heroes stand together.',
    ability: { id: 'blast', name: 'Ember Blast', cooldown: 3, target: 'enemy',
      desc: 'Explodes on a tile: full damage to all enemies in the cross.' },
  },
  brute: {
    name: 'Brute', hp: 34, atk: 12, def: 5, spd: 2, move: 3, range: [1, 1], weapon: 'club',
    blurb: 'A walking siege engine. Slow, and very hard to move.',
    ability: { id: 'slam', name: 'Slam', cooldown: 3, target: 'enemy',
      desc: '+4 damage that cannot be countered.' },
  },
  captain: {
    name: 'Ash Captain', hp: 30, atk: 12, def: 5, spd: 6, move: 4, range: [1, 1], weapon: 'sword',
    blurb: 'Varg the Ashen. His war-cry makes the whole line hit harder.',
    ability: { id: 'rally', name: 'War Cry', cooldown: 4, target: 'self',
      desc: 'Adjacent allies gain +3 ATK until their next turn.' },
  },
};

export const HEAL_AMOUNT = 14;
export const RADIANCE_AMOUNT = 9;
export const FLANK_DAMAGE = 2;
export const FLANK_HIT = 12;

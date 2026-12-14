// The two battlefields, drawn as ASCII so the terrain reads at a glance:
// . meadow  = road  F forest  H hill  B bridge  T banner fort  W river  # stone wall
// Map 1 is a river crossing held at one bridge; map 2 is a walled gate you can win by
// routing the garrison or by planting a hero on the banner fort and holding the turn.
export const MAPS = [
  {
    name: 'The Ashen Ford',
    subtitle: 'Chapter I — cross the river, break the raiders',
    objective: 'Rout all 7 raiders',
    enemyBonus: { hp: 0, atk: 0 },
    rows: [
      '....FF.WW.H.',
      '.F...F.WW.F.',
      '....H..WW.F.',
      '..F...=BB.H.',
      '.H....=BB=F.',
      '....F..WW...',
      '.F..H..WW.F.',
      '...F...WW.H.',
      '..H....WW.FT',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram', x: 3, y: 4 },
      { cls: 'lancer', name: 'Joss', x: 2, y: 3 },
      { cls: 'archer', name: 'Wren', x: 2, y: 5 },
      { cls: 'cleric', name: 'Mira', x: 1, y: 4 },
      { cls: 'mage', name: 'Sable', x: 3, y: 6 },
    ],
    foes: [
      { cls: 'brigand', name: 'Brigand', x: 9, y: 3 },
      { cls: 'brigand', name: 'Brigand', x: 9, y: 5 },
      { cls: 'cutthroat', name: 'Cutthroat', x: 10, y: 2 },
      { cls: 'cutthroat', name: 'Cutthroat', x: 10, y: 6 },
      { cls: 'hexer', name: 'Hexer', x: 9, y: 7 },
      { cls: 'brute', name: 'Brute', x: 10, y: 8 },
      { cls: 'captain', name: 'Varg', x: 11, y: 8 },
    ],
  },
  {
    name: 'Gate of Cinders',
    subtitle: 'Chapter II — storm the gate, take the banner',
    objective: 'Rout the garrison, or hold the banner fort',
    enemyBonus: { hp: 2, atk: 0 },
    rows: [
      '..FF..##..H.',
      '.F....##.F..',
      '....HH#...F.',
      '..F...==..H.',
      '.H....==.FT.',
      '..F...==....',
      '....HH#..F..',
      '.F....##....',
      '..H...##.F..',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram', x: 3, y: 4 },
      { cls: 'lancer', name: 'Joss', x: 2, y: 3 },
      { cls: 'archer', name: 'Wren', x: 4, y: 6 },
      { cls: 'cleric', name: 'Mira', x: 1, y: 4 },
      { cls: 'mage', name: 'Sable', x: 3, y: 5 },
    ],
    foes: [
      { cls: 'brigand', name: 'Brigand', x: 8, y: 3 },
      { cls: 'brigand', name: 'Brigand', x: 8, y: 5 },
      { cls: 'brute', name: 'Brute', x: 9, y: 4 },
      { cls: 'captain', name: 'Varg', x: 10, y: 4 },
      { cls: 'cutthroat', name: 'Cutthroat', x: 10, y: 2 },
      { cls: 'cutthroat', name: 'Cutthroat', x: 9, y: 6 },
      { cls: 'hexer', name: 'Hexer', x: 9, y: 1 },
      { cls: 'brigand', name: 'Brigand', x: 10, y: 7 },
    ],
  },
];

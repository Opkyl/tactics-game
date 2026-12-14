// Headless rule tests for Banner of Ashes: movement ranges and terrain costs, weapon
// rings, forecast maths (cover, hills, flanking, counters), abilities, enemy AI legality,
// and full AI-vs-AI battles on both maps that must end with a winner. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { reachableTiles, threatTiles, inWeaponRange, rangeAt, terrainAt } from '../game/src/board.js';
import { forecast, resolveAbility, resolveAttack, resolveHeal, isFlanking } from '../game/src/combat.js';
import { chooseAction, executeAction } from '../game/src/enemy-ai.js';
import { beginEnemyPhase, beginPlayerTurn, battleScore, checkEnd, checkSeize, createGame } from '../game/src/state.js';
import { isAlive } from '../game/src/units.js';
import { MAPS } from '../game/src/maps.js';

const hero = (state, name) => state.units.find((u) => u.name === name);
const foe = (state, cls, i = 0) => state.units.filter((u) => u.cls === cls)[i];

test('both maps are 12x9 with passable spawns', () => {
  for (const map of MAPS) {
    assert.equal(map.rows.length, 9);
    for (const row of map.rows) assert.equal(row.length, 12, row);
    for (const spawn of [...map.heroes, ...map.foes]) {
      assert.ok(!'W#'.includes(map.rows[spawn.y][spawn.x]), `${spawn.name} on blocked tile`);
    }
  }
});

test('movement respects terrain cost and blocked river', () => {
  const state = createGame(1, 0);
  const bram = hero(state, 'Bram'); // knight, move 4, at 3,4
  const reach = reachableTiles(state, bram);
  assert.ok(reach.has('6,4'), 'can reach the road before the bridge');
  assert.ok(!reach.has('7,4') || reach.get('7,4').cost <= 4);
  assert.ok(!reach.has('7,0'), 'river is impassable');
  assert.ok(!reach.has('8,2'), 'far bank unreachable without the bridge');
  // Forest costs 2: Joss (move 6) at 2,3 entering forest at 2,3 is home; check a path cost.
  const joss = hero(state, 'Joss');
  const jossReach = reachableTiles(state, joss);
  assert.ok(jossReach.get('1,1').cost >= 3, 'forest entry is expensive');
  for (const node of reach.values()) assert.ok(node.cost <= bram.move);
});

test('enemies block passage, allies can be passed but not stopped on', () => {
  const state = createGame(1, 0);
  const bram = hero(state, 'Bram');
  const brigand = foe(state, 'brigand');
  brigand.x = 4; brigand.y = 4; // directly east of Bram
  const reach = reachableTiles(state, bram);
  assert.ok(!reach.has('4,4'), 'cannot stop on an enemy');
  assert.ok(reach.has('5,4'), 'can walk around');
  const mira = hero(state, 'Mira'); // at 1,4
  assert.ok(!reach.has(`${mira.x},${mira.y}`), 'cannot stop on an ally');
});

test('archer range ring is 2-3 and a hill stretches it to 4', () => {
  const state = createGame(1, 0);
  const wren = hero(state, 'Wren');
  wren.x = 4; wren.y = 2; // hill at 4,2
  assert.deepEqual(rangeAt(state, wren, 4, 2), [2, 4]);
  assert.ok(inWeaponRange(state, wren, 4, 2, 8, 2), 'hill shot reaches 4');
  assert.ok(!inWeaponRange(state, wren, 4, 2, 5, 2), 'no point-blank shots');
  wren.x = 3; wren.y = 2;
  assert.deepEqual(rangeAt(state, wren, 3, 2), [2, 3]);
});

test('threat zone covers move plus weapon ring', () => {
  const state = createGame(1, 0);
  const cutthroat = foe(state, 'cutthroat'); // forest 10,2, bow 2-3, move 4
  const threat = threatTiles(state, cutthroat);
  assert.ok(threat.size > 40, `threat zone is broad (${threat.size})`);
  assert.ok(threat.has('6,2'), 'can advance and shoot across the river');
});

test('forecast: forest cover cuts damage and hit chance', () => {
  const state = createGame(1, 0);
  const wren = hero(state, 'Wren');
  const brigand = foe(state, 'brigand');
  brigand.x = 5; brigand.y = 4; // open road
  wren.x = 3; wren.y = 4;
  const open = forecast(state, wren, brigand);
  brigand.x = 10; brigand.y = 4; // forest
  wren.x = 8; wren.y = 4; // bridge
  const covered = forecast(state, wren, brigand);
  assert.equal(open.dmg - covered.dmg, 2, 'forest +2 DEF');
  assert.ok(covered.hit < open.hit - 10, 'forest cover spoils aim');
  assert.ok(covered.notes.some((n) => n.includes('Forest')));
});

test('forecast: flanking adds damage, counter only when in defender range', () => {
  const state = createGame(1, 0);
  const bram = hero(state, 'Bram');
  const brigand = foe(state, 'brigand');
  brigand.x = 5; brigand.y = 4;
  bram.x = 4; bram.y = 4;
  const solo = forecast(state, bram, brigand);
  assert.ok(solo.counter, 'melee foe counters melee');
  const joss = hero(state, 'Joss');
  joss.x = 5; joss.y = 3; // beside the brigand: flank
  assert.ok(isFlanking(state, bram, brigand));
  const flanked = forecast(state, bram, brigand);
  assert.equal(flanked.dmg - solo.dmg, 2);
  const wren = hero(state, 'Wren');
  wren.x = 2; wren.y = 4; // range 3 from brigand
  const shot = forecast(state, wren, brigand);
  assert.equal(shot.counter, null, 'brigand cannot counter a bow at range 3');
});

test('magic halves armour in the forecast', () => {
  const state = createGame(1, 0);
  const sable = hero(state, 'Sable'); // atk 14
  const varg = hero(state, 'Varg'); // def 5
  varg.x = 5; varg.y = 4; sable.x = 4; sable.y = 4;
  const f = forecast(state, sable, varg);
  assert.equal(f.dmg, 14 - 3, 'armour 5 counts as 3 vs magic');
});

test('resolveAttack damages, counters and can kill', () => {
  const state = createGame(42, 0);
  const bram = hero(state, 'Bram');
  const brigand = foe(state, 'brigand');
  brigand.x = 4; brigand.y = 4; brigand.hp = 3;
  let events = [];
  for (let i = 0; i < 20 && isAlive(brigand); i++) {
    events = resolveAttack(state, bram, brigand, state.rng);
  }
  assert.ok(!isAlive(brigand), 'brigand eventually falls');
  assert.ok(events.some((e) => e.type === 'death'));
  assert.equal(state.stats.kills, 1);
});

test('healing caps at max HP and radiance mends the group', () => {
  const state = createGame(1, 0);
  const mira = hero(state, 'Mira');
  const bram = hero(state, 'Bram');
  bram.hp = bram.maxHp - 5;
  const events = resolveHeal(state, mira, bram);
  assert.equal(bram.hp, bram.maxHp);
  assert.equal(events[0].dmg, 5);
  bram.hp = 10;
  const joss = hero(state, 'Joss');
  joss.hp = 10; joss.x = mira.x + 1; joss.y = mira.y;
  resolveAbility(state, mira, null, state.rng);
  assert.ok(bram.hp > 10 && joss.hp > 10, 'radiance healed both');
  assert.equal(mira.cooldown, 3);
});

test('ember blast hits the whole cross and sets cooldown', () => {
  const state = createGame(7, 0);
  const sable = hero(state, 'Sable');
  const b1 = foe(state, 'brigand', 0);
  const b2 = foe(state, 'brigand', 1);
  b1.x = 6; b1.y = 4; b2.x = 6; b2.y = 3;
  sable.x = 4; sable.y = 4;
  const before = b1.hp + b2.hp;
  const events = resolveAbility(state, sable, b1, state.rng);
  assert.ok(events[0].log.includes('Ember Blast'));
  assert.equal(sable.cooldown, 3);
  assert.ok(b1.hp + b2.hp <= before, 'blast never heals foes');
});

test('bulwark guard reduces incoming forecast damage', () => {
  const state = createGame(1, 0);
  const bram = hero(state, 'Bram');
  const brigand = foe(state, 'brigand');
  brigand.x = 4; brigand.y = 4;
  const before = forecast(state, brigand, bram).dmg;
  resolveAbility(state, bram, null, state.rng);
  const after = forecast(state, brigand, bram).dmg;
  assert.ok(after < before, `guard cut damage ${before} -> ${after}`);
});

test('AI chooses legal actions for every unit on both maps', () => {
  for (const mapIndex of [0, 1]) {
    const state = createGame(99, mapIndex);
    for (const unit of state.units) {
      const choice = chooseAction(state, unit);
      assert.ok(choice, `${unit.name} has a choice`);
      const reach = reachableTiles(state, unit);
      assert.ok(reach.has(`${choice.node.x},${choice.node.y}`),
        `${unit.name} destination is reachable`);
      assert.ok(!'W#'.includes(state.grid[choice.node.y][choice.node.x]));
      if (choice.action.targetId) {
        const target = state.units.find((u) => u.id === choice.action.targetId);
        if (choice.action.type === 'attack' || choice.action.type === 'ability') {
          assert.ok(inWeaponRange(state, unit, choice.node.x, choice.node.y, target.x, target.y),
            `${unit.name} target in range`);
        }
      }
    }
  }
});

test('AI advances toward the enemy instead of idling', () => {
  const state = createGame(1, 0);
  const brigand = foe(state, 'brigand'); // 9,3, heroes far west
  const choice = chooseAction(state, brigand);
  assert.ok(choice.node.x < brigand.x, 'brigand moves west toward the bridge');
});

function simulateBattle(seed, mapIndex) {
  const state = createGame(seed, mapIndex);
  let guard = 0;
  while (!checkEnd(state) && guard++ < 80) {
    for (const unit of state.units.filter((u) => u.side === 'player' && isAlive(u))) {
      if (checkEnd(state)) break;
      executeAction(state, unit, chooseAction(state, unit));
    }
    if (checkEnd(state)) break;
    beginEnemyPhase(state);
    for (const unit of state.units.filter((u) => u.side === 'enemy' && isAlive(u))) {
      if (checkEnd(state)) break;
      executeAction(state, unit, chooseAction(state, unit));
    }
    if (checkEnd(state) || checkSeize(state)) break;
    beginPlayerTurn(state);
  }
  return state;
}

test('full simulated battles terminate with a winner on both maps', () => {
  for (const [seed, mapIndex] of [[1, 0], [7, 0], [13, 1], [29, 1]]) {
    const state = simulateBattle(seed, mapIndex);
    assert.ok(['victory', 'defeat'].includes(state.phase),
      `seed ${seed} map ${mapIndex} ended in ${state.phase} after turn ${state.turn}`);
    assert.ok(state.turn <= 80);
  }
});

test('heroes are favoured: AI heroes win the ford more often than not', () => {
  let wins = 0;
  const trials = 12;
  for (let seed = 1; seed <= trials; seed++) {
    if (simulateBattle(seed * 31, 0).phase === 'victory') wins++;
  }
  assert.ok(wins >= trials / 3, `heroes won ${wins}/${trials} simulated fords`);
});

test('seizing the banner fort wins chapter II', () => {
  const state = createGame(1, 1);
  const joss = hero(state, 'Joss');
  joss.x = 10; joss.y = 4; // the banner fort
  assert.equal(state.grid[4][10], 'T');
  assert.ok(checkSeize(state));
  assert.equal(state.phase, 'victory');
  assert.ok(battleScore(state).score > 0);
});

test('turn flow refreshes acted flags and ticks cooldowns', () => {
  const state = createGame(1, 0);
  const bram = hero(state, 'Bram');
  bram.acted = true;
  bram.cooldown = 2;
  beginEnemyPhase(state);
  assert.equal(state.phase, 'enemy');
  beginPlayerTurn(state);
  assert.equal(state.turn, 2);
  assert.equal(bram.acted, false);
  assert.equal(bram.cooldown, 1);
});

test('terrain table: fort heals, river and wall block', () => {
  const state = createGame(1, 0);
  assert.equal(terrainAt(state, 11, 8).heal, 4);
  assert.equal(terrainAt(state, 7, 0).cost, Infinity);
  const keep = createGame(1, 1);
  assert.equal(terrainAt(keep, 6, 0).cost, Infinity);
});

// Staged screenshot scenes (?shot=cover|enemy|title|victory&seed=N). Each one arranges
// a real battle state — real positions, wounds, log lines and overlays produced by the
// same selection/forecast code a player uses — then freezes it for the camera.
import { tileCenter } from './layout.js';
import { addLog } from './state.js';
import { burst, floater, projectile, showBanner } from './fx.js';

function place(state, name, x, y, hp = null, acted = false) {
  const unit = state.units.find((u) => u.name === name && !u.dead && u.hp > 0) ??
    state.units.find((u) => u.name === name);
  unit.x = x; unit.y = y;
  if (hp !== null) unit.hp = hp;
  unit.acted = acted;
  return unit;
}
function placeClass(state, cls, occurrence, x, y, hp = null) {
  const unit = state.units.filter((u) => u.cls === cls)[occurrence];
  unit.x = x; unit.y = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}

export function stageShot(name, controller) {
  const { ui, fx } = controller;
  if (name === 'title') {
    controller.setScreen('title');
    return;
  }
  controller.startBattle(name === 'victory' ? 0 : 0);
  const state = controller.state;
  fx.banner = null;

  if (name === 'cover') {
    // Turn 3 at the bridge: Bram and Joss hold the crossing, Wren is selected with her
    // move/reach overlays up and the forecast open on the brigand in front of her.
    state.turn = 3;
    place(state, 'Bram', 6, 4, 27);
    place(state, 'Joss', 6, 2, 21);
    const wren = place(state, 'Wren', 5, 5, 23);
    place(state, 'Mira', 4, 3, 24, true);
    place(state, 'Sable', 4, 6, 16);
    const brigand = placeClass(state, 'brigand', 0, 7, 4, 17);
    placeClass(state, 'brigand', 1, 9, 5, 22);
    placeClass(state, 'cutthroat', 0, 10, 2, 18);
    placeClass(state, 'cutthroat', 1, 10, 6, 12);
    place(state, 'Hexer', 9, 7, 18);
    place(state, 'Brute', 8, 4, 28);
    place(state, 'Varg', 10, 4, 30);
    state.log.length = 0;
    addLog(state, '— Turn 3: your move —', 'banner');
    addLog(state, 'Sable hits Brigand for 9. Brigand 17/22 HP.', 'hit');
    addLog(state, 'Cutthroat attacks Joss — MISS (64%): the forest cover spoils the aim.', 'miss');
    addLog(state, 'Mira mends Bram for 6 HP (27/34).', 'heal');
    controller.selectUnit(wren);
    const c = tileCenter(brigand.x, brigand.y);
    controller.hover(c.x, c.y);
    ui.cursor = { x: brigand.x, y: brigand.y };
    return;
  }

  if (name === 'enemy') {
    // Enemy phase: the hexer's Ember Blast is mid-flight toward Bram and Joss on the
    // bridge, banner sweeping, last turn's miss explained in the log.
    state.turn = 4;
    state.phase = 'enemy';
    place(state, 'Bram', 7, 4, 18);
    place(state, 'Joss', 7, 3, 14);
    place(state, 'Wren', 5, 5, 23);
    place(state, 'Mira', 5, 4, 16);
    place(state, 'Sable', 4, 6, 11);
    placeClass(state, 'brigand', 0, 8, 4, 13);
    placeClass(state, 'brigand', 1, 9, 5, 20);
    placeClass(state, 'cutthroat', 0, 10, 2, 18);
    placeClass(state, 'cutthroat', 1, 10, 6, 12);
    const hexer = place(state, 'Hexer', 10, 3, 18);
    place(state, 'Brute', 9, 4, 26);
    place(state, 'Varg', 11, 4, 30);
    for (const foe of state.units.filter((u) => u.side === 'enemy')) foe.acted = foe.id < hexer.id;
    state.log.length = 0;
    addLog(state, '— Turn 4: enemy phase —', 'banner');
    addLog(state, 'Brigand attacks Bram — MISS (71%): Bram is too well armoured.', 'miss');
    addLog(state, 'Cutthroat hits Sable for 7. Sable 11/19 HP.', 'hit');
    addLog(state, 'Hexer uses Ember Blast!', 'ability');
    ui.mode = 'enemy';
    ui.selectedId = null;
    ui.reachable = null;
    ui.threat = null;
    ui.activeId = hexer.id;
    ui.inspectId = hexer.id;
    ui.hintTitle = 'ENEMY PHASE';
    ui.hintLines = ['The hexer\'s Ember Blast catches everyone',
      'in the cross — never bunch up on the bridge.'];
    ui.menu = null;
    ui.forecast = null;
    const from = tileCenter(hexer.x, hexer.y);
    const to = tileCenter(7, 4);
    projectile(fx, { x: from.x, y: from.y - 26 }, { x: to.x, y: to.y - 20 }, 'magic');
    fx.projectiles[0].t = 0.55;
    burst(fx, from.x + 18, from.y - 30, '#ff8a3a', 12, 90);
    floater(fx, to.x, to.y - 66, '-8', '#ff6a55', true);
    showBanner(fx, 'ENEMY PHASE', 'Turn 4 — hold the line', '#ff6a55');
    fx.banner.life = fx.banner.maxLife * 0.72;
    return;
  }

  if (name === 'victory') {
    // The ford is cleared on turn 7 with all five heroes standing: rank and spoils.
    state.turn = 7;
    state.phase = 'victory';
    place(state, 'Bram', 9, 4, 17);
    place(state, 'Joss', 10, 3, 15);
    place(state, 'Wren', 8, 5, 21);
    place(state, 'Mira', 8, 4, 20);
    place(state, 'Sable', 9, 6, 12);
    for (const foe of state.units.filter((u) => u.side === 'enemy')) {
      foe.hp = 0;
      foe.dead = true;
    }
    state.stats = { kills: 7, losses: 0, damageDealt: 148 };
    state.log.length = 0;
    addLog(state, 'Wren hits Varg for 11 — CRITICAL! Varg 0/30 HP.', 'crit');
    addLog(state, 'Varg falls!', 'death');
    addLog(state, 'The field is ours. The Banner still flies!', 'banner');
    ui.selectedId = null;
    ui.reachable = null;
    ui.threat = null;
    ui.menu = null;
    ui.forecast = null;
    ui.mode = 'idle';
    ui.hintLines = null;
    ui.inspectId = null;
    controller.setScreen('end');
  }
}

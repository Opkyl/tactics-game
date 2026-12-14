// The command chrome around the battlefield: header with turn counter and phase pill,
// the right-hand panel (turn-order strip, unit card, damage forecast, action menu,
// combat log), the bottom hint bar, and the title and victory/defeat screens.
import {
  AGAIN_BTN, CANCEL_BTN, CONFIRM_BTN, END_TURN_BTN, HOW_BTN, MUTE_BTN, NEXT_BTN,
  PANEL_W, PANEL_X, RESTART_BTN, START_BTN, VIEW_H, VIEW_W, menuRect,
} from './layout.js';
import { classOf, hpFraction, isAlive } from './units.js';
import { terrainAt } from './board.js';
import { aliveUnits, battleScore, heroesReady } from './state.js';
import { drawUnitSprite } from './sprites.js';

const INK = '#f5eedd';
const DIM = '#b9ac8f';
const GOLD = '#f2c14e';

function panelBox(ctx, x, y, w, h, fill = 'rgba(24,26,34,0.96)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
}
function button(ctx, rect, label, opts = {}) {
  const { primary = false, disabled = false, hover = false, fontSize = 19 } = opts;
  ctx.fillStyle = disabled ? '#3a3d47' : primary ? (hover ? '#e0a83a' : '#c98f26')
    : hover ? '#3d4356' : '#2c3040';
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 9); ctx.fill();
  ctx.strokeStyle = primary && !disabled ? '#ffd970' : 'rgba(245,238,221,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 9); ctx.stroke();
  ctx.fillStyle = disabled ? '#8a8f9c' : primary ? '#241a08' : INK;
  ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
}
const hovered = (view, rect) => view.ui.mouse &&
  view.ui.mouse.x >= rect.x && view.ui.mouse.x < rect.x + rect.w &&
  view.ui.mouse.y >= rect.y && view.ui.mouse.y < rect.y + rect.h;

export function drawTopBar(ctx, view) {
  const { state } = view;
  ctx.fillStyle = '#14161e';
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 56, VIEW_W, 2.5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 24px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('BANNER OF ASHES', 16, 22);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText(`${state.map.name} · ${state.map.objective}`, 16, 44);
  // Turn + phase pill, centre stage.
  const phase = state.phase;
  const pillColor = phase === 'player' ? '#17708a' : phase === 'enemy' ? '#a83a26' : '#6b5a2a';
  ctx.fillStyle = pillColor;
  ctx.beginPath(); ctx.roundRect(424, 8, 356, 40, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(424, 8, 356, 40, 20); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = phase === 'player' ? `TURN ${state.turn} · YOUR MOVE`
    : phase === 'enemy' ? `TURN ${state.turn} · ENEMY PHASE`
    : phase === 'victory' ? 'VICTORY' : 'DEFEAT';
  ctx.fillText(label, 602, 29);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'right';
  ctx.fillText(`Heroes ready ${heroesReady(state)}/${aliveUnits(state, 'player').length}` +
    `   Foes left ${aliveUnits(state, 'enemy').length}`, 1022, 29);
  button(ctx, END_TURN_BTN, 'END TURN ▸', {
    primary: phase === 'player', disabled: phase !== 'player',
    hover: hovered(view, END_TURN_BTN), fontSize: 17,
  });
  button(ctx, MUTE_BTN, view.muted ? '✕' : '♪', { hover: hovered(view, MUTE_BTN), fontSize: 18 });
  button(ctx, RESTART_BTN, '↻', { hover: hovered(view, RESTART_BTN), fontSize: 19 });
}

function drawTurnOrder(ctx, view) {
  const { state, ui } = view;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('TURN ORDER', PANEL_X + 16, 80);
  ctx.fillStyle = '#57c84e';
  ctx.fillText('● heroes act, then foes', PANEL_X + 112, 80);
  const units = [...state.units].sort((a, b) =>
    (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  const chipW = Math.min(36, (PANEL_W - 24) / units.length);
  units.forEach((unit, i) => {
    const cx = PANEL_X + 14 + chipW * i + chipW / 2;
    const cy = 108;
    ctx.fillStyle = unit.side === 'player' ? 'rgba(23,112,138,0.5)' : 'rgba(168,58,38,0.5)';
    ctx.beginPath(); ctx.roundRect(cx - chipW / 2 + 1.5, cy - 19, chipW - 3, 38, 7); ctx.fill();
    if (unit.id === ui.selectedId || unit.id === ui.activeId) {
      ctx.strokeStyle = '#ffd970'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(cx - chipW / 2 + 1.5, cy - 19, chipW - 3, 38, 7); ctx.stroke();
    }
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx - chipW / 2 + 1.5, cy - 19, chipW - 3, 38, 7); ctx.clip();
    if (!isAlive(unit) || unit.acted) ctx.globalAlpha = 0.38;
    ctx.translate(cx, cy + 8);
    ctx.scale(0.46, 0.46);
    ctx.translate(-cx, -(cy + 8));
    drawUnitSprite(ctx, unit, cx, cy + 8, 0);
    ctx.restore();
    if (!isAlive(unit)) {
      ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 12); ctx.lineTo(cx + 7, cy + 8);
      ctx.moveTo(cx + 7, cy - 12); ctx.lineTo(cx - 7, cy + 8);
      ctx.stroke();
    } else {
      const frac = hpFraction(unit);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(cx - 13, cy + 13.5, 26, 4.5);
      ctx.fillStyle = frac > 0.55 ? '#57c84e' : frac > 0.28 ? '#e8a83a' : '#e84a3a';
      ctx.fillRect(cx - 13, cy + 13.5, 26 * frac, 4.5);
    }
  });
}

function drawUnitCard(ctx, view, unit) {
  const { state } = view;
  const x = PANEL_X + 12, y = 140, w = PANEL_W - 24;
  panelBox(ctx, x, y, w, 118);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 8, y + 8, 74, 102, 8); ctx.clip();
  ctx.fillStyle = unit.side === 'player' ? 'rgba(23,112,138,0.35)' : 'rgba(168,58,38,0.35)';
  ctx.fillRect(x + 8, y + 8, 74, 102);
  drawUnitSprite(ctx, unit, x + 45, y + 66, 0);
  ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 25px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(unit.name, x + 94, y + 24);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = unit.side === 'player' ? '#7fd4e8' : '#ff9a7a';
  const terrain = terrainAt(state, unit.x, unit.y);
  ctx.fillText(`${classOf(unit).name} · on ${terrain.name}` +
    `${terrain.def ? ` (+${terrain.def} DEF)` : ''}${terrain.avoid ? ` (${terrain.avoid}% cover)` : ''}`,
    x + 94, y + 47);
  // HP bar.
  const barX = x + 94, barW = w - 110;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.beginPath(); ctx.roundRect(barX, y + 58, barW, 17, 5); ctx.fill();
  const frac = hpFraction(unit);
  ctx.fillStyle = frac > 0.55 ? '#57c84e' : frac > 0.28 ? '#e8a83a' : '#e84a3a';
  ctx.beginPath(); ctx.roundRect(barX, y + 58, Math.max(8, barW * frac), 17, 5); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '800 13.5px system-ui, sans-serif';
  ctx.fillText(`HP ${unit.hp}/${unit.maxHp}`, barX + 8, y + 67);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = INK;
  const [minR, maxR] = classOf(unit).range;
  ctx.fillText(`ATK ${unit.atk + unit.rally}  DEF ${unit.def + unit.guard}  SPD ${unit.spd}` +
    `  MOV ${unit.move}  RNG ${minR === maxR ? minR : `${minR}-${maxR}`}`, x + 94, y + 92);
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  const ability = classOf(unit).ability;
  ctx.fillText(`★ ${ability.name}${unit.cooldown ? ` (ready in ${unit.cooldown})` : ' — ready!'}`,
    x + 94, y + 110);
}

function drawObjectiveCard(ctx, view) {
  const { state } = view;
  const x = PANEL_X + 12, y = 140, w = PANEL_W - 24;
  panelBox(ctx, x, y, w, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 20px Georgia, serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(state.map.name, x + 16, y + 22);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(state.map.subtitle, x + 16, y + 45);
  ctx.fillStyle = DIM;
  const lines = [
    'Forest: +2 DEF, 18% cover, costs 2 move.',
    'Hill: +12% aim, ranged weapons reach +1.',
    'Banner fort: +2 DEF, heals 4 HP a turn.',
    'Flank a foe (ally beside it): +2 dmg, +12% hit.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 16, y + 66 + i * 14.5));
}

function drawForecast(ctx, view) {
  const { attacker, defender, f, heal } = view.ui.forecast;
  const x = PANEL_X + 12, y = 268, w = PANEL_W - 24;
  panelBox(ctx, x, y, w, 276, 'rgba(30,24,18,0.98)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(heal ? 'MEND FORECAST' : 'DAMAGE FORECAST', x + w / 2, y + 22);
  // Portraits facing off.
  drawUnitSprite(ctx, { ...attacker, facing: 1 }, x + 62, y + 78, 0);
  drawUnitSprite(ctx, { ...defender, facing: -1 }, x + w - 62, y + 78, 0);
  ctx.font = '900 30px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('VS', x + w / 2, y + 72);
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(attacker.name, x + 62, y + 118);
  ctx.fillText(defender.name, x + w - 62, y + 118);
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText(`HP ${attacker.hp}/${attacker.maxHp}`, x + 62, y + 136);
  ctx.fillText(`HP ${defender.hp}/${defender.maxHp}`, x + w - 62, y + 136);
  if (heal) {
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillStyle = '#5ee08a';
    ctx.fillText(`+${f.dmg} HP`, x + w / 2, y + 178);
  } else {
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillStyle = f.lethal ? '#ff5040' : '#ffd970';
    ctx.fillText(`${f.dmg} dmg`, x + w / 2 - 78, y + 176);
    ctx.fillStyle = INK;
    ctx.fillText(`${f.hit}%`, x + w / 2 + 82, y + 176);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText(f.lethal ? 'LETHAL BLOW' : 'damage', x + w / 2 - 78, y + 202);
    ctx.fillText(`hit · crit ${f.crit}%`, x + w / 2 + 82, y + 202);
    ctx.font = '700 15.5px system-ui, sans-serif';
    if (f.counter) {
      ctx.fillStyle = f.counter.lethal ? '#ff5040' : '#ff9a7a';
      ctx.fillText(`Counter: ${f.counter.dmg} dmg at ${f.counter.hit}%` +
        `${f.counter.lethal ? ' — IT WOULD KILL YOU' : ''}`, x + w / 2, y + 228);
    } else {
      ctx.fillStyle = '#5ee08a';
      ctx.fillText('No counterattack — safe shot', x + w / 2, y + 228);
    }
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText(f.notes.join(' · ') || 'Open ground, clean strike', x + w / 2, y + 248);
  }
  if (view.ui.mode === 'forecast') {
    button(ctx, CONFIRM_BTN, heal ? '✓ MEND' : '⚔ STRIKE', {
      primary: true, hover: hovered(view, CONFIRM_BTN), fontSize: 20,
    });
    button(ctx, CANCEL_BTN, '✕ CANCEL', { hover: hovered(view, CANCEL_BTN), fontSize: 18 });
  } else {
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText('Click this foe to move into range and strike', x + w / 2, y + 266);
  }
}

function drawMenu(ctx, view) {
  const items = view.ui.menu ?? [];
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  items.forEach((item, i) => {
    const rect = menuRect(i);
    button(ctx, rect, '', { disabled: item.disabled, hover: hovered(view, rect) && !item.disabled });
    ctx.fillStyle = item.disabled ? '#8a8f9c' : INK;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(item.label, rect.x + 16, rect.y + rect.h / 2 + 1);
    if (item.sub) {
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = item.disabled ? '#6d7280' : DIM;
      ctx.textAlign = 'right';
      ctx.fillText(item.sub, rect.x + rect.w - 14, rect.y + rect.h / 2 + 1);
      ctx.textAlign = 'left';
    }
  });
}

function drawLog(ctx, view) {
  const { state } = view;
  const x = PANEL_X + 16;
  let y = 622;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('COMBAT LOG', x, y - 4);
  const lines = state.log.slice(-3);
  ctx.font = '600 13.5px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : DIM;
    let text = line.text;
    while (ctx.measureText(text).width > PANEL_W - 30 && text.length > 4) {
      text = text.slice(0, -2);
    }
    if (text !== line.text) text = `${text.trim()}…`;
    ctx.fillText(text, x, y + 14 + i * 17);
  });
}

function drawHintCard(ctx, view) {
  const x = PANEL_X + 12, y = 268, w = PANEL_W - 24;
  panelBox(ctx, x, y, w, 108);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(view.ui.hintTitle ?? 'COMMAND', x + 16, y + 22);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = INK;
  (view.ui.hintLines ?? []).forEach((line, i) => ctx.fillText(line, x + 16, y + 48 + i * 19));
}

export function drawPanel(ctx, view) {
  const { state, ui } = view;
  ctx.fillStyle = '#1a1c26';
  ctx.fillRect(PANEL_X, 58, PANEL_W, 620);
  ctx.fillStyle = 'rgba(242,193,78,0.5)';
  ctx.fillRect(PANEL_X, 58, 2, 620);
  drawTurnOrder(ctx, view);
  const focus = state.units.find((u) => u.id === (ui.selectedId ?? ui.inspectId ?? ui.hoverUnitId));
  if (focus) drawUnitCard(ctx, view, focus);
  else drawObjectiveCard(ctx, view);
  if (ui.forecast) drawForecast(ctx, view);
  else if (ui.hintLines) drawHintCard(ctx, view);
  if (ui.menu?.length) drawMenu(ctx, view);
  if (!ui.forecast) drawLog(ctx, view);
}

export function drawBottomBar(ctx, view) {
  const { state } = view;
  ctx.fillStyle = '#14161e';
  ctx.fillRect(0, 678, VIEW_W, VIEW_H - 678);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 678, VIEW_W, 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '700 15.5px system-ui, sans-serif';
  ctx.fillStyle = INK;
  const last = state.log[state.log.length - 1];
  if (last) ctx.fillText(last.text, 16, 699);
  ctx.textAlign = 'right';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Click hero → blue tile → strike · Tab next hero · E end turn · Esc cancel · M mute',
    VIEW_W - 16, 699);
}

export function drawTitleScreen(ctx, view) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(16,14,20,0.55)');
  grad.addColorStop(0.55, 'rgba(16,14,20,0.78)');
  grad.addColorStop(1, 'rgba(10,9,14,0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('A  T U R N - B A S E D   T A C T I C S   B A T T L E', VIEW_W / 2, 74);
  ctx.font = '900 92px Georgia, serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,8,6,0.85)';
  ctx.strokeText('BANNER OF ASHES', VIEW_W / 2, 140);
  ctx.fillStyle = '#f5eedd';
  ctx.fillText('BANNER OF ASHES', VIEW_W / 2, 140);
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillStyle = '#e8d9b8';
  ctx.fillText('Five heroes. One bridge. The raiders are already burning the far bank.', VIEW_W / 2, 196);
  // The squad, lined up large.
  const heroes = view.state.units.filter((u) => u.side === 'player');
  heroes.forEach((hero, i) => {
    const cx = VIEW_W / 2 + (i - 2) * 150;
    ctx.save();
    ctx.translate(cx, 330);
    ctx.scale(1.9, 1.9);
    ctx.translate(-cx, -330);
    drawUnitSprite(ctx, { ...hero, facing: 1 }, cx, 330, Math.sin(view.time * 2 + i) * 2);
    ctx.restore();
    ctx.font = '900 19px Georgia, serif';
    ctx.fillStyle = INK;
    ctx.fillText(hero.name, cx, 408);
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = '#7fd4e8';
    ctx.fillText(classOf(hero).name, cx, 430);
  });
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText('Click a hero — blue tiles are the move, red tiles the reach of their weapon.', VIEW_W / 2, 468);
  ctx.fillText('Check the damage forecast, mind the forest cover, flank for bonus damage.', VIEW_W / 2, 492);
  button(ctx, START_BTN, '⚔  TO BATTLE', { primary: true, hover: hovered(view, START_BTN), fontSize: 27 });
  button(ctx, HOW_BTN, view.showHow ? 'HIDE FIELD MANUAL' : 'FIELD MANUAL',
    { hover: hovered(view, HOW_BTN), fontSize: 17 });
  if (view.showHow) {
    panelBox(ctx, 290, 96, 700, 392, 'rgba(20,22,30,0.97)');
    ctx.textAlign = 'left';
    ctx.font = '900 26px Georgia, serif';
    ctx.fillStyle = GOLD;
    ctx.fillText('Field manual', 330, 132);
    ctx.font = '600 16.5px system-ui, sans-serif';
    ctx.fillStyle = INK;
    const lines = [
      'Each turn every hero acts once: move, then attack, heal,',
      'use an ability, or wait. Then the enemy phase begins.',
      '',
      '• Forest: +2 DEF and 18% cover, but costs 2 movement.',
      '• Hill: +12% aim and +1 range for bows and magic.',
      '• Banner fort: +2 DEF, heals 4 HP each turn.',
      '• Flanking (an ally beside the foe): +2 dmg, +12% hit.',
      '• Defenders counterattack if you end in their range —',
      '   the forecast always warns you first. Archers cannot',
      '   shoot point-blank; keep them at range 2-3.',
      '• Abilities recharge over a few turns: Bulwark, Volley,',
      '   Ember Blast, Radiance, Piercing Charge.',
      '',
      'Win by routing every foe. In Chapter II you may also',
      'seize the banner fort and hold it through an enemy phase.',
      'Keys: Tab next hero · E end turn · Esc cancel · M mute.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 330, 168 + i * 20.5));
  }
}

export function drawEndScreen(ctx, view) {
  const { state } = view;
  const victory = state.phase === 'victory';
  ctx.fillStyle = 'rgba(12,11,16,0.72)';
  ctx.fillRect(0, 58, VIEW_W, VIEW_H - 58);
  panelBox(ctx, 340, 108, 600, 500, 'rgba(22,24,32,0.98)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 64px Georgia, serif';
  ctx.fillStyle = victory ? GOLD : '#ff6a55';
  ctx.fillText(victory ? 'VICTORY' : 'DEFEAT', VIEW_W / 2, 168);
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillStyle = '#e8d9b8';
  ctx.fillText(victory
    ? (state.seized ? 'The banner fort is held. The gate is ours.'
      : `${state.map.name} is cleared. The Banner still flies.`)
    : 'The Banner falls in the ash... but songs remember the stand.', VIEW_W / 2, 212);
  const { score, rank, survivors } = battleScore(state);
  if (victory) {
    ctx.font = '900 92px Georgia, serif';
    ctx.fillStyle = rank === 'S' ? '#ffd970' : INK;
    ctx.fillText(rank, VIEW_W / 2, 292);
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText('BATTLE RANK', VIEW_W / 2, 344);
  }
  const rows = [
    ['Turns taken', `${state.turn}`],
    ['Foes routed', `${state.stats.kills}`],
    ['Heroes standing', `${survivors} / 5`],
    ['Damage dealt', `${state.stats.damageDealt}`],
    ['Score', `${score}`],
  ];
  ctx.font = '700 18px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = 386 + i * 30;
    ctx.textAlign = 'left'; ctx.fillStyle = DIM;
    ctx.fillText(label, 470, y);
    ctx.textAlign = 'right'; ctx.fillStyle = INK;
    ctx.fillText(value, 810, y);
  });
  ctx.textAlign = 'center';
  if (victory && state.mapIndex === 0) {
    button(ctx, NEXT_BTN, 'CHAPTER II: GATE OF CINDERS ▸',
      { primary: true, hover: hovered(view, NEXT_BTN), fontSize: 21 });
  } else {
    button(ctx, AGAIN_BTN, victory ? '⚔  PLAY AGAIN' : '↻  TRY AGAIN',
      { primary: true, hover: hovered(view, AGAIN_BTN), fontSize: 23 });
  }
}

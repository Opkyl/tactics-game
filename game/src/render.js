// Painting the battlefield: pre-rendered autumn terrain (pine forest, river and bridge,
// hills, roads, stone walls, the banner fort), translucent move/attack overlays that
// never hide the board, the soldiers with HP bars and nameplates, and all the theatre —
// projectiles, sparks, floating damage and the phase banner. HUD panels live in hud.js.
import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W, tileCenter, tileRect } from './layout.js';
import { isAlive, hpFraction } from './units.js';
import { drawUnitSprite } from './sprites.js';
import { drawBottomBar, drawEndScreen, drawPanel, drawTitleScreen, drawTopBar } from './hud.js';

const hash = (x, y, salt = 0) => {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

let terrainCache = null;
function prerenderTerrain(state) {
  if (terrainCache?.mapIndex === state.mapIndex) return terrainCache.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = COLS * TILE; canvas.height = ROWS * TILE;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.grid[y][x], x, y);
  }
  ctx.strokeStyle = 'rgba(30,26,14,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath(); ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, ROWS * TILE); ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath(); ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(COLS * TILE, y * TILE + 0.5); ctx.stroke();
  }
  terrainCache = { mapIndex: state.mapIndex, canvas };
  return canvas;
}

function drawTerrainTile(ctx, ch, tx, ty) {
  const x = tx * TILE, y = ty * TILE, cx = x + TILE / 2, cy = y + TILE / 2;
  const alt = (tx + ty) % 2 === 0;
  // Autumn meadow base under everything except water and wall.
  const grad = ctx.createLinearGradient(x, y, x, y + TILE);
  grad.addColorStop(0, alt ? '#8a9a4a' : '#7d8f42');
  grad.addColorStop(1, alt ? '#75863c' : '#6b7d36');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, TILE, TILE);
  for (let i = 0; i < 9; i++) {
    const sx = x + 5 + hash(tx, ty, i) * (TILE - 10);
    const sy = y + 5 + hash(ty, tx, i + 20) * (TILE - 10);
    ctx.fillStyle = i % 3 ? 'rgba(52,66,24,0.65)' : 'rgba(214,170,80,0.7)';
    ctx.fillRect(sx, sy, 4, 2.5);
  }
  if (ch === '=') {
    ctx.fillStyle = '#b08d57';
    ctx.fillRect(x, y + 10, TILE, TILE - 20);
    ctx.fillStyle = 'rgba(122,90,52,0.8)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(x + 8 + hash(tx, ty, i + 40) * 52, y + 16 + hash(ty, tx, i + 50) * 36,
        4 + hash(tx, ty, i) * 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,64,34,0.55)';
    ctx.fillRect(x, y + 10, TILE, 3); ctx.fillRect(x, y + TILE - 13, TILE, 3);
  } else if (ch === 'F') {
    ctx.fillStyle = 'rgba(38,58,30,0.55)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 30, 24, 0, 0, Math.PI * 2); ctx.fill();
    const trees = [[-16, 8, 1], [14, 4, 1.15], [-2, -10, 0.9], [18, 16, 0.8], [-20, -6, 0.75]];
    trees.forEach(([dx, dy, s], i) => {
      const px = cx + dx, py = cy + dy;
      const autumn = hash(tx + i, ty, 7) > 0.62;
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(px - 2.5 * s, py + 8 * s, 5 * s, 9 * s);
      const layers = autumn ? ['#b35a24', '#c96f2a', '#dd8a35'] : ['#2c5a34', '#35703f', '#41854b'];
      layers.forEach((color, layer) => {
        const w = (17 - layer * 4) * s, top = py - (26 - layer * 9) * s, base = py + (12 - layer * 8) * s;
        ctx.beginPath();
        ctx.moveTo(px - w, base); ctx.lineTo(px, top); ctx.lineTo(px + w, base);
        ctx.closePath(); ctx.fillStyle = color; ctx.fill();
      });
    });
  } else if (ch === 'H') {
    const mound = ctx.createRadialGradient(cx, cy - 6, 6, cx, cy, 36);
    mound.addColorStop(0, '#c2a468'); mound.addColorStop(0.65, '#a8894f'); mound.addColorStop(1, 'rgba(140,116,64,0)');
    ctx.fillStyle = mound;
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 33, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(96,74,38,0.65)'; ctx.lineWidth = 2;
    for (const r of [24, 16, 8]) {
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, r, r * 0.72, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    }
    ctx.fillStyle = '#8d8578';
    ctx.beginPath(); ctx.ellipse(cx + 14, cy + 12, 7, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx - 16, cy + 14, 5, 4, -0.3, 0, Math.PI * 2); ctx.fill();
    // Height chevrons: this tile shoots further.
    ctx.strokeStyle = 'rgba(255,240,200,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 12); ctx.lineTo(cx, cy - 19); ctx.lineTo(cx + 8, cy - 12);
    ctx.stroke();
  } else if (ch === 'W') {
    const water = ctx.createLinearGradient(x, y, x + TILE, y + TILE);
    water.addColorStop(0, '#2a6b8a'); water.addColorStop(0.5, '#1f5a7a'); water.addColorStop(1, '#174a68');
    ctx.fillStyle = water;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = 'rgba(190,220,235,0.35)';
    for (let i = 0; i < 4; i++) {
      const wy = y + 10 + i * 15 + hash(tx, ty, i) * 6;
      ctx.fillRect(x + 6 + hash(ty, tx, i) * 26, wy, 16 + hash(tx, ty, i + 9) * 14, 2.5);
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#1f5a7a';
    ctx.fillRect(x, y, TILE, TILE);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#9a7448' : '#a87f52';
      ctx.fillRect(x + 2, y + 4 + i * 13, TILE - 4, 11);
      ctx.fillStyle = 'rgba(70,48,24,0.8)';
      ctx.fillRect(x + 6, y + 8 + i * 13, 3, 3);
      ctx.fillRect(x + TILE - 9, y + 8 + i * 13, 3, 3);
    }
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(x, y, TILE, 5); ctx.fillRect(x, y + TILE - 5, TILE, 5);
  } else if (ch === '#') {
    ctx.fillStyle = '#5c5f6b';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#767b8a';
    for (let row = 0; row < 4; row++) {
      const offset = row % 2 ? 17 : 0;
      for (let col = -1; col < 3; col++) {
        ctx.fillRect(x + col * 34 + offset + 2, y + 6 + row * 16, 30, 13);
      }
    }
    ctx.fillStyle = '#494d59';
    ctx.fillRect(x, y, TILE, 7);
    ctx.fillStyle = '#83899c';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i * 23, y - 1, 14, 9);
    ctx.fillStyle = 'rgba(30,32,40,0.5)';
    ctx.fillRect(x, y + TILE - 8, TILE, 8);
  } else if (ch === 'T') {
    ctx.fillStyle = '#9a8f78';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 30, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6f6450'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 29, 23, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 19, 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(cx - 2, cy - 34, 4, 48);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(cx, cy - 36, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAnimatedWater(ctx, state, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(205,232,245,0.55)';
  ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (state.grid[y][x] !== 'W') continue;
      const r = tileRect(x, y);
      for (let i = 0; i < 2; i++) {
        const wy = r.y + 16 + i * 30 + Math.sin(time * 1.6 + x + y * 2 + i * 2) * 3;
        const wx = r.x + 10 + ((time * 14 + hash(x, y, i) * 30) % 26);
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 15, wy); ctx.stroke();
      }
    }
  }
  // The banner fort flag waves.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (state.grid[y][x] !== 'T') continue;
      const c = tileCenter(x, y);
      const wave = Math.sin(time * 5) * 3;
      ctx.beginPath();
      ctx.moveTo(c.x + 2, c.y - 34);
      ctx.quadraticCurveTo(c.x + 16, c.y - 36 + wave, c.x + 27, c.y - 30 + wave);
      ctx.quadraticCurveTo(c.x + 16, c.y - 25 + wave, c.x + 2, c.y - 21);
      ctx.closePath();
      ctx.fillStyle = '#17708a'; ctx.fill();
      ctx.beginPath(); ctx.arc(c.x + 12, c.y - 28 + wave * 0.6, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#f2c14e'; ctx.fill();
    }
  }
  ctx.restore();
}

function overlayTile(ctx, x, y, fill, stroke) {
  const r = tileRect(x, y);
  ctx.fillStyle = fill;
  ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  if (stroke) {
    ctx.strokeStyle = stroke; ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
  }
}

function drawOverlays(ctx, view) {
  const { ui, time } = view;
  if (ui.threat) {
    for (const k of ui.threat) {
      const [x, y] = k.split(',').map(Number);
      overlayTile(ctx, x, y, 'rgba(235,60,38,0.42)', 'rgba(255,120,90,0.35)');
    }
  }
  if (ui.reachable) {
    for (const node of ui.reachable.values()) {
      overlayTile(ctx, node.x, node.y, 'rgba(64,146,255,0.42)', 'rgba(170,214,255,0.75)');
    }
  }
  if (ui.abilityTiles) {
    for (const k of ui.abilityTiles) {
      const [x, y] = k.split(',').map(Number);
      overlayTile(ctx, x, y, 'rgba(255,150,40,0.40)', 'rgba(255,205,120,0.9)');
    }
  }
  if (ui.pathPreview?.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([1, 11]);
    ctx.beginPath();
    ui.pathPreview.forEach((t, i) => {
      const c = tileCenter(t.x, t.y);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.restore();
  }
  if (ui.forecastFrom) {
    const r = tileRect(ui.forecastFrom.x, ui.forecastFrom.y);
    ctx.save();
    ctx.strokeStyle = '#ffd970'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    ctx.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    ctx.restore();
  }
  if (ui.targetIds) {
    const pulse = 3 + Math.sin(time * 6) * 2;
    for (const unit of view.state.units) {
      if (!ui.targetIds.has(unit.id) || !isAlive(unit)) continue;
      const c = tileCenter(unit.x, unit.y);
      ctx.strokeStyle = unit.side === 'enemy' ? '#ff5040' : '#5ee08a';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(c.x, c.y - 4, 27 + pulse, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (ui.hoverTile) {
    const r = tileRect(ui.hoverTile.x, ui.hoverTile.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
    ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
  }
  if (ui.cursor) {
    const r = tileRect(ui.cursor.x, ui.cursor.y);
    ctx.save();
    ctx.strokeStyle = '#ffd970'; ctx.lineWidth = 3; ctx.setLineDash([9, 6]);
    ctx.strokeRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10);
    ctx.restore();
  }
}

function drawUnits(ctx, view) {
  const { state, ui, time } = view;
  const sorted = [...state.units].filter(isAlive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const c = tileCenter(unit.x, unit.y);
    const drawX = ui.animPos?.get(unit.id)?.x ?? c.x;
    const drawY = ui.animPos?.get(unit.id)?.y ?? c.y;
    const bob = Math.sin(time * 2.4 + unit.id * 1.7) * 1.4;
    if (unit.id === ui.selectedId || unit.id === ui.activeId) {
      ctx.save();
      ctx.strokeStyle = '#ffd970'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 27, 10, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,217,112,0.45)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 32, 12.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    if (unit.acted && state.phase === 'player' && unit.side === 'player') ctx.globalAlpha = 0.52;
    if (unit.acted && state.phase === 'enemy' && unit.side === 'enemy') ctx.globalAlpha = 0.52;
    drawUnitSprite(ctx, unit, drawX, drawY + 2, bob);
    ctx.restore();
    if (unit.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.75, unit.flash * 2.2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(drawX, drawY - 8, 24, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // HP bar with the number inside, readable even on the shrunk contact sheet.
    const barW = 48, barX = drawX - barW / 2, barY = drawY - 54;
    ctx.fillStyle = 'rgba(12,12,16,0.82)';
    ctx.beginPath(); ctx.roundRect(barX - 1.5, barY - 1.5, barW + 3, 13, 4); ctx.fill();
    const frac = hpFraction(unit);
    ctx.fillStyle = frac > 0.55 ? '#57c84e' : frac > 0.28 ? '#e8a83a' : '#e84a3a';
    if (frac > 0) {
      ctx.beginPath(); ctx.roundRect(barX, barY, Math.max(5, barW * frac), 10, 3); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${unit.hp}/${unit.maxHp}`, drawX, barY + 5.5);
    // Nameplate.
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    const label = unit.name;
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = unit.side === 'player' ? 'rgba(10,52,68,0.85)' : 'rgba(74,24,16,0.85)';
    ctx.beginPath(); ctx.roundRect(drawX - w / 2, drawY + 22, w, 16, 5); ctx.fill();
    ctx.fillStyle = '#f5eedd';
    ctx.fillText(label, drawX, drawY + 30.5);
    if (unit.acted && ((state.phase === 'player' && unit.side === 'player') ||
        (state.phase === 'enemy' && unit.side === 'enemy'))) {
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath(); ctx.arc(drawX + 26, drawY - 44, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#cfd6df'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(drawX + 21.5, drawY - 44); ctx.lineTo(drawX + 25, drawY - 40.5);
      ctx.lineTo(drawX + 30.5, drawY - 48); ctx.stroke();
    }
    if (unit.guard > 0 || unit.rally > 0) {
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = unit.guard > 0 ? '#8fd0ff' : '#ffb03a';
      ctx.fillText(unit.guard > 0 ? 'GUARD' : '+ATK', drawX, drawY - 62);
    }
  }
}

function drawFx(ctx, view) {
  const { fx } = view;
  for (const p of fx.ambient) {
    ctx.fillStyle = p.ember ? 'rgba(255,150,60,0.75)' : 'rgba(220,170,80,0.55)';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.ember ? 2 : 2.8, 0, Math.PI * 2); ctx.fill();
  }
  for (const proj of fx.projectiles) {
    const t = Math.min(1, proj.t);
    const x = proj.from.x + (proj.to.x - proj.from.x) * t;
    const y = proj.from.y + (proj.to.y - proj.from.y) * t - Math.sin(t * Math.PI) * 46;
    if (proj.kind === 'arrow') {
      const angle = Math.atan2(proj.to.y - proj.from.y - Math.cos(t * Math.PI) * 46,
        proj.to.x - proj.from.x);
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -4); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 20);
      glow.addColorStop(0, 'rgba(255,230,160,1)');
      glow.addColorStop(0.45, 'rgba(255,130,40,0.9)');
      glow.addColorStop(1, 'rgba(200,50,20,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const p of fx.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const f of fx.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `900 ${f.big ? 34 : 25}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(16,12,8,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  if (fx.banner) {
    const k = 1 - fx.banner.life / fx.banner.maxLife;
    const slide = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5 + 0.2);
    const y = 188;
    ctx.save();
    ctx.globalAlpha = Math.min(1, slide + 0.15);
    ctx.fillStyle = 'rgba(14,14,20,0.78)';
    ctx.fillRect(0, y - 46, VIEW_W, 92);
    ctx.fillStyle = fx.banner.color;
    ctx.fillRect(0, y - 46, VIEW_W, 4);
    ctx.fillRect(0, y + 42, VIEW_W, 4);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 46px Georgia, serif';
    ctx.fillStyle = '#f5eedd';
    ctx.fillText(fx.banner.text, VIEW_W / 2, y - 8);
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillStyle = fx.banner.color;
    ctx.fillText(fx.banner.sub, VIEW_W / 2, y + 26);
    ctx.restore();
  }
}

/** Paint one frame of whatever screen the view is on. */
export function drawScene(ctx, view) {
  const { state, fx } = view;
  ctx.fillStyle = '#191510';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  if (fx.shake > 0) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  }
  if (view.screen === 'title') {
    ctx.drawImage(prerenderTerrain(state), 0, 0, VIEW_W, VIEW_H);
  } else {
    ctx.drawImage(prerenderTerrain(state), BOARD_X, BOARD_Y);
  }
  if (view.screen !== 'title') {
    drawAnimatedWater(ctx, state, view.time);
    ctx.strokeStyle = '#0d0b08'; ctx.lineWidth = 3;
    ctx.strokeRect(BOARD_X - 1.5, BOARD_Y - 1.5, COLS * TILE + 3, ROWS * TILE + 3);
  }
  if (view.screen === 'battle' || view.screen === 'end') drawOverlays(ctx, view);
  if (view.screen !== 'title') drawUnits(ctx, view);
  drawFx(ctx, view);
  ctx.restore();
  if (view.screen === 'title') {
    drawTitleScreen(ctx, view);
    return;
  }
  drawTopBar(ctx, view);
  drawPanel(ctx, view);
  drawBottomBar(ctx, view);
  if (view.screen === 'end') drawEndScreen(ctx, view);
}

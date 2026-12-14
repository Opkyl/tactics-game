// Hand-drawn vector soldiers, one silhouette per class so the field reads at a glance
// even shrunk: plumed knight with tower shield, hooded archer, pointed-hat mage, white
// cleric, lancer on horseback, axe brigand, crossbow cutthroat, horned hexer, hulking
// brute and the banner-backed Ash Captain. Teal-and-gold for the Banner, rust for foes.
const PALETTES = {
  player: { main: '#17708a', dark: '#0d4256', trim: '#f2c14e', cloth: '#e8dcc0' },
  enemy: { main: '#a83a26', dark: '#5e2015', trim: '#2b2b33', cloth: '#8a7a63' },
};
const SKIN = '#e8b98a';

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke();
}
function blade(ctx, x, y, angle, length, width = 4) {
  const tipX = x + Math.cos(angle) * length, tipY = y + Math.sin(angle) * length;
  limb(ctx, x, y, tipX, tipY, width, '#dfe6ee');
  limb(ctx, x, y, tipX, tipY, width * 0.45, '#ffffff');
  limb(ctx, x - Math.sin(angle) * 6, y + Math.cos(angle) * 6,
    x + Math.sin(angle) * 6, y - Math.cos(angle) * 6, 3.5, '#8a6a2f');
}

/** Draw one unit centred at (cx, cy); `bob` is a small idle bounce in pixels. */
export function drawUnitSprite(ctx, unit, cx, cy, bob = 0) {
  const p = PALETTES[unit.side];
  const big = unit.cls === 'brute' ? 1.22 : unit.cls === 'captain' ? 1.1 : 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(unit.facing * big, big);
  // Ground shadow.
  ctx.beginPath(); ctx.ellipse(0, 26, 19, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,16,8,0.35)'; ctx.fill();

  if (unit.cls === 'lancer') {
    // Horse: body, neck and head, four legs, tail, saddle cloth.
    poly(ctx, [[-20, 8], [-24, 22], [-18, 22], [-14, 12]], '#4a3220');
    limb(ctx, -13, 12, -15, 25, 5, '#5a3d24'); limb(ctx, 12, 12, 15, 25, 5, '#5a3d24');
    limb(ctx, -7, 13, -6, 25, 5, '#6b4a2c'); limb(ctx, 17, 12, 20, 24, 5, '#6b4a2c');
    ctx.beginPath(); ctx.ellipse(0, 6, 21, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a5636'; ctx.fill();
    poly(ctx, [[13, 2], [24, -10], [29, -6], [20, 8]], '#7a5636');
    poly(ctx, [[23, -11], [32, -7], [30, -2], [22, -4]], '#8a6540');
    poly(ctx, [[15, -2], [20, -13], [23, -11], [19, 1]], '#3d2a18'); // mane
    circle(ctx, 26, -6, 1.8, '#191410');
    poly(ctx, [[-9, -1], [7, -1], [5, 11], [-7, 11]], p.main);
    poly(ctx, [[-9, -1], [7, -1], [6, 3], [-8, 3]], p.trim);
    // Rider.
    limb(ctx, -2, -2, -4, 10, 6, p.dark);
    poly(ctx, [[-7, -20], [5, -20], [7, -2], [-6, -2]], p.main);
    circle(ctx, -1, -25, 7, SKIN);
    poly(ctx, [[-8, -27], [6, -27], [3, -34], [-5, -34]], '#c8ccd4'); // helm
    poly(ctx, [[-5, -34], [3, -34], [1, -29], [-3, -29]], p.trim);
    limb(ctx, 3, -16, 13, -10, 5.5, p.main);
    limb(ctx, 10, -26, 34, 2, 4, '#a8845a'); // lance
    poly(ctx, [[34, 2], [26, 0], [28, 7]], '#dfe6ee');
    poly(ctx, [[13, -22], [24, -19], [13, -15]], p.trim); // pennant
    ctx.restore();
    return;
  }

  // Shared humanoid frame: boots, legs, torso, head.
  const robe = unit.cls === 'mage' || unit.cls === 'cleric' || unit.cls === 'hexer';
  if (robe) {
    poly(ctx, [[-9, -14], [9, -14], [14, 25], [-14, 25]],
      unit.cls === 'cleric' ? '#f0e6cf' : p.main);
    poly(ctx, [[-9, -14], [9, -14], [10, -6], [-10, -6]], p.trim);
  } else {
    limb(ctx, -5, 6, -7, 24, 7, p.dark);
    limb(ctx, 5, 6, 8, 24, 7, p.dark);
    poly(ctx, [[-11, 24], [-3, 24], [-3, 27], [-12, 27]], '#33241a');
    poly(ctx, [[4, 24], [12, 24], [13, 27], [4, 27]], '#33241a');
    const shoulder = unit.cls === 'brute' ? 15 : 11;
    poly(ctx, [[-shoulder, -16], [shoulder, -16], [9, 9], [-9, 9]],
      unit.cls === 'brute' ? '#7a5a40' : p.main);
    poly(ctx, [[-shoulder, -16], [shoulder, -16], [shoulder - 2, -10], [-shoulder + 2, -10]], p.dark);
    poly(ctx, [[-9, 4], [9, 4], [9, 9], [-9, 9]], '#4a3220'); // belt
    circle(ctx, 0, 6.5, 2.6, p.trim);
  }
  circle(ctx, 0, -22, 7.5, SKIN);
  // Eyes.
  circle(ctx, 2.6, -22, 1.1, '#241a12');

  switch (unit.cls) {
    case 'knight': {
      poly(ctx, [[-8, -24], [8, -24], [7, -32], [-7, -32]], '#c8ccd4'); // helm
      poly(ctx, [[-2, -32], [3, -32], [9, -40], [4, -41], [-1, -35]], '#d94f30'); // plume
      limb(ctx, -9, -12, -15, -2, 6, p.main);
      // Tower shield with a gold sun.
      poly(ctx, [[10, -18], [24, -18], [24, 6], [17, 14], [10, 6]], '#9fb4c4');
      poly(ctx, [[12, -16], [22, -16], [22, 5], [17, 11], [12, 5]], p.main);
      circle(ctx, 17, -6, 4.5, p.trim);
      limb(ctx, -12, -6, -19, -16, 6, p.main);
      blade(ctx, -19, -16, -2.2, 24);
      break;
    }
    case 'archer': {
      poly(ctx, [[-9, -18], [9, -18], [5, -33], [-4, -35]], '#3f6b35'); // hood
      poly(ctx, [[-9, -18], [9, -18], [7, -13], [-7, -13]], '#2f5228');
      limb(ctx, 8, -12, 17, -8, 5.5, '#3f6b35');
      limb(ctx, -8, -12, -14, -4, 5.5, '#3f6b35');
      // Longbow: curved stave and string, arrow nocked.
      ctx.beginPath(); ctx.arc(15, -8, 19, -1.25, 1.25);
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#7a4a22'; ctx.stroke();
      limb(ctx, 20.5, -25.5, 20.5, 9.5, 1.4, '#e8e2d0');
      limb(ctx, 6, -8, 26, -8, 2, '#c9a86a');
      poly(ctx, [[26, -8], [21, -11], [21, -5]], '#dfe6ee');
      poly(ctx, [[-13, -14], [-8, -16], [-6, -2], [-11, 0]], '#6b4a2c'); // quiver
      break;
    }
    case 'mage': {
      poly(ctx, [[-11, -26], [11, -26], [2, -50]], '#4a2d6b'); // tall hat
      poly(ctx, [[-11, -26], [11, -26], [8, -21], [-8, -21]], '#f2c14e');
      circle(ctx, 2, -50, 3, '#f2c14e');
      limb(ctx, 8, -12, 16, -18, 5.5, p.main);
      limb(ctx, 17, 22, 17, -26, 3.5, '#6b4a2c'); // staff
      const glow = ctx.createRadialGradient(17, -30, 1, 17, -30, 11);
      glow.addColorStop(0, 'rgba(255,214,120,0.95)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      circle(ctx, 17, -30, 11, glow);
      circle(ctx, 17, -30, 5, '#ffb03a');
      break;
    }
    case 'cleric': {
      poly(ctx, [[-8, -27], [8, -27], [8, -23], [-8, -23]], '#f2c14e'); // circlet
      circle(ctx, 0, -25, 2.4, '#7fd4c1');
      limb(ctx, 8, -12, 15, -16, 5.5, '#f0e6cf');
      limb(ctx, 16, 22, 16, -24, 3.5, '#8a6a2f');
      circle(ctx, 16, -29, 6, '#ffd970'); // sun disc
      circle(ctx, 16, -29, 3, '#fff3c4');
      limb(ctx, -8, -12, -13, -2, 5.5, '#f0e6cf');
      break;
    }
    case 'brigand': {
      poly(ctx, [[-8, -26], [8, -26], [8, -21], [-8, -21]], '#8c2f1d'); // bandana
      poly(ctx, [[-8, -24], [-14, -16], [-9, -15]], '#8c2f1d');
      limb(ctx, 9, -13, 17, -20, 6.5, SKIN);
      limb(ctx, 17, -20, 24, -34, 4, '#6b4a2c'); // axe haft
      poly(ctx, [[24, -36], [34, -30], [31, -19], [23, -24]], '#c8ccd4');
      limb(ctx, -9, -12, -15, -3, 6.5, SKIN);
      break;
    }
    case 'cutthroat': {
      poly(ctx, [[-9, -18], [9, -18], [6, -33], [-5, -34]], '#33333d'); // dark hood
      poly(ctx, [[-7, -20], [8, -20], [8, -16], [-7, -16]], '#1d1d24'); // mask
      limb(ctx, 7, -11, 15, -9, 5.5, '#33333d');
      limb(ctx, -7, -11, -12, -5, 5.5, '#33333d');
      limb(ctx, 4, -9, 26, -9, 4.5, '#6b4a2c'); // crossbow stock
      limb(ctx, 22, -19, 22, 1, 3.5, '#4a3220'); // bow arms
      limb(ctx, 22, -19, 12, -9, 1.3, '#e8e2d0');
      limb(ctx, 22, 1, 12, -9, 1.3, '#e8e2d0');
      break;
    }
    case 'hexer': {
      poly(ctx, [[-9, -18], [9, -18], [6, -32], [-6, -32]], '#3a2430'); // hood
      poly(ctx, [[-7, -30], [-15, -40], [-4, -34]], '#d8cfc0'); // horns
      poly(ctx, [[7, -30], [15, -40], [4, -34]], '#d8cfc0');
      limb(ctx, 8, -12, 16, -18, 5.5, p.main);
      limb(ctx, 17, 22, 17, -24, 3.5, '#33241a');
      const glow = ctx.createRadialGradient(17, -29, 1, 17, -29, 12);
      glow.addColorStop(0, 'rgba(255,160,80,0.95)');
      glow.addColorStop(1, 'rgba(200,40,20,0)');
      circle(ctx, 17, -29, 12, glow);
      circle(ctx, 17, -29, 5, '#ff7a2a');
      break;
    }
    case 'brute': {
      poly(ctx, [[-8, -27], [8, -27], [6, -21], [-6, -21]], '#2b2b33'); // iron cap
      limb(ctx, 13, -13, 21, -22, 8, SKIN);
      limb(ctx, 21, -22, 27, -38, 6, '#5a3d24'); // club
      circle(ctx, 28, -40, 6.5, '#6b4a2c');
      limb(ctx, -13, -13, -19, -2, 8, SKIN);
      poly(ctx, [[-15, -16], [-6, -18], [-7, -11], [-14, -10]], '#8a8f99'); // pauldron
      poly(ctx, [[6, -18], [15, -16], [14, -10], [7, -11]], '#8a8f99');
      break;
    }
    case 'captain': {
      poly(ctx, [[-13, -16], [-20, 24], [-6, 24], [-7, -14]], '#4a1620'); // cape
      limb(ctx, -10, -14, -10, -46, 3, '#33241a'); // back banner pole
      poly(ctx, [[-10, -46], [8, -42], [-10, -34]], '#a83a26');
      circle(ctx, -3, -40, 3.2, '#f2c14e');
      poly(ctx, [[-8, -24], [8, -24], [7, -33], [-7, -33]], '#3a3f4a'); // dark helm
      poly(ctx, [[-7, -31], [-16, -40], [-5, -35]], '#d8cfc0');
      poly(ctx, [[7, -31], [16, -40], [5, -35]], '#d8cfc0');
      limb(ctx, 10, -12, 17, -18, 6, p.main);
      blade(ctx, 17, -18, -0.7, 26, 4.5);
      poly(ctx, [[-16, -14], [-7, -16], [-8, -9], [-15, -8]], '#3a3f4a');
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

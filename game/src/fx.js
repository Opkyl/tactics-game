// Battlefield theatre: drifting embers and leaves, hit sparks, floating damage numbers,
// arcing projectiles, screen shake and the sweeping phase banner. Pure state + timers;
// render.js draws whatever is alive here.
export function createFx() {
  return {
    particles: [], floaters: [], projectiles: [],
    banner: null, shake: 0, time: 0,
    ambient: Array.from({ length: 42 }, (_, i) => ({
      x: (i * 173) % 1280, y: (i * 97) % 720,
      speed: 6 + (i % 5) * 3, sway: (i % 7) * 0.9, ember: i % 3 === 0,
    })),
  };
}
export function updateFx(fx, dt) {
  fx.time += dt;
  fx.shake = Math.max(0, fx.shake - dt * 26);
  for (const p of fx.ambient) {
    p.y += p.speed * dt;
    p.x += Math.sin(fx.time * 0.7 + p.sway) * 9 * dt - 4 * dt;
    if (p.y > 730) { p.y = -8; p.x = (p.x + 389) % 1280; }
    if (p.x < -8) p.x = 1288;
  }
  fx.particles = fx.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of fx.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt;
  }
  fx.floaters = fx.floaters.filter((f) => (f.life -= dt) > 0);
  for (const f of fx.floaters) f.y -= 34 * dt;
  fx.projectiles = fx.projectiles.filter((p) => (p.t += dt / p.dur) < 1.15);
  if (fx.banner && (fx.banner.life -= dt) <= 0) fx.banner = null;
}
export function burst(fx, x, y, color, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + fx.time;
    const v = speed * (0.4 + ((i * 37) % 10) / 14);
    fx.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      gravity: 260, life: 0.45 + (i % 5) * 0.07, maxLife: 0.8, color, size: 2.5 + (i % 3) });
  }
}
export function floater(fx, x, y, text, color, big = false) {
  fx.floaters.push({ x, y, text, color, life: 1.25, big });
}
export function projectile(fx, from, to, kind) {
  fx.projectiles.push({ from, to, kind, t: 0, dur: kind === 'magic' ? 0.42 : 0.34 });
}
export function showBanner(fx, text, sub, color) {
  fx.banner = { text, sub, color, life: 1.6, maxLife: 1.6 };
}

// Boot and the one loop: Banner of Ashes, a turn-based tactics battle on a 1280x720
// canvas that letterboxes to any window. ?seed=N fixes every combat roll; ?shot=cover|
// enemy|title|victory stages that scene, paints it twice and sets window.__shotReady.
import { VIEW_H, VIEW_W } from './layout.js';
import { createController } from './controller.js';
import { attachInput } from './input.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const controller = createController(seed);
window.__game = controller;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shot) {
  stageShot(shot, controller);
  let painted = 0;
  const paint = () => {
    controller.update(1 / 60);
    drawScene(ctx, controller.view());
    painted++;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  attachInput(canvas, controller);
  status.textContent = 'Banner of Ashes. Press Enter or click To Battle to start.';
  let last = performance.now();
  let lastLog = '';
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    controller.update(dt);
    drawScene(ctx, controller.view());
    const log = controller.state.log[controller.state.log.length - 1]?.text ?? '';
    if (log !== lastLog) {
      lastLog = log;
      status.textContent = log;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

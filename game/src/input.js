// Pointer and keyboard plumbing: converts browser events into canvas coordinates
// (the canvas letterboxes to fit the window) and forwards them to the controller.
// Touch taps arrive as pointer events, so the game plays on a tablet too.
import { VIEW_H, VIEW_W } from './layout.js';

export function attachInput(canvas, controller) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvas(event);
    controller.hover(p.x, p.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const p = toCanvas(event);
    controller.hover(p.x, p.y);
    controller.click(p.x, p.y);
  });
  window.addEventListener('keydown', (event) => {
    if (['Space', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
      .includes(event.code)) event.preventDefault();
    if (!event.repeat) controller.key(event.code);
  });
}

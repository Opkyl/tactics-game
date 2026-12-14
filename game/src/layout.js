// Screen geometry for the 1280x720 canvas: the 12x9 battlefield on the left, the command
// panel on the right, and every clickable rectangle, shared by the renderer and the input
// handler so what is drawn is exactly what can be clicked.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;
export const BOARD_X = 12;
export const BOARD_Y = 64;
export const PANEL_X = 844;
export const PANEL_W = 424;

export const tileRect = (x, y) => ({
  x: BOARD_X + x * TILE, y: BOARD_Y + y * TILE, w: TILE, h: TILE,
});
export const tileCenter = (x, y) => ({
  x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2,
});
export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && x < COLS && y >= 0 && y < ROWS ? { x, y } : null;
}
export const inRect = (px, py, r) => px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;

// Top bar buttons (right side of the header strip).
export const END_TURN_BTN = { x: 1036, y: 10, w: 150, h: 38 };
export const MUTE_BTN = { x: 1196, y: 10, w: 36, h: 38 };
export const RESTART_BTN = { x: 1238, y: 10, w: 36, h: 38 };

// Action menu inside the command panel (Attack / Ability / Heal / Wait / Back).
export const MENU_X = PANEL_X + 18;
export const MENU_Y = 392;
export const menuRect = (i) => ({ x: MENU_X, y: MENU_Y + i * 42, w: PANEL_W - 36, h: 38 });

// Forecast confirm / cancel, under the forecast card.
export const CONFIRM_BTN = { x: PANEL_X + 18, y: 556, w: 186, h: 44 };
export const CANCEL_BTN = { x: PANEL_X + 220, y: 556, w: 186, h: 44 };

// Title and end screens.
export const START_BTN = { x: 440, y: 520, w: 400, h: 62 };
export const HOW_BTN = { x: 490, y: 596, w: 300, h: 44 };
export const NEXT_BTN = { x: 440, y: 548, w: 400, h: 58 };
export const AGAIN_BTN = { x: 440, y: 548, w: 400, h: 58 };

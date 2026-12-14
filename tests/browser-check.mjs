// Browser check + screenshots for Banner of Ashes, driving headless Chromium over the
// DevTools protocol (no dependencies): loads the game, plays it with real mouse and key
// events (start, select, move, menu, end turn, full enemy phase), asserts zero console
// errors, then captures the four staged screenshots from shots.json as JPEGs.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
const CHROME = process.env.CHROME_BIN
  ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 8941;
const DEBUG_PORT = 9341;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const rel = normalize(urlPath === '/' ? 'index.html' : urlPath.slice(1));
  try {
    const body = await readFile(join(gameDir, rel));
    res.writeHead(200, { 'content-type': types[extname(rel)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((resolve) => server.listen(PORT, resolve));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--remote-debugging-port=${DEBUG_PORT}`,
  '--user-data-dir=/tmp/tactics-chrome-profile',
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl = null;
for (let i = 0; i < 50 && !wsUrl; i++) {
  try {
    const res = await fetch(`http://localhost:${DEBUG_PORT}/json/version`);
    wsUrl = (await res.json()).webSocketDebuggerUrl;
  } catch { await sleep(200); }
}
if (!wsUrl) throw new Error('chromium debugging endpoint never came up');

const ws = new WebSocket(wsUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.exception?.description ?? 'exception');
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(msg.params.entry.text);
  }
});
function send(method, params = {}, sessionId = undefined) {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (method, params) => send(method, params, sessionId);
await S('Page.enable');
await S('Runtime.enable');
await S('Log.enable');
await S('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

async function navigate(query) {
  await S('Page.navigate', { url: `http://localhost:${PORT}/${query}` });
  await sleep(900);
}
async function evaluate(expression) {
  const msg = await S('Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true });
  if (msg.result?.exceptionDetails) {
    throw new Error(`evaluate failed: ${msg.result.exceptionDetails.exception?.description}`);
  }
  return msg.result?.result?.value;
}
async function click(x, y) {
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await S('Input.dispatchMouseEvent',
    { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent',
    { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(120);
}
async function key(code, keyName) {
  await S('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName });
  await sleep(120);
}
async function waitFor(expression, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evaluate(expression)) return true;
    await sleep(250);
  }
  return false;
}
const tile = (x, y) => [12 + x * 68 + 34, 64 + y * 68 + 34];

let passed = 0;
let failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`ok   ${name}`); }
  else { failed++; console.error(`FAIL ${name} ${extra}`); }
}

// --- Play the game with real mouse and keys ---
await navigate('?seed=20261214');
check('boots to the title screen', await evaluate('window.__game.screen') === 'title');
await click(640, 551); // TO BATTLE
await sleep(300);
check('clicking To Battle starts the battle',
  await evaluate('window.__game.screen') === 'battle');
check('first hero auto-selected with move overlay',
  await evaluate('window.__game.ui.mode') === 'selected' &&
  await evaluate('window.__game.ui.reachable.size') > 10);
check('attack reach overlay is shown',
  await evaluate('window.__game.ui.threat.size') > 10);
// Move Bram east toward the bridge: tile (6,4).
await click(...tile(6, 4));
check('moving opens the action menu',
  await waitFor("window.__game.ui.mode === 'moved'", 5000));
check('Bram actually moved', await evaluate(
  "window.__game.state.units.find(u => u.name === 'Bram').x") === 6);
check('menu offers attack/ability/wait/back',
  await evaluate('window.__game.ui.menu.length') >= 4);
// Back undoes the move, then move again and Wait.
await click(1056, 392 + 3 * 42 + 19);
await sleep(200);
check('Back undoes the move', await evaluate(
  "window.__game.state.units.find(u => u.name === 'Bram').x") === 3);
await click(...tile(6, 4));
await waitFor("window.__game.ui.mode === 'moved'", 5000);
await click(1056, 392 + 2 * 42 + 19); // Wait
await sleep(200);
check('Wait ends the hero and selects the next',
  await evaluate("window.__game.state.units.find(u => u.name === 'Bram').acted") === true &&
  await evaluate('window.__game.ui.mode') === 'selected');
// Inspect an enemy: click Varg on his fort at (11,8), far out of strike reach.
await click(...tile(11, 8));
await sleep(200);
check('clicking a distant foe inspects its threat zone',
  await evaluate('window.__game.ui.inspectId') !== null &&
  await evaluate('window.__game.ui.threat.size') > 10,
  `inspect=${await evaluate('window.__game.ui.inspectId')} threat=${await evaluate('window.__game.ui.threat?.size')}`);
// Tab cycles to a ready hero, Esc clears.
await key('Tab', 'Tab');
check('Tab selects a ready hero', await evaluate('window.__game.ui.mode') === 'selected');
await key('Escape', 'Escape');
check('Esc clears the selection', await evaluate('window.__game.ui.selectedId') === null);
// End the turn and let the whole enemy phase play out.
await key('KeyE', 'e');
check('enemy phase begins',
  await waitFor("window.__game.state.phase === 'enemy'", 5000));
check('enemy phase completes back to turn 2',
  await waitFor("window.__game.state.phase === 'player' && window.__game.state.turn === 2", 60000));
check('enemies advanced during their phase', await evaluate(
  "window.__game.state.units.filter(u => u.side === 'enemy').some(u => u.x < 9)") === true);
check('combat log recorded the phases',
  await evaluate('window.__game.state.log.length') > 3);
check('zero console errors while playing', consoleErrors.length === 0,
  consoleErrors.join(' | '));

// --- Staged screenshots ---
const shots = JSON.parse(await readFile(join(repoRoot, 'shots.json'), 'utf8'));
for (const shot of shots) {
  await navigate(shot.query);
  const ready = await waitFor('window.__shotReady === true', 10000);
  check(`staged scene ${shot.name} painted`, ready);
  await sleep(250);
  const msg = await S('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const data = Buffer.from(msg.result.data, 'base64');
  await writeFile(join(shotsDir, shot.name), data);
  const { size } = await stat(join(shotsDir, shot.name));
  check(`screenshot ${shot.name} under 256 KiB`, size < 262144, `${size} bytes`);
  console.log(`     ${shot.name}: ${size} bytes`);
}
check('zero console errors in staged scenes', consoleErrors.length === 0,
  consoleErrors.join(' | '));

console.log(`\n${passed} passed, ${failed} failed`);
ws.close();
chrome.kill();
server.close();
process.exit(failed ? 1 : 0);

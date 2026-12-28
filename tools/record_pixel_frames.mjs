#!/usr/bin/env node
/*
 * record_pixel_frames.mjs — real-browser pixel evidence for the v0.3 replay.
 *
 * Opens the pinned game in headless Microsoft Edge / Chromium through the
 * Chrome DevTools Protocol, drives the 22 actions by clicking the real DOM
 * buttons, and captures one 1440x1000 PNG for each of the 600 logical frames.
 * The page's requestAnimationFrame is replaced with a manual single-stepper
 * and Math.random is seeded so the run is deterministic and frame-aligned.
 *
 * Zero third-party dependencies. Node.js >= 22 (global WebSocket, fetch).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
      out[k] = v;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const OUT = path.resolve(args.out || path.join(REPO_ROOT, 'pixel-frames'));
const GAME_ARG = path.resolve(args.game || path.join(REPO_ROOT, '..', 'lost-and-found'));
const GAME_JS = fs.existsSync(path.join(GAME_ARG, 'src', 'game.js'))
  ? path.join(GAME_ARG, 'src', 'game.js')
  : GAME_ARG;
const GAME_ROOT = fs.existsSync(path.join(GAME_ARG, 'src', 'game.js')) ? GAME_ARG : path.dirname(path.dirname(GAME_JS));
const INDEX = path.join(GAME_ROOT, 'src', 'index.html');
const EVENTS_PATH = path.resolve(args.events || path.join(REPO_ROOT, 'solution', 'trajectory.jsonl'));
const CSV_PATH = path.resolve(args.csv || path.join(REPO_ROOT, 'solution', 'trajectory-frames.csv'));
const LIMIT = args.limit ? Number(args.limit) : null;
const WIDTH = 1440;
const HEIGHT = 1000;
const SEED = 20261227;

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function findBrowser() {
  const candidates = [];
  if (args.browser) candidates.push(args.browser);
  if (process.env.EDGE_PATH) candidates.push(process.env.EDGE_PATH);
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    for (const root of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]) {
      if (!root) continue;
      candidates.push(path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
      candidates.push(path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
    candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  } else {
    candidates.push('/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  }
  for (const c of candidates) { try { if (fs.existsSync(c)) return c; } catch {} }
  throw new Error('No Edge/Chrome executable found. Pass --browser <path>.');
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); field = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else if (ch !== '\r') field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows.map(r => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

const events = fs.readFileSync(EVENTS_PATH, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const actionsByFrame = new Map();
for (const e of events) {
  if (actionsByFrame.has(e.frame)) throw new Error('duplicate action frame ' + e.frame);
  actionsByFrame.set(e.frame, e);
}
const csvRows = parseCsv(fs.readFileSync(CSV_PATH, 'utf8'));
if (csvRows.length !== 600) throw new Error('expected 600 CSV rows, got ' + csvRows.length);
const totalFrames = LIMIT ? Math.min(LIMIT, csvRows.length) : csvRows.length;

fs.mkdirSync(OUT, { recursive: true });
for (const name of fs.readdirSync(OUT)) {
  if (/^frame-\d{4}\.png$/.test(name)) {
    if (!args.force) throw new Error('output already contains frames; pass --force or choose a new --out');
    fs.rmSync(path.join(OUT, name));
  }
}

const browserPath = findBrowser();
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clawhunt-pixel-profile-'));
const browserArgs = [
  '--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--disable-sync', '--hide-scrollbars',
  '--force-device-scale-factor=1', `--window-size=${WIDTH},${HEIGHT}`, '--remote-debugging-port=0',
  '--remote-allow-origins=*', `--user-data-dir=${profileDir}`, 'about:blank'
];
const browser = spawn(browserPath, browserArgs, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
let browserErr = '';
browser.stderr.on('data', d => { browserErr += d.toString(); });

async function waitForFile(file, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fs.existsSync(file)) {
      const txt = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
      if (txt.length >= 2) return txt;
    }
    await sleep(100);
  }
  throw new Error('timeout waiting for ' + file + '\n' + browserErr.slice(-2000));
}

let ws;
let nextId = 0;
const pending = new Map();
const netRequests = [];

try {
  const devtools = await waitForFile(path.join(profileDir, 'DevToolsActivePort'), 15000);
  const port = devtools[0];
  let targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  let page = targets.find(t => t.type === 'page');
  if (!page) {
    page = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  }
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = e => reject(new Error('websocket error: ' + (e.message || e.type))); });
  ws.onmessage = ev => {
    const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(JSON.stringify(m.error))); else resolve(m.result);
    } else if (m.method === 'Network.requestWillBeSent') {
      netRequests.push(m.params.request.url);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (r.exceptionDetails) throw new Error('page exception: ' + JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  const bootstrap = `(() => {
    const queue = [];
    window.requestAnimationFrame = cb => { queue.push(cb); return queue.length; };
    window.cancelAnimationFrame = () => {};
    window.__pixelStep = () => { const q = queue.splice(0, queue.length); for (const cb of q) cb(performance.now()); return q.length; };
    window.__pixelQueueLength = () => queue.length;
    let a = 0x5EED1234 >>> 0;
    Math.random = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: bootstrap });
  const url = pathToFileURL(INDEX).href + `?seed=${SEED}&pixel=1`;
  await send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 200; i++) {
    try {
      ready = await evaluate(`document.readyState === 'complete' && !!window.__LOST_AND_FOUND__ && typeof window.__pixelStep === 'function'`);
    } catch {}
    if (ready) break;
    await sleep(50);
  }
  if (!ready) throw new Error('page did not become ready');
  await evaluate('document.fonts.ready.then(() => true)', true);

  const snapshotExpr = `(() => {
    const S = window.__LOST_AND_FOUND__.state;
    return {
      score: Number(document.getElementById('hud-score').textContent),
      day: Number(document.getElementById('hud-day').textContent.replace(/\\D/g, '')),
      done: Number(document.getElementById('hud-done').textContent.split('/')[0].trim()),
      sat: Number(document.getElementById('hud-sat').textContent.replace('%', '')),
      item_name: document.getElementById('item-name').textContent,
      phase: S.phase, pos: S.pos, state_score: S.score, state_sat: S.sat,
      selected_cat: S.selectedCat, clock: S.clock, event_count: S.events.length,
      last_event_result: S.events.length ? S.events[S.events.length - 1].result : null,
      raf_queue: window.__pixelQueueLength(),
      viewport: [window.innerWidth, window.innerHeight], dpr: window.devicePixelRatio
    };
  })()`;
  const init = await evaluate(snapshotExpr);
  if (init.clock !== 1 || init.raf_queue !== 1) throw new Error('unexpected initial loop state: ' + JSON.stringify(init));
  if (init.viewport[0] !== WIDTH || init.viewport[1] !== HEIGHT) throw new Error('unexpected viewport: ' + JSON.stringify(init.viewport));

  const manifest = [];
  const checksumLines = [];
  const mismatches = [];
  let actionsDone = 0;
  const t0 = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const snap = await evaluate(snapshotExpr);
    const exp = csvRows[f];
    const checks = {
      hud_score: snap.score === Number(exp.hud_score),
      hud_day: snap.day === Number(exp.hud_day),
      hud_done: snap.done === Number(exp.hud_done),
      hud_sat: snap.sat === Number(exp.hud_sat),
      item_name: snap.item_name === exp.item_name,
      phase: snap.phase === exp.phase,
      clock: snap.clock === f + 1,
      raf_queue: snap.raf_queue === 1,
      // Hold frames: result_* equals the current HUD. Action frames: the
      // after-action result is checked below from a fresh DOM snapshot.
      result_score: exp.action === 'hold' ? snap.score === Number(exp.result_score) : true,
      result_sat: exp.action === 'hold' ? snap.sat === Number(exp.result_sat) : true,
      event_count: snap.event_count === events.filter(e => e.frame < f).length
    };
    const baseOk = Object.values(checks).every(Boolean);
    const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const png = Buffer.from(shot.data, 'base64');
    const name = `frame-${String(f).padStart(4, '0')}.png`;
    const full = path.join(OUT, name);
    fs.writeFileSync(full, png);
    const hash = sha256(png);
    const rel = path.relative(path.dirname(OUT), full).split(path.sep).join('/');
    checksumLines.push(`${hash}  ${rel}`);

    let actionExecuted = null;
    let actionResultChecks = null;
    let postSnap = null;
    const ev = actionsByFrame.get(f);
    if (ev) {
      const action = ev.action;
      const clickExpr = `(() => {
        const action = ${JSON.stringify(action)};
        if (action.startsWith('chooseCategory:')) {
          const cat = action.slice('chooseCategory:'.length);
          const b = document.querySelector('#category-buttons button[data-cat="' + cat + '"]');
          if (!b) return { ok: false, reason: 'category button not found: ' + cat };
          if (b.disabled) return { ok: false, reason: 'category button disabled: ' + cat };
          const label = b.textContent;
          b.click();
          return { ok: true, via: 'DOM button.click()', label };
        }
        if (action.startsWith('chooseClaim:')) {
          const owner = action.slice('chooseClaim:'.length);
          const b = [...document.querySelectorAll('#claim-list button.claim')].find(x => x.querySelector('b') && x.querySelector('b').textContent === owner);
          if (!b) return { ok: false, reason: 'claim button not found: ' + owner };
          if (b.disabled) return { ok: false, reason: 'claim button disabled: ' + owner };
          const label = b.textContent;
          b.click();
          return { ok: true, via: 'DOM button.click()', label };
        }
        return { ok: false, reason: 'unknown action ' + action };
      })()`;
      actionExecuted = await evaluate(clickExpr);
      if (!actionExecuted.ok) throw new Error(`frame ${f} action failed: ${JSON.stringify(actionExecuted)}`);
      actionsDone++;
      postSnap = await evaluate(snapshotExpr);
      actionResultChecks = {
        score: postSnap.score === ev.result.score,
        sat: postSnap.sat === ev.result.sat,
        pos: postSnap.pos === ev.result.pos,
        phase: postSnap.phase === ev.result.phase,
        event_count: postSnap.event_count === events.filter(e => e.frame <= f).length,
        last_event_result: postSnap.last_event_result === (ev.result.outcome.endsWith('_wrong') ? 'wrong' : 'ok')
      };
    }
    const ok = baseOk && (!actionResultChecks || Object.values(actionResultChecks).every(Boolean));
    if (!ok) mismatches.push({ frame: f, checks, action_result_checks: actionResultChecks, snap, post_snap: postSnap, exp });
    if (f < totalFrames - 1) {
      const stepped = await evaluate('window.__pixelStep()');
      if (stepped !== 1) throw new Error(`frame ${f}: expected to step 1 rAF callback, got ${stepped}`);
    }
    manifest.push({
      frame: f,
      timestamp_ms: Number(exp.timestamp_ms),
      file: rel,
      bytes: png.length,
      sha256: hash,
      expected: { scene_id: exp.scene_id, item_id: Number(exp.item_id), phase: exp.phase, hud_score: Number(exp.hud_score), hud_day: Number(exp.hud_day), hud_done: Number(exp.hud_done), hud_sat: Number(exp.hud_sat), item_name: exp.item_name, state_key: exp.state_key, csv_action: exp.action, csv_event: exp.event },
      observed_dom: { score: snap.score, day: snap.day, done: snap.done, sat: snap.sat, item_name: snap.item_name, phase: snap.phase, pos: snap.pos, selected_cat: snap.selected_cat, clock: snap.clock, event_count: snap.event_count },
      checks,
      match: ok,
      action_executed: actionExecuted,
      post_action_dom: postSnap ? { score: postSnap.score, sat: postSnap.sat, pos: postSnap.pos, phase: postSnap.phase, event_count: postSnap.event_count } : null,
      action_result_checks: actionResultChecks
    });
    if ((f + 1) % 60 === 0) process.stdout.write(`captured ${f + 1}/${totalFrames} frames (${((Date.now() - t0) / 1000).toFixed(1)}s)\n`);
  }

  const final = await evaluate(snapshotExpr);
  const finalState = await evaluate(`(() => { const S = window.__LOST_AND_FOUND__.state; return { phase: S.phase, pos: S.pos, score: S.score, sat: S.sat, event_count: S.events.length, wrong: S.events.filter(e => e.result === 'wrong').length, clock: S.clock, raf_queue: window.__pixelQueueLength() }; })()`);
  const manifestPath = OUT + '.manifest.jsonl';
  const checksumsPath = OUT + '.sha256';
  fs.writeFileSync(manifestPath, manifest.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
  fs.writeFileSync(checksumsPath, checksumLines.join('\n') + '\n', 'utf8');

  const fileRequests = [...new Set(netRequests)];
  const external = fileRequests.filter(u => !u.startsWith('file://'));
  console.log('PIXEL_RECORD ' + JSON.stringify({
    package: 'clawhunt-play-trajectory', evidence_version: '0.3.1', frames: totalFrames, actions_clicked: actionsDone,
    width: WIDTH, height: HEIGHT, browser: browserPath, browser_version: (args['browser-version'] || null),
    seed: SEED, png_bytes_total: manifest.reduce((a, b) => a + b.bytes, 0), mismatches: mismatches.length,
    all_frames_match_logical_csv: mismatches.length === 0, manifest_sha256: sha256(fs.readFileSync(manifestPath)),
    checksums_sha256: sha256(fs.readFileSync(checksumsPath)), final_state: finalState, initial_clock: init.clock,
    network_requests: fileRequests, external_requests: external.length, elapsed_ms: Date.now() - t0
  }));
  if (mismatches.length) {
    console.error('MISMATCHES ' + JSON.stringify(mismatches.slice(0, 5)));
    process.exitCode = 2;
  }
} finally {
  try { if (ws && ws.readyState === 1) ws.close(); } catch {}
  try { browser.kill(); } catch {}
  if (process.platform === 'win32' && browser.pid) {
    try { spawnSync('taskkill', ['/pid', String(browser.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch {}
  }
  await sleep(300);
  for (let i = 0; i < 5; i++) {
    try { fs.rmSync(profileDir, { recursive: true, force: true }); break; } catch { await sleep(300); }
  }
}

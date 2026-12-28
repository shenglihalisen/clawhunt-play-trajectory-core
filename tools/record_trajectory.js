#!/usr/bin/env node
/*
 * record_trajectory.js — deterministic, frame-aligned play-trajectory recorder
 * for the original HTML5 game "失物招领站" (Lost & Found Station).
 *
 * Usage:
 *   node tools/record_trajectory.js <output-prefix> <game.js | game-repo-dir | workspace-root>
 *
 * Examples (run from the root of the clawhunt-play-trajectory checkout):
 *   git clone https://github.com/shenglihalisen/clawhunt-game-lost-and-found.git game
 *   git -C game checkout v0.3
 *   node tools/record_trajectory.js solution/trajectory game
 *
 * The recorder executes the pinned public game engine (src/game.js, tag v0.3)
 * inside a minimal DOM/Canvas stub using only the Node.js standard library.
 * It drives the engine through its public API (reset / chooseCategory /
 * chooseClaim) with a fixed seed and a fixed action policy, and writes:
 *   <prefix>.jsonl         one JSON object per action event
 *   <prefix>-frames.csv    one row per logical frame, 60 fps x 10 s = 600 frames
 *   <prefix>-summary.json  aggregate counters, pinned game identity, output hashes
 *
 * The three output files are byte-for-byte deterministic: the summary carries
 * no wall-clock fields. Run it twice and compare SHA-256.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PINNED = Object.freeze({
  repo: 'https://github.com/shenglihalisen/clawhunt-game-lost-and-found',
  tag: 'v0.3',
  commit: 'a60f998b48a6018ad12c244c026cd3c858eb361c',
  file: 'src/game.js',
  sha256: '5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f',
});
const PACKAGE = 'clawhunt-play-trajectory';
const PACKAGE_VERSION = '0.3.0';
const SEED = 20261227;
const FPS = 60;
const DECISION_INTERVAL = 10; // logical frames between two decisions (6 decisions per game second)
const TABLE_FRAMES = 600; // 60 fps x 10 s observation window
const TOTAL_PER_DAY = 10;

function fail(msg) {
  console.error('record_trajectory: ' + msg);
  process.exit(2);
}

if (process.argv.length < 4) {
  fail('usage: node tools/record_trajectory.js <output-prefix> <game.js | game-repo-dir | workspace-root>');
}
const outPrefix = process.argv[2];
const target = process.argv[3];

function resolveGameSource(arg) {
  const abs = path.resolve(arg);
  let st;
  try { st = fs.statSync(abs); } catch (_) { fail('path not found: ' + arg); }
  if (st.isFile()) return abs;
  const candidates = [
    path.join(abs, 'src', 'game.js'), // cloned game repository root
    path.join(abs, 'deliverables', 'lost-and-found', 'src', 'game.js'), // original workspace layout
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  fail('cannot find src/game.js under ' + arg + ' (tried: ' + candidates.join(', ') + ')');
}

const gameSrcPath = resolveGameSource(target);
const gameBytes = fs.readFileSync(gameSrcPath);
const gameSha = crypto.createHash('sha256').update(gameBytes).digest('hex');
if (gameSha !== PINNED.sha256) {
  fail('game source is not the pinned ' + PINNED.tag + ' release.\n' +
    '  file: ' + gameSrcPath + '\n' +
    '  sha256 expected: ' + PINNED.sha256 + '\n' +
    '  sha256 actual:   ' + gameSha + '\n' +
    '  checkout ' + PINNED.repo + ' at ' + PINNED.tag + ' (commit ' + PINNED.commit + ')');
}

// ---- minimal DOM / Canvas / storage stubs (the engine only needs these) ----
const noop = () => {};
const ctx2d = new Proxy(
  { createLinearGradient: () => ({ addColorStop: noop }) },
  { get: (t, k) => (k in t ? t[k] : noop), set: () => true }
);
const elems = {};
function el(id) {
  if (!elems[id]) {
    elems[id] = {
      id, textContent: '', innerHTML: '', className: '', hidden: true,
      appendChild: noop, onclick: null, dataset: {},
      getContext: () => ctx2d,
    };
  }
  return elems[id];
}
global.window = { AudioContext: null, addEventListener: noop, location: { search: '' } };
global.location = window.location;
global.localStorage = {
  store: {},
  getItem(k) { return this.store[k] || null; },
  setItem(k, v) { this.store[k] = v; },
  removeItem(k) { delete this.store[k]; },
};
global.requestAnimationFrame = noop;
global.document = { getElementById: el, createElement: () => el('tmp'), addEventListener: noop };

// Execute the pinned, original game engine under test.
eval(gameBytes.toString('utf8'));
const G = global.window.__LOST_AND_FOUND__;
if (!G || typeof G.reset !== 'function' || typeof G.chooseCategory !== 'function' || typeof G.chooseClaim !== 'function') {
  fail('unexpected game engine: window.__LOST_AND_FOUND__ API not found');
}

// ---- deterministic replay ----
const startedAt = Date.now();
const round2 = (n) => +n.toFixed(2);
const stateKey = (itemId, phase, score) => 'lostfound:' + PINNED.tag + ':item=' + itemId + ':phase=' + phase + ':score=' + score;

G.reset(SEED);
if (!G.state || !Array.isArray(G.state.queue) || G.state.queue.length === 0) fail('engine returned an empty queue');
if (G.state.seed !== SEED) fail('engine did not accept the seed ' + SEED);

const rows = [];
let frame = 0;
const triedWrong = {};
while (G.state.pos < G.state.queue.length && frame < 6000) {
  const st = G.state;
  const cur = st.queue[st.pos];
  if (!cur) break;
  if (st.phase === 'sort') {
    // Policy: every fourth item (pos 3, 7, 11, ...) is first sorted into a wrong
    // category exactly once, then corrected. This records the error branch
    // (satisfaction -5, phase stays 'sort') without stalling the run.
    const wantWrong = st.pos % 4 === 3 && !triedWrong[st.pos];
    const cat = wantWrong ? (cur.item.cat === 'umbrella' ? 'stationery' : 'umbrella') : cur.item.cat;
    if (wantWrong) triedWrong[st.pos] = true;
    const before = { score: st.score, sat: st.sat, pos: st.pos, phase: st.phase };
    G.chooseCategory(cat);
    const after = { score: st.score, sat: st.sat, pos: st.pos, phase: st.phase };
    rows.push({
      frame,
      timestamp_ms: round2(frame * 1000 / FPS),
      scene_id: 'S02_SORT',
      item_id: cur.id,
      action: 'chooseCategory:' + cat,
      screen: {
        hud_score: before.score,
        hud_day: Math.floor(before.pos / TOTAL_PER_DAY) + 1,
        hud_done: before.pos,
        hud_sat: before.sat,
        item_name: cur.item.name,
        phase: before.phase,
        state_key: stateKey(cur.id, before.phase, before.score),
      },
      result: {
        score: after.score, sat: after.sat, pos: after.pos, phase: after.phase,
        outcome: after.phase === 'claim' ? 'sort_ok' : 'sort_wrong',
      },
    });
  } else if (st.phase === 'claim') {
    const before = { score: st.score, sat: st.sat, pos: st.pos, phase: st.phase };
    G.chooseClaim(cur.correctClaim);
    const after = { score: st.score, sat: st.sat, pos: st.pos, phase: st.phase };
    rows.push({
      frame,
      timestamp_ms: round2(frame * 1000 / FPS),
      scene_id: 'S03_MATCH',
      item_id: cur.id,
      action: 'chooseClaim:' + cur.correctClaim,
      screen: {
        hud_score: before.score,
        hud_day: Math.floor(before.pos / TOTAL_PER_DAY) + 1,
        hud_done: before.pos,
        hud_sat: before.sat,
        item_name: cur.item.name,
        phase: before.phase,
        state_key: stateKey(cur.id, before.phase, before.score),
      },
      result: {
        score: after.score, sat: after.sat, pos: after.pos, phase: after.phase,
        outcome: after.pos === before.pos + 1 ? 'return_ok' : 'return_wrong',
      },
    });
  } else {
    break;
  }
  frame += DECISION_INTERVAL;
}
if (rows.length === 0) fail('no trajectory events were recorded');
if (G.state.phase !== 'done') fail('replay did not finish the whole queue (phase=' + G.state.phase + ', pos=' + G.state.pos + ')');

// The engine's own HUD text (rendered into the stub) is the source of truth
// for the final settled frame.
const finalItemName = (elems['item-name'] && elems['item-name'].textContent) || '今日已完成';
const tail = {
  scene_id: 'S04_SETTLE',
  item_id: 0,
  hud_score: G.state.score,
  hud_day: Math.floor(G.state.pos / TOTAL_PER_DAY) + 1,
  hud_done: G.state.pos,
  hud_sat: G.state.sat,
  item_name: finalItemName,
  phase: G.state.phase,
  state_key: stateKey(0, G.state.phase, G.state.score),
};

// ---- frame table: 600 logical frames at 60 fps (10 s) ----
const header = 'frame,timestamp_ms,scene_id,item_id,hud_score,hud_day,hud_done,hud_sat,item_name,phase,state_key,action,event,result_score,result_sat';
const byFrame = new Map(rows.map((r) => [r.frame, r]));
const frameLines = [];
for (let f = 0; f < TABLE_FRAMES; f++) {
  const ts = (f * 1000 / FPS).toFixed(2);
  const ev = byFrame.get(f);
  if (ev) {
    // Action frame: screen = state before the action, result = state after it.
    const s = ev.screen;
    frameLines.push([f, ts, ev.scene_id, ev.item_id, s.hud_score, s.hud_day, s.hud_done, s.hud_sat, s.item_name, s.phase, s.state_key, ev.action, ev.result.outcome, ev.result.score, ev.result.sat].join(','));
    continue;
  }
  const next = rows.find((r) => r.frame > f);
  if (next) {
    // Hold frame between two decisions: the engine state is the next event's
    // pre-action snapshot (= the previous event's post-action state).
    const s = next.screen;
    frameLines.push([f, ts, next.scene_id, next.item_id, s.hud_score, s.hud_day, s.hud_done, s.hud_sat, s.item_name, s.phase, s.state_key, 'hold', 'none', s.hud_score, s.hud_sat].join(','));
  } else {
    // Settled tail after the last decision (frames 211..599): phase=done.
    const t = tail;
    frameLines.push([f, ts, t.scene_id, t.item_id, t.hud_score, t.hud_day, t.hud_done, t.hud_sat, t.item_name, t.phase, t.state_key, 'hold', 'none', t.hud_score, t.hud_sat].join(','));
  }
}

const actionScenes = Array.from(new Set(rows.map((r) => r.scene_id)));
const tableScenes = Array.from(new Set(frameLines.map((l) => l.split(',')[2])));
const jsonl = rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
const csv = header + '\n' + frameLines.join('\n') + '\n';
const sha256 = (text) => crypto.createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');

const summary = {
  package: PACKAGE,
  package_version: PACKAGE_VERSION,
  tag: PINNED.tag,
  game_repo: PINNED.repo,
  game_tag: PINNED.tag,
  game_commit: PINNED.commit,
  game_source_file: PINNED.file,
  game_source_sha256: gameSha,
  seed: SEED,
  fps: FPS,
  decision_interval_frames: DECISION_INTERVAL,
  rows: rows.length,
  frames_simulated: frame,
  table_frames: TABLE_FRAMES,
  items_handled: G.state.pos,
  final_score: G.state.score,
  final_sat: G.state.sat,
  final_phase: G.state.phase,
  scenes: actionScenes,
  table_scenes: tableScenes,
  action_types: Array.from(new Set(rows.map((r) => r.action.split(':')[0]))),
  wrong_actions: rows.filter((r) => r.result.outcome === 'sort_wrong').length,
  three_elements_aligned: rows.every((r) => r.screen && r.action && r.result && typeof r.timestamp_ms === 'number'),
  outputs_sha256: {
    'trajectory.jsonl': sha256(jsonl),
    'trajectory-frames.csv': sha256(csv),
  },
};

const outAbs = path.resolve(outPrefix);
fs.mkdirSync(path.dirname(outAbs), { recursive: true });
fs.writeFileSync(outAbs + '.jsonl', jsonl, 'utf8');
fs.writeFileSync(outAbs + '-frames.csv', csv, 'utf8');
fs.writeFileSync(outAbs + '-summary.json', JSON.stringify(summary, null, 2) + '\n', 'utf8');

console.log('TRAJECTORY=' + JSON.stringify(summary));
console.log('WROTE=' + [outAbs + '.jsonl', outAbs + '-frames.csv', outAbs + '-summary.json'].join(','));
console.log('ELAPSED_MS=' + (Date.now() - startedAt));

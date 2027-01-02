// Sum Crossing: an original Kakuro game for the brain-game/1 runtime.
// In each grid '.' is a block and digits are the solution; clues derive from them.
const PUZZLES = [
  { id: "first-light", name: "First Light", level: "easy", grid: ["....", ".98.", ".798", "..79"] },
  { id: "stepping-stones", name: "Stepping Stones", level: "easy", grid: [".....", ".21..", ".132.", "..241", "...13"] },
  { id: "corner-shop", name: "Corner Shop", level: "easy", grid: [".....", "..79.", "..869", ".7985", ".15.."] },
  { id: "courtyard", name: "Courtyard", level: "medium", grid: ["......", ".12.15", ".51432", "..398.", ".94867", ".86.49"] },
  { id: "footbridge", name: "Footbridge", level: "medium", grid: ["......", ".79.89", ".98657", "...59.", "..2135", "..8369"] },
  { id: "mill-wheel", name: "Mill Wheel", level: "medium", grid: ["......", ".35.12", ".98764", "..95..", ".9763.", ".8695."] },
  { id: "lattice", name: "Lattice", level: "hard", grid: [".......", ".24.198", ".98.386", ".83..79", ".729513", "..7896.", ".967853", ".316.26"] },
  { id: "switchback", name: "Switchback", level: "hard", grid: ["........", ".69.....", ".276.19.", "..192345", "...79.13", ".128395.", ".31..82.", ".....63."] },
  { id: "night-market", name: "Night Market", level: "hard", grid: [".......", "..52.69", ".521.23", ".71..97", ".832645", "..4135.", "..96873", "..74.87"] },
];

const LEVELS = {
  easy: { label: 'Easy', base: 1000, par: 180 },
  medium: { label: 'Medium', base: 2000, par: 480 },
  hard: { label: 'Hard', base: 3000, par: 900 },
};
const SPEED_BONUS = 500;
const CLEAN_BONUS = 250;

const game = window.brainGame;
const root = document.getElementById('game-root');

const COMBOS = new Map();
for (let mask = 1; mask < 512; mask++) {
  let sum = 0, len = 0;
  for (let d = 1; d <= 9; d++) if (mask & (1 << (d - 1))) { sum += d; len++; }
  const key = len + ':' + sum;
  if (!COMBOS.has(key)) COMBOS.set(key, []);
  COMBOS.get(key).push(mask);
}
const digitsOf = (mask) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => mask & (1 << (d - 1)));

function build(def) {
  const h = def.grid.length, w = def.grid[0].length;
  const at = (r, c) => (r >= 0 && c >= 0 && r < h && c < w ? def.grid[r][c] : '.');
  const cells = [], runs = [], byPos = new Map(), clues = new Map();
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (at(r, c) === '.') continue;
    byPos.set(r * w + c, cells.length);
    cells.push({ r, c, answer: Number(at(r, c)), runs: [] });
  }
  for (const cell of cells) {
    for (const [dir, dr, dc] of [['across', 0, 1], ['down', 1, 0]]) {
      if (at(cell.r - dr, cell.c - dc) !== '.') continue;
      const run = { dir, cells: [], sum: 0, clue: (cell.r - dr) * w + cell.c - dc };
      for (let r = cell.r, c = cell.c; at(r, c) !== '.'; r += dr, c += dc) {
        const i = byPos.get(r * w + c);
        run.cells.push(i);
        run.sum += cells[i].answer;
        cells[i].runs.push(runs.length);
      }
      run.combos = COMBOS.get(run.cells.length + ':' + run.sum);
      if (!clues.has(run.clue)) clues.set(run.clue, {});
      clues.get(run.clue)[dir] = runs.length;
      runs.push(run);
    }
  }
  return { ...def, w, h, cells, runs, byPos, clues, ...LEVELS[def.level] };
}
const MODELS = PUZZLES.map(build);

const css = `
*{box-sizing:border-box}
:root{--bg:#f4efe4;--panel:#fffbf2;--ink:#1f2d3a;--muted:#6b6a62;--line:#d9cfbb;--block:#24384a;--block2:#1b2b3a;--accent:#d9622b;--accent2:#b84c1b;--sel:#ffd9a8;--run:#f6e7c8;--bad:#c2332b;--badbg:#f8d3cc;--good:#2f7d5b;--goodbg:#d9ecdf;--digit:#1d4f8a;--cell:#fffdf8}
:root.dark{--bg:#121b24;--panel:#1b2733;--ink:#eee6d6;--muted:#a3a9ad;--line:#34475a;--block:#0b1219;--block2:#070c11;--accent:#f08a4b;--accent2:#f6a06a;--sel:#7a4a22;--run:#3a3a36;--bad:#ff8d80;--badbg:#5a2624;--good:#7fd1a8;--goodbg:#1f4234;--digit:#9cc8ff;--cell:#243342}
body{background:var(--bg);color:var(--ink);font-family:"Avenir Next","Segoe UI",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
#game-root{overflow-y:auto;overflow-x:hidden}
button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:3px solid var(--accent);outline-offset:1px}
button:disabled{opacity:.4;cursor:default}
.wrap{max-width:980px;margin:0 auto;padding:24px 20px 32px}
h1,h2{font-family:Georgia,"Iowan Old Style",serif;margin:0;font-weight:700}
.hero{display:flex;gap:16px;align-items:center;margin-bottom:10px}
.hero img{width:64px;height:64px;border-radius:14px}
.hero h1{font-size:32px}
.hero p{margin:4px 0 0;color:var(--muted)}
.rules{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:16px 0 8px;line-height:1.45;font-size:15px}
.rules summary{cursor:pointer;font-weight:600}
.rules ul{margin:8px 0 0;padding-left:20px}
.level{display:flex;align-items:baseline;gap:10px;margin:22px 0 10px}
.level h2{font-size:21px}.level span{color:var(--muted);font-size:14px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.card{display:flex;gap:12px;align-items:center;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px}
.card:hover{border-color:var(--accent)}
.card svg{width:56px;height:56px;flex:none;border-radius:6px;background:var(--block)}
.card b{display:block;font-size:16px}.card small{display:block;color:var(--muted);font-size:13px;margin-top:3px}
.card .done{color:var(--good);font-weight:600}
.play{max-width:1040px;margin:0 auto;padding:12px 16px;min-height:100%;display:flex;flex-direction:column;gap:10px}
.top{display:flex;align-items:center;gap:10px}
.top .title{flex:1;min-width:0}
.top h1{font-size:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.top small{color:var(--muted);font-size:13px}
.clock{font-variant-numeric:tabular-nums;font-weight:600;font-size:18px}
.btn{border:1px solid var(--line);background:var(--panel);border-radius:10px;padding:9px 14px;font-weight:600;font-size:15px;min-height:42px}
.btn:hover:not(:disabled){border-color:var(--accent)}
.btn[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
:root.dark .btn.primary,:root.dark .btn[aria-pressed=true]{color:#1b1209}
.btn.primary:hover:not(:disabled){background:var(--accent2)}
.main{flex:1;display:flex;gap:28px;align-items:center;justify-content:center;min-height:0}
.boardbox{--size:min(calc(100vh - 100px),calc(100vw - 420px),calc(max(var(--w),var(--h)) * 110px));width:calc(var(--size) * min(1, var(--w)/var(--h)));flex:none}
.board{display:grid;grid-template-columns:repeat(var(--w),1fr);gap:2px;padding:4px;background:var(--block2);border-radius:10px;--u:calc(var(--size) / max(var(--w),var(--h)));user-select:none}
.sq{aspect-ratio:1;position:relative;min-width:0;background:var(--block);border-radius:3px;overflow:hidden}
.clue{background:linear-gradient(to top right,var(--block) calc(50% - 1px),#7d8fa0 50%,var(--block) calc(50% + 1px))}
.clue span{position:absolute;color:#f4e6cc;font-weight:700;font-size:calc(var(--u)*.27);line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.03em}
.clue .across{top:9%;right:7%}.clue .down{bottom:9%;left:7%}
.clue span.on{color:#ffb27a}.clue span.ok{color:#8fdcb4}.clue span.bad{color:#ff8f84;text-decoration:underline}
.cell{position:relative;min-width:0;overflow:hidden;border-radius:3px;border:0;padding:0;background:var(--cell);color:var(--digit);font-family:Georgia,serif;font-weight:700;font-size:calc(var(--u)*.52);display:grid;place-items:center}
.cell.inrun{background:var(--run)}
.cell.sel{background:var(--sel);box-shadow:inset 0 0 0 3px var(--accent)}
.cell.bad{background:var(--badbg);color:var(--bad)}
.cell.bad::after{content:"";position:absolute;top:0;right:0;border-style:solid;border-width:0 calc(var(--u)*.2) calc(var(--u)*.2) 0;border-color:transparent var(--bad) transparent transparent}
.cell.wrong{background:var(--badbg);color:var(--bad);text-decoration:line-through}
.cell.sel.bad,.cell.sel.wrong{box-shadow:inset 0 0 0 3px var(--bad)}
.cell:focus-visible{outline:none}
.notes{position:absolute;inset:6%;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);font:600 calc(var(--u)*.22)/1 system-ui,sans-serif;color:var(--muted);place-items:center}
.won .board{box-shadow:0 0 0 3px var(--good)}
.won .cell{background:var(--goodbg);color:var(--good);cursor:default;animation:pop .5s ease both;animation-delay:calc(var(--i)*18ms)}
.won .clue span{color:#f4e6cc}
.calm .cell{animation:none!important}
@keyframes pop{0%{transform:scale(.85)}60%{transform:scale(1.04)}100%{transform:none}}
.side{width:340px;flex:none;display:flex;flex-direction:column;gap:12px}
.info{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.35;min-height:104px}
.info em{display:block}
.info div+div{margin-top:4px}
.info b{color:var(--accent2)}
.info em{font-style:normal;color:var(--muted)}
.status{min-height:40px;font-size:14px;line-height:1.35;margin:0;display:flex;align-items:center}
.status.bad{color:var(--bad);font-weight:600}.status.good{color:var(--good);font-weight:600}
.pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pad button{border:1px solid var(--line);background:var(--panel);border-radius:10px;height:54px;font:700 24px Georgia,serif;color:var(--digit);padding:0}
.pad button:hover{border-color:var(--accent)}
.pad.noting button{font:600 17px system-ui,sans-serif;color:var(--muted);border-style:dashed;border-color:var(--accent)}
.tools{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.tools .btn{padding:8px 2px;font-size:14px}
.keys{color:var(--muted);font-size:12.5px;margin:0;line-height:1.4}
.win{background:var(--panel);border:2px solid var(--good);border-radius:14px;padding:20px;text-align:center}
.win h2{font-size:28px;color:var(--good)}
.win p{margin:8px 0 16px;color:var(--muted);line-height:1.4}
.win .score{font:700 40px Georgia,serif;color:var(--ink)}
.win .btn{width:100%;margin-top:8px}
@media (max-width:760px),(max-aspect-ratio:1/1){
.wrap{padding:16px 12px 24px}.hero h1{font-size:26px}.hero img{width:52px;height:52px}
.cards{grid-template-columns:1fr;gap:8px}.card{padding:9px}.card svg{width:46px;height:46px}
.play{padding:8px;gap:6px}.top h1{font-size:18px}.top .btn{padding:6px 10px;min-height:38px;font-size:14px}.clock{font-size:16px}
.main{flex-direction:column;gap:8px;justify-content:flex-start}
.boardbox{--size:max(220px,min(calc(100vw - 16px),calc(100vh - 300px),560px))}
.side{width:100%;max-width:560px;gap:6px}
.info{min-height:50px;padding:6px 10px;font-size:13px}.info div+div{margin-top:2px}
.info{min-height:78px}.info em{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.status{min-height:34px;font-size:13px;justify-content:center;text-align:center}
.pad{grid-template-columns:repeat(9,1fr);gap:3px}.pad button{height:46px;font-size:21px;border-radius:8px}
.pad.noting button{font-size:16px}
.tools{gap:5px}.keys{display:none}
.win{padding:12px}.win h2{font-size:22px}.win .score{font-size:30px}.win p{margin:4px 0 6px}
}
`;
const style = document.createElement('style');
style.textContent = css;
document.head.appendChild(style);
if (game.context.colorScheme === 'dark') document.documentElement.classList.add('dark');
if (game.context.reducedMotion) document.documentElement.classList.add('calm');

let solved = {};
let canStore = true;
let state = null;
let running = false;
let timer = 0;
let lastTick = 0;
let audio;

function tone(freq, delay = 0, len = 0.12) {
  if (!game.context.audioEnabled || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + len);
  } catch { /* audio is optional */ }
}

const fmt = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function tick() {
  const now = performance.now();
  if (running && state && !state.won) state.elapsed += now - lastTick;
  lastTick = now;
  const el = root.querySelector('.clock');
  if (el && state) el.textContent = fmt(state.elapsed);
}
function startClock() { lastTick = performance.now(); running = true; clearInterval(timer); timer = setInterval(tick, 250); }
function stopClock() { tick(); running = false; clearInterval(timer); }

async function load() {
  try {
    const saved = await game.storage.get('solved');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) solved = { ...saved };
  } catch { canStore = false; }
}
function save() { if (canStore) game.storage.set('solved', solved).catch(() => { canStore = false; }); }

function thumb(m) {
  const rects = m.cells.map((c) => `<rect x="${c.c + 0.08}" y="${c.r + 0.08}" width=".84" height=".84" rx=".12" fill="${solved[m.id] ? '#8fdcb4' : '#f4e6cc'}"/>`).join('');
  return `<svg viewBox="-.3 -.3 ${m.w + 0.6} ${m.h + 0.6}" aria-hidden="true">${rects}</svg>`;
}

function showPicker() {
  state = null;
  const groups = Object.entries(LEVELS).map(([key, lv]) => `
    <div class="level"><h2>${lv.label}</h2><span>${lv.base.toLocaleString()} points · par ${fmt(lv.par * 1000)}</span></div>
    <div class="cards">${MODELS.filter((m) => m.level === key).map((m) => `
      <button class="card" data-id="${m.id}">${thumb(m)}<span><b>${m.name}</b><small>${m.cells.length} squares</small>
      ${solved[m.id] ? `<small class="done">✓ Solved in ${fmt(solved[m.id])}</small>` : ''}</span></button>`).join('')}</div>`).join('');
  root.innerHTML = `<div class="wrap">
    <div class="hero"><img src="${game.assetUrl('assets/icon.svg')}" alt=""><div><h1>Sum Crossing</h1><p>A Kakuro puzzle book: cross sums, one answer each.</p></div></div>
    <details class="rules" ${Object.keys(solved).length ? '' : 'open'}><summary>How to play</summary><ul>
      <li>Fill each open square with a digit from 1 to 9.</li>
      <li>The number in the upper right of a dark square is the total for the row to its right. The lower left number is the total for the column below.</li>
      <li>A digit can't repeat within the same run.</li>
      <li>Finish under par for ${SPEED_BONUS} bonus points, and without using Check for ${CLEAN_BONUS} more.</li></ul></details>
    ${groups}</div>`;
  root.scrollTop = 0;
  root.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => openPuzzle(b.dataset.id)));
}

function openPuzzle(id) {
  const m = MODELS.find((p) => p.id === id);
  state = { m, values: m.cells.map(() => 0), notes: m.cells.map(() => 0), sel: 0, noting: false, history: [], wrong: new Set(), checks: 0, elapsed: 0, won: false, sent: false, message: '', tone: '' };
  lastTick = performance.now();
  let squares = '';
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) {
    const pos = r * m.w + c, i = m.byPos.get(pos), clue = m.clues.get(pos);
    if (i !== undefined) squares += `<button class="cell" data-i="${i}" style="--i:${r + c}"></button>`;
    else if (clue) {
      const parts = ['across', 'down'].filter((d) => clue[d] !== undefined);
      const label = parts.map((d) => `${m.runs[clue[d]].sum} ${d}`).join(', ');
      squares += `<div class="sq clue" role="img" aria-label="Clue ${label}">${parts.map((d) => `<span class="${d}" data-run="${clue[d]}">${m.runs[clue[d]].sum}</span>`).join('')}</div>`;
    } else squares += '<div class="sq"></div>';
  }
  root.innerHTML = `<div class="play">
    <div class="top"><button class="btn" data-act="back">‹ Puzzles</button><div class="title"><h1>${m.name}</h1><small>${m.label} · par ${fmt(m.par * 1000)}</small></div><div class="clock" aria-label="Time">0:00</div></div>
    <div class="main"><div class="boardbox" style="--w:${m.w};--h:${m.h}"><div class="board">${squares}</div></div>
    <div class="side"><div class="info"></div><p class="status" role="status"></p>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-d="${d}">${d}</button>`).join('')}</div>
    <div class="tools"><button class="btn" data-act="notes" aria-pressed="false">Notes</button><button class="btn" data-act="erase">Erase</button><button class="btn" data-act="undo">Undo</button><button class="btn" data-act="check">Check</button></div>
    <p class="keys">Keys: 1–9 enter · Shift+digit or N notes · Backspace erase · Ctrl+Z undo · Arrows move</p></div></div></div>`;
  root.scrollTop = 0;
  state.cellEls = [...root.querySelectorAll('.cell')];
  state.runEls = [];
  root.querySelectorAll('[data-run]').forEach((el) => { state.runEls[el.dataset.run] = el; });
  render();
}

function runState(run) {
  const vals = run.cells.map((i) => state.values[i]).filter(Boolean);
  const sum = vals.reduce((a, b) => a + b, 0);
  const left = run.cells.length - vals.length;
  const name = `${run.sum} ${run.dir}`;
  let mask = 0; const dups = new Set();
  for (const v of vals) { const bit = 1 << (v - 1); if (mask & bit) dups.add(v); mask |= bit; }
  const options = run.combos.filter((c) => (c & mask) === mask);
  let problem = '';
  if (dups.size) problem = `${[...dups][0]} is repeated in the ${name} run.`;
  else if (sum > run.sum) problem = `The ${name} run adds up to ${sum}, which is too high.`;
  else if (!left && sum !== run.sum) problem = `The ${name} run adds up to ${sum}, which is too low.`;
  else if (!options.length) problem = `No set of distinct digits can finish the ${name} run.`;
  return { sum, left, dups, options, problem, mask, done: !left && !problem };
}

function snapshot() { state.history.push({ values: state.values.slice(), notes: state.notes.slice(), sel: state.sel }); if (state.history.length > 500) state.history.shift(); }
function say(message, toneName = '') { state.message = message; state.tone = toneName; }
const playable = () => running && state && !state.won;

function enter(d, asNote = state.noting) {
  if (!playable()) return;
  const i = state.sel;
  say('');
  if (asNote) {
    if (state.values[i]) { say('Erase this digit before adding notes.'); return render(); }
    snapshot();
    state.notes[i] ^= 1 << (d - 1);
    return render();
  }
  if (state.values[i] === d) return render();
  snapshot();
  state.values[i] = d;
  state.notes[i] = 0;
  state.wrong.delete(i);
  for (const k of state.m.cells[i].runs) for (const j of state.m.runs[k].cells) state.notes[j] &= ~(1 << (d - 1));
  tone(330 + d * 30, 0, 0.06);
  if (state.values.every((v, j) => v === state.m.cells[j].answer)) return win();
  render();
}
function erase() {
  if (!playable()) return;
  const i = state.sel;
  if (!state.values[i] && !state.notes[i]) { say('That square is already empty.'); return render(); }
  snapshot();
  state.values[i] = 0; state.notes[i] = 0; state.wrong.delete(i);
  say(''); render();
}
function undo() {
  if (!playable()) return;
  const prev = state.history.pop();
  if (!prev) { say('Nothing to undo.'); return render(); }
  Object.assign(state, prev);
  state.wrong.clear();
  say(''); render();
}
function check() {
  if (!playable()) return;
  const filled = state.values.filter(Boolean).length;
  if (!filled) { say('Enter a few digits before checking.'); return render(); }
  state.checks++;
  state.wrong = new Set(state.values.flatMap((v, i) => (v && v !== state.m.cells[i].answer ? [i] : [])));
  const n = state.wrong.size;
  if (n) say(`${n} ${n === 1 ? 'digit is' : 'digits are'} wrong (crossed out).`, 'bad');
  else say(`All ${filled} entered ${filled === 1 ? 'digit is' : 'digits are'} correct.`.replace('All 1 entered digit is', 'The entered digit is'), 'good');
  render();
}
function toggleNotes() { if (!playable()) return; state.noting = !state.noting; say(state.noting ? 'Notes on: digits are pencilled in.' : ''); render(); }

function render() {
  const { m, values, notes, sel, won } = state;
  const rs = m.runs.map(runState);
  const active = new Set(won ? [] : m.cells[sel].runs);
  const bad = new Set();
  m.runs.forEach((run, k) => {
    const s = rs[k];
    if (s.problem) for (const i of run.cells) if (values[i] && (!s.dups.size || s.dups.has(values[i]))) bad.add(i);
    state.runEls[k].className = `${run.dir} ${s.problem ? 'bad' : s.done ? 'ok' : active.has(k) ? 'on' : ''}`;
  });
  m.cells.forEach((cell, i) => {
    const el = state.cellEls[i], v = values[i];
    const cls = ['cell'];
    if (!won) {
      if (i === sel) cls.push('sel'); else if (cell.runs.some((k) => active.has(k))) cls.push('inrun');
      if (state.wrong.has(i)) cls.push('wrong'); else if (bad.has(i)) cls.push('bad');
    }
    el.className = cls.join(' ');
    el.tabIndex = won ? -1 : i === sel ? 0 : -1;
    const html = v ? String(v) : notes[i] ? `<span class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<span>${notes[i] & (1 << (d - 1)) ? d : ''}</span>`).join('')}</span>` : '';
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
    const [a, d] = cell.runs.map((k) => m.runs[k]);
    el.setAttribute('aria-label', `Row ${cell.r}, column ${cell.c}, ${a.sum} across, ${d.sum} down: ${v || (notes[i] ? 'notes ' + digitsOf(notes[i]).join(' ') : 'empty')}${state.wrong.has(i) ? ', wrong' : bad.has(i) ? ', conflict' : ''}`);
  });
  if (won) return;
  root.querySelector('.info').innerHTML = m.cells[sel].runs.map((k) => {
    const run = m.runs[k], s = rs[k];
    const opts = s.dups.size ? [] : s.options;
    const list = opts.slice(0, 4).map((o) => digitsOf(o).join('+')).join(', ') + (opts.length > 4 ? ` and ${opts.length - 4} more` : '');
    return `<div><b>${run.dir === 'across' ? '→' : '↓'} ${run.sum}</b> in ${run.cells.length} · now ${s.sum} <em>${s.done ? '✓ complete' : list}</em></div>`;
  }).join('');
  const status = root.querySelector('.status');
  const conflict = [...active].map((k) => rs[k].problem).find(Boolean) || rs.map((s) => s.problem).find(Boolean);
  status.textContent = state.message || conflict || `${values.filter(Boolean).length} of ${values.length} squares filled`;
  status.className = 'status ' + (state.message ? state.tone : conflict ? 'bad' : '');
  root.querySelector('.pad').classList.toggle('noting', state.noting);
  root.querySelector('[data-act=notes]').setAttribute('aria-pressed', String(state.noting));
  root.querySelector('[data-act=undo]').disabled = !state.history.length;
}

function score() {
  const { m, elapsed, checks } = state;
  const speed = elapsed < m.par * 1000 ? SPEED_BONUS : 0;
  const clean = checks ? 0 : CLEAN_BONUS;
  return { speed, clean, total: m.base + speed + clean };
}

function win() {
  tick();
  state.won = true;
  state.wrong.clear();
  state.notes.fill(0);
  const ms = Math.max(1, Math.round(state.elapsed));
  state.elapsed = ms;
  if (!solved[state.m.id] || ms < solved[state.m.id]) { solved[state.m.id] = ms; save(); }
  [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.1, 0.3));
  root.querySelector('.play').classList.add('won');
  root.querySelector('[data-act=back]').remove();
  root.querySelector('.clock').textContent = fmt(ms);
  render();
  root.querySelector('.side').innerHTML = `<div class="win" role="status"><h2>Puzzle solved!</h2><p>${state.m.name} balanced in ${fmt(ms)}.</p><div class="score">${score().total.toLocaleString()}</div><p>points</p><button class="btn primary" data-act="finish">See results</button></div>`;
  root.querySelector('[data-act=finish]').focus({ preventScroll: true });
}

function finish() {
  if (!running || !state?.won || state.sent) return;
  state.sent = true;
  const { m, elapsed, checks } = state, s = score();
  stopClock();
  game.complete({
    mode: m.level,
    durationMs: elapsed,
    score: { value: s.total },
    lines: [
      { id: 'solved', label: `${m.label} puzzle solved`, value: m.base },
      { id: 'speed', label: 'Under par', calculation: s.speed ? `Finished in under ${fmt(m.par * 1000)}` : `Par was ${fmt(m.par * 1000)}`, value: s.speed },
      { id: 'clean', label: 'No checks used', calculation: checks ? `Used Check ${checks} ${checks === 1 ? 'time' : 'times'}` : 'Solved unaided', value: s.clean },
    ],
    stats: { puzzle: m.name, squares: m.cells.length, checksUsed: checks, puzzlesSolved: `${MODELS.filter((p) => solved[p.id]).length} of ${MODELS.length}` },
  });
}

function move(dr, dc) {
  const { m } = state, cur = m.cells[state.sel];
  let best = -1, bestCost = Infinity;
  m.cells.forEach((c, i) => {
    const along = (c.r - cur.r) * dr + (c.c - cur.c) * dc;
    const off = Math.abs((c.r - cur.r) * dc) + Math.abs((c.c - cur.c) * dr);
    if (along <= 0) return;
    const cost = along + off * 3;
    if (cost < bestCost) { bestCost = cost; best = i; }
  });
  if (best >= 0) { state.sel = best; render(); state.cellEls[best].focus({ preventScroll: true }); }
}

let confirmLeave = -1e9;
root.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !state || !running) return;
  if (b.dataset.act === 'finish') return finish();
  if (!playable()) return;
  if (b.dataset.i !== undefined) { state.sel = Number(b.dataset.i); return render(); }
  if (b.dataset.d) return enter(Number(b.dataset.d));
  const act = b.dataset.act;
  if (act === 'notes') toggleNotes();
  else if (act === 'erase') erase();
  else if (act === 'undo') undo();
  else if (act === 'check') check();
  else if (act === 'back') {
    const dirty = state.values.some(Boolean) || state.notes.some(Boolean);
    if (dirty && performance.now() - confirmLeave > 4000) { confirmLeave = performance.now(); say('Press Puzzles again to leave. This board will be cleared.'); return render(); }
    confirmLeave = -1e9;
    showPicker();
  }
});

window.addEventListener('keydown', (e) => {
  if (!playable()) return;
  const k = e.key;
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] || (/^[1-9]$/.test(k) ? k : null);
  if (digit) { e.preventDefault(); return enter(Number(digit), e.shiftKey || state.noting); }
  const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (arrows[k]) { e.preventDefault(); return move(...arrows[k]); }
  if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); return erase(); }
  if (k.toLowerCase() === 'n') toggleNotes();
});

game.on('start', async () => { await load(); showPicker(); startClock(); });
game.on('pause', () => stopClock());
game.on('resume', () => startClock());
game.on('restart', () => {
  const again = state && !state.won ? state.m.id : null;
  startClock();
  if (again) openPuzzle(again); else showPicker();
});
game.on('exit', () => { stopClock(); audio?.close().catch(() => {}); audio = undefined; });
game.ready();

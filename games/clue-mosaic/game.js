const SOLVE_POINTS = 1000;
const TIME_BONUS = 500;

const PUZZLES = [
  {
    id: 'hearth-mug',
    title: 'Hearth mug',
    parMs: 180000,
    rows: ['#####', '#...#', '#...#', '#...#', '#####'],
  },
  {
    id: 'night-moth',
    title: 'Night moth',
    parMs: 180000,
    rows: ['#...#', '##.##', '.###.', '##.##', '#...#'],
  },
  {
    id: 'porch-heart',
    title: 'Porch heart',
    parMs: 180000,
    rows: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  },
  {
    id: 'garden-lantern',
    title: 'Garden lantern',
    parMs: 420000,
    rows: ['...##...', '..####..', '.######.', '.##..##.', '.######.', '..#..#..', '..####..', '...##...'],
  },
  {
    id: 'harbor-kettle',
    title: 'Harbor kettle',
    parMs: 420000,
    rows: ['..####..', '.#....#.', '########', '#.#..#.#', '#.#..#.#', '#......#', '.######.', '..#..#..'],
  },
  {
    id: 'crescent-moon',
    title: 'Crescent moon',
    parMs: 720000,
    rows: ['...####...', '..######..', '.####.....', '.###......', '####......', '####......', '.###......', '.####.....', '..######..', '...####...'],
  },
  {
    id: 'tide-fish',
    title: 'Tide fish',
    parMs: 720000,
    rows: ['....##....', '...####.#.', '..#######.', '.#########', '##########', '.#########', '..#######.', '...####.#.', '....##....', '..........'],
  },
  {
    id: 'hill-cottage',
    title: 'Hill cottage',
    parMs: 720000,
    rows: ['....##....', '...####...', '..######..', '.########.', '##########', '.##....##.', '.##.##.##.', '.##.##.##.', '.##....##.', '.########.'],
  },
];

function parsePicture(rows) {
  return rows.map((row) => [...row].map((cell) => cell === '#'));
}

function lineClues(line) {
  const clues = [];
  let run = 0;
  for (const filled of line) {
    if (filled) run += 1;
    else if (run) {
      clues.push(run);
      run = 0;
    }
  }
  if (run) clues.push(run);
  return clues.length ? clues : [0];
}

function puzzleModel(puzzle) {
  const picture = parsePicture(puzzle.rows);
  const height = picture.length;
  const width = picture[0].length;
  return {
    ...puzzle,
    picture,
    width,
    height,
    rowClues: picture.map(lineClues),
    colClues: picture[0].map((_, x) => lineClues(picture.map((row) => row[x]))),
  };
}

const MODELS = PUZZLES.map(puzzleModel);

function createAudio() {
  let context;
  function ensure() {
    if (!window.brainGame.context.audioEnabled) return undefined;
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    return context;
  }
  function tone(frequency, duration, type = 'sine', gain = 0.045) {
    const audio = ensure();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const amp = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    amp.gain.value = gain;
    oscillator.connect(amp);
    amp.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }
  return {
    tap() { tone(390, 0.04, 'triangle', 0.035); },
    mark() { tone(260, 0.05, 'sine', 0.03); },
    check() { tone(520, 0.07, 'sine', 0.04); },
    win() { tone(620, 0.09); tone(830, 0.12); tone(980, 0.16); },
  };
}

const game = window.brainGame;
const root = document.getElementById('game-root');
const audio = createAudio();

root.innerHTML = '';
root.style.cssText = 'width:100%;height:100%;';

const style = document.createElement('style');
style.textContent = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  .cm-app {
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #17202b;
    color: #eef3f6;
    font-family: ui-sans-serif, system-ui, sans-serif;
    touch-action: manipulation;
    user-select: none;
  }
  .cm-app[data-theme="light"] {
    background: #eef3f1;
    color: #1b2430;
  }
  .cm-top {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px 8px;
  }
  .cm-top h1 { margin: 0; font-size: 1.05rem; }
  .cm-top p { margin: 4px 0 0; color: #9fb0bb; font-size: .78rem; line-height: 1.35; }
  .cm-app[data-theme="light"] .cm-top p,
  .cm-app[data-theme="light"] .cm-status,
  .cm-app[data-theme="light"] .cm-help { color: #4d6070; }
  .cm-timer { font-variant-numeric: tabular-nums; font-weight: 700; white-space: nowrap; }
  .cm-picker {
    flex: 1;
    overflow: auto;
    padding: 4px 12px 16px;
    display: grid;
    gap: 8px;
    align-content: start;
  }
  .cm-card {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: center;
    width: 100%;
    min-height: 56px;
    padding: 10px 12px;
    border: 1px solid #314454;
    border-radius: 12px;
    background: #21303d;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .cm-app[data-theme="light"] .cm-card { background: #fff; border-color: #c9d5d8; }
  .cm-card strong { display: block; }
  .cm-card span { color: #9fb0bb; font-size: .76rem; }
  .cm-app[data-theme="light"] .cm-card span { color: #5b6d7a; }
  .cm-badge { font-size: .72rem; font-weight: 700; color: #e7b15a; }
  .cm-play { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .cm-board-wrap {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 4px 8px;
    display: grid;
    place-items: start center;
    touch-action: none;
  }
  .cm-board {
    display: grid;
    gap: 2px;
    width: max-content;
  }
  .cm-clue, .cm-cell {
    display: grid;
    place-items: center;
    min-width: 0;
  }
  .cm-clue {
    color: #b7c7d0;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.05;
    text-align: center;
  }
  .cm-app[data-theme="light"] .cm-clue { color: #3d5160; }
  .cm-clue.done { color: #7fbf9a; }
  .cm-row-clue { justify-items: end; padding-right: 4px; }
  .cm-col-clue { align-content: end; padding-bottom: 3px; }
  .cm-cell {
    border: 0;
    padding: 0;
    border-radius: 4px;
    background: #2a3b4a;
    color: #d7e4ea;
    font-weight: 800;
    cursor: pointer;
  }
  .cm-app[data-theme="light"] .cm-cell { background: #d5e0e4; color: #1b2430; }
  .cm-cell.fill { background: #e7b15a; color: #1b2430; }
  .cm-cell.wrong { outline: 2px solid #ff8b93; outline-offset: -2px; }
  .cm-cell.mark { background: #314454; }
  .cm-app[data-theme="light"] .cm-cell.mark { background: #c3d0d5; }
  .cm-tools {
    display: grid;
    gap: 8px;
    padding: 8px 12px 12px;
  }
  .cm-modes, .cm-actions { display: flex; gap: 8px; }
  .cm-btn {
    flex: 1;
    min-height: 44px;
    border: 1px solid #3b5163;
    border-radius: 10px;
    background: #21303d;
    color: inherit;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  .cm-app[data-theme="light"] .cm-btn { background: #fff; border-color: #c9d5d8; }
  .cm-btn[aria-pressed="true"] { background: #e7b15a; color: #1b2430; border-color: #e7b15a; }
  .cm-btn.primary { background: #6eb7c9; color: #102028; border-color: #6eb7c9; }
  .cm-status, .cm-help { margin: 0; min-height: 1.2em; font-size: .78rem; color: #9fb0bb; }
  .cm-win {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 18px;
    background: color-mix(in srgb, #17202b 88%, transparent);
    text-align: center;
  }
  .cm-app[data-theme="light"] .cm-win { background: color-mix(in srgb, #eef3f1 88%, transparent); }
  .cm-win h2 { margin: 0; }
  .cm-win p { margin: 0; color: #c5d3da; }
  .cm-win .cm-btn {
    flex: none;
    width: min(240px, 86%);
    min-height: 44px;
    height: 44px;
  }
  .cm-app { position: relative; }
  @media (max-height: 560px) {
    .cm-help { display: none; }
    .cm-tools { padding-bottom: 8px; }
  }
`;
root.appendChild(style);

const app = document.createElement('div');
app.className = 'cm-app';
app.dataset.theme = game.context.colorScheme === 'light' ? 'light' : 'dark';
root.appendChild(app);

let attempt = null;
let running = false;
let paint = null;
let timerId = 0;
let completedIds = [];

function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function emptyBoard(model) {
  return Array.from({ length: model.height }, () => Array(model.width).fill(0));
}

function filledBoard(board) {
  return board.map((row) => row.map((cell) => cell === 1));
}

function cluesSatisfied(line, clues) {
  const actual = lineClues(line);
  return actual.length === clues.length && actual.every((value, index) => value === clues[index]);
}

function boardSolved(model, board) {
  const filled = filledBoard(board);
  return filled.every((row, y) => row.every((cell, x) => cell === model.picture[y][x]));
}

function wrongFills(model, board) {
  const cells = [];
  for (let y = 0; y < model.height; y += 1) {
    for (let x = 0; x < model.width; x += 1) {
      if (board[y][x] === 1 && !model.picture[y][x]) cells.push({ x, y });
    }
  }
  return cells;
}

function currentScore(model, elapsed) {
  const bonus = elapsed <= model.parMs ? TIME_BONUS : 0;
  return { value: SOLVE_POINTS + bonus, bonus };
}

async function loadProgress() {
  try {
    const saved = await game.storage.get('progress');
    if (saved && typeof saved === 'object' && Array.isArray(saved.completed)) {
      completedIds = saved.completed.filter((id) => MODELS.some((puzzle) => puzzle.id === id));
    }
  } catch {
    completedIds = [];
  }
}

async function saveProgress() {
  try {
    await game.storage.set('progress', { schemaVersion: 1, completed: completedIds });
  } catch {
    // Play continues if storage was denied.
  }
}

function stopTimer() {
  if (timerId) window.clearInterval(timerId);
  timerId = 0;
}

function startTimer() {
  stopTimer();
  timerId = window.setInterval(() => {
    if (!attempt || !running || attempt.won) return;
    attempt.elapsed += 250;
    const timer = app.querySelector('.cm-timer');
    if (timer) timer.textContent = formatTime(attempt.elapsed);
  }, 250);
}

function setStatus(text) {
  const status = app.querySelector('.cm-status');
  if (status) status.textContent = text;
}

function renderPicker() {
  app.innerHTML = `
    <div class="cm-top">
      <div>
        <h1>Clue Mosaic</h1>
        <p>Fill squares from the number clues. Each number is a run of filled squares, and a gap separates runs.</p>
      </div>
    </div>
    <div class="cm-picker"></div>
  `;
  const picker = app.querySelector('.cm-picker');
  for (const puzzle of MODELS) {
    const button = document.createElement('button');
    button.className = 'cm-card';
    button.type = 'button';
    button.innerHTML = `<span><strong>${puzzle.title}</strong><span>${puzzle.width}×${puzzle.height} · par ${formatTime(puzzle.parMs)}</span></span>${completedIds.includes(puzzle.id) ? '<span class="cm-badge">Revealed</span>' : ''}`;
    button.addEventListener('click', () => beginPuzzle(puzzle.id));
    picker.appendChild(button);
  }
}

function clueBand(model) {
  return {
    row: Math.min(72, 14 + Math.max(...model.rowClues.map((clues) => clues.length)) * 14),
    col: Math.min(88, 12 + Math.max(...model.colClues.map((clues) => clues.length)) * 14),
  };
}

function cellSize(model) {
  const width = root.clientWidth || 320;
  const height = root.clientHeight || 480;
  const gap = 2;
  const pad = 16;
  const clues = clueBand(model);
  const chrome = height < 560 ? 128 : 152;
  const availableW = width - pad - clues.row - gap * model.width;
  const availableH = height - chrome - clues.col - gap * model.height;
  const fitted = Math.floor(Math.min(availableW / model.width, availableH / model.height));
  const minSize = model.width >= 10 ? 16 : 22;
  const maxSize = width >= 700 ? 52 : 40;
  return Math.max(minSize, Math.min(maxSize, fitted));
}

function renderBoard() {
  if (!attempt) return;
  const { model, board, mode, wrong, won } = attempt;
  const size = cellSize(model);
  const clues = clueBand(model);
  const rowClueWidth = clues.row;
  const colClueHeight = clues.col;
  const filled = filledBoard(board);

  app.innerHTML = `
    <div class="cm-top">
      <div>
        <h1>${model.title}</h1>
        <p>${model.width}×${model.height} picture · par ${formatTime(model.parMs)}</p>
      </div>
      <div class="cm-timer">${formatTime(attempt.elapsed)}</div>
    </div>
    <div class="cm-play">
      <div class="cm-board-wrap">
        <div class="cm-board" style="grid-template-columns: ${rowClueWidth}px repeat(${model.width}, ${size}px); grid-template-rows: ${colClueHeight}px repeat(${model.height}, ${size}px);"></div>
      </div>
      <div class="cm-tools">
        <div class="cm-modes">
          <button class="cm-btn" data-mode="fill" aria-pressed="${mode === 'fill'}">Fill</button>
          <button class="cm-btn" data-mode="mark" aria-pressed="${mode === 'mark'}">Mark empty</button>
        </div>
        <div class="cm-actions">
          <button class="cm-btn" data-action="check">Check</button>
          <button class="cm-btn primary" data-action="finish">Finish</button>
          <button class="cm-btn" data-action="puzzles">Puzzles</button>
        </div>
        <p class="cm-status">${attempt.status}</p>
        <p class="cm-help">Fill paints a square. Mark empty notes a blank. Drag to paint a run.</p>
      </div>
    </div>
  `;

  const boardEl = app.querySelector('.cm-board');
  const corner = document.createElement('div');
  boardEl.appendChild(corner);
  model.colClues.forEach((clues, x) => {
    const clue = document.createElement('div');
    clue.className = `cm-clue cm-col-clue${cluesSatisfied(filled.map((row) => row[x]), clues) ? ' done' : ''}`;
    clue.innerHTML = clues.map((value) => `<div>${value}</div>`).join('');
    clue.style.fontSize = `${Math.max(9, Math.min(12, size * 0.42))}px`;
    boardEl.appendChild(clue);
  });
  for (let y = 0; y < model.height; y += 1) {
    const clue = document.createElement('div');
    clue.className = `cm-clue cm-row-clue${cluesSatisfied(filled[y], model.rowClues[y]) ? ' done' : ''}`;
    clue.textContent = model.rowClues[y].join(' ');
    clue.style.fontSize = `${Math.max(9, Math.min(12, size * 0.42))}px`;
    boardEl.appendChild(clue);
    for (let x = 0; x < model.width; x += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cm-cell';
      cell.dataset.x = String(x);
      cell.dataset.y = String(y);
      cell.style.width = `${size}px`;
      cell.style.height = `${size}px`;
      cell.style.fontSize = `${Math.max(11, size * 0.55)}px`;
      if (board[y][x] === 1) cell.classList.add('fill');
      if (board[y][x] === 2) {
        cell.classList.add('mark');
        cell.textContent = '×';
      }
      if (wrong.some((item) => item.x === x && item.y === y)) cell.classList.add('wrong');
      cell.setAttribute('aria-label', `Row ${y + 1}, column ${x + 1}`);
      boardEl.appendChild(cell);
    }
  }

  if (won) {
    const overlay = document.createElement('div');
    overlay.className = 'cm-win';
    overlay.innerHTML = `<h2>Picture revealed</h2><p>${model.title} is complete.</p><button class="cm-btn primary" data-action="results">See results</button>`;
    app.appendChild(overlay);
  }
}

function applyCell(x, y, intent) {
  if (!attempt || !running || attempt.won) return;
  const current = attempt.board[y][x];
  let next = current;
  if (intent === 'fill') next = current === 1 ? 0 : 1;
  if (intent === 'mark') next = current === 2 ? 0 : 2;
  if (intent === 'paint-fill') next = 1;
  if (intent === 'paint-mark') next = 2;
  if (intent === 'erase') next = 0;
  if (next === current) return;
  attempt.board[y][x] = next;
  attempt.wrong = [];
  if (next === 1) audio.tap();
  else audio.mark();
  if (boardSolved(attempt.model, attempt.board)) {
    attempt.won = true;
    attempt.status = 'The picture matches every clue.';
    running = false;
    stopTimer();
    audio.win();
    if (!completedIds.includes(attempt.model.id)) {
      completedIds = [...completedIds, attempt.model.id];
      void saveProgress();
    }
  } else {
    attempt.status = 'Keep filling from the clues.';
  }
  renderBoard();
}

function checkBoard() {
  if (!attempt || attempt.won) return;
  audio.check();
  if (boardSolved(attempt.model, attempt.board)) {
    attempt.won = true;
    running = false;
    stopTimer();
    attempt.status = 'The picture matches every clue.';
    audio.win();
    renderBoard();
    return;
  }
  const wrong = wrongFills(attempt.model, attempt.board);
  attempt.wrong = wrong;
  attempt.checks += 1;
  attempt.status = wrong.length
    ? `${wrong.length} filled square${wrong.length === 1 ? '' : 's'} cannot belong in this picture.`
    : 'No filled square is wrong yet. Some picture squares are still empty.';
  renderBoard();
}

function finishBoard() {
  if (!attempt) return;
  if (boardSolved(attempt.model, attempt.board)) {
    if (!attempt.won) {
      attempt.won = true;
      running = false;
      stopTimer();
      audio.win();
      if (!completedIds.includes(attempt.model.id)) {
        completedIds = [...completedIds, attempt.model.id];
        void saveProgress();
      }
      renderBoard();
    }
    return;
  }
  checkBoard();
}

function completePuzzle() {
  if (!attempt || !attempt.won || attempt.submitted) return;
  attempt.submitted = true;
  const { model, elapsed, checks } = attempt;
  const scored = currentScore(model, elapsed);
  game.complete({
    mode: model.title,
    durationMs: Math.round(elapsed),
    score: { value: scored.value },
    lines: [
      { id: 'puzzle-solved', label: 'Puzzle solved', calculation: '1 × 1,000', value: SOLVE_POINTS },
      { id: 'under-par', label: 'Under par time', calculation: scored.bonus ? '1 × 500' : '0 × 500', value: scored.bonus },
    ],
    stats: {
      puzzle: model.title,
      size: `${model.width}x${model.height}`,
      checks,
      underPar: scored.bonus > 0,
      parMs: model.parMs,
    },
  });
}

function beginPuzzle(id) {
  const model = MODELS.find((puzzle) => puzzle.id === id) ?? MODELS[0];
  attempt = {
    model,
    board: emptyBoard(model),
    mode: 'fill',
    elapsed: 0,
    checks: 0,
    wrong: [],
    won: false,
    submitted: false,
    status: 'Use the clues to reveal the picture.',
  };
  running = true;
  startTimer();
  renderBoard();
}

function cellFromPoint(target) {
  const cell = target instanceof Element ? target.closest('.cm-cell') : null;
  if (!cell) return undefined;
  return { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
}

app.addEventListener('pointerdown', (event) => {
  if (!attempt || !running || attempt.won) return;
  const point = cellFromPoint(event.target);
  if (!point) return;
  event.preventDefault();
  const current = attempt.board[point.y][point.x];
  if (attempt.mode === 'fill') paint = current === 1 ? 'erase' : 'paint-fill';
  else paint = current === 2 ? 'erase' : 'paint-mark';
  applyCell(point.x, point.y, paint);
});

app.addEventListener('pointermove', (event) => {
  if (!paint || !attempt || !running || attempt.won) return;
  const point = cellFromPoint(document.elementFromPoint(event.clientX, event.clientY));
  if (!point) return;
  applyCell(point.x, point.y, paint);
});

window.addEventListener('pointerup', () => { paint = null; });
window.addEventListener('pointercancel', () => { paint = null; });

app.addEventListener('click', (event) => {
  const button = event.target instanceof Element ? event.target.closest('button') : null;
  if (!button) return;
  if (button.dataset.mode && attempt && running && !attempt.won) {
    attempt.mode = button.dataset.mode;
    renderBoard();
    return;
  }
  if (button.dataset.action === 'check') checkBoard();
  if (button.dataset.action === 'finish') finishBoard();
  if (button.dataset.action === 'results') completePuzzle();
  if (button.dataset.action === 'puzzles') {
    stopTimer();
    running = false;
    attempt = null;
    renderPicker();
  }
});

window.addEventListener('resize', () => {
  if (attempt) renderBoard();
});

function resetSession() {
  stopTimer();
  paint = null;
  running = false;
  attempt = null;
  renderPicker();
}

game.on('start', async () => {
  await loadProgress();
  resetSession();
});

game.on('pause', async () => {
  running = false;
  stopTimer();
  paint = null;
});

game.on('resume', async () => {
  if (!attempt || attempt.won) return;
  running = true;
  startTimer();
});

game.on('restart', async () => {
  await loadProgress();
  resetSession();
});

game.on('exit', async () => {
  stopTimer();
  paint = null;
  running = false;
  attempt = null;
});

renderPicker();
game.ready();

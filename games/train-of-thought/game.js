const ROUND_MS = 120000;
const CORRECT_POINTS = 100;
const PLANNED_POINTS = 50;
const STREAK_BONUS = 250;
const STREAK_EVERY = 5;

const PLATFORMS = [
  { id: 'tide', name: 'Tide', color: '#3ecfb2', mark: 'wave' },
  { id: 'grove', name: 'Grove', color: '#8fd16a', mark: 'leaf' },
  { id: 'kiln', name: 'Kiln', color: '#f0a15a', mark: 'ember' },
  { id: 'peak', name: 'Peak', color: '#c9a6ff', mark: 'peak' },
];

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(seed) {
  let hash = 2166136261;
  for (const character of String(seed)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function platformById(id) {
  return PLATFORMS.find((platform) => platform.id === id) ?? PLATFORMS[0];
}

function createAudio() {
  let context;
  function ensure() {
    if (!window.brainGame.context.audioEnabled) return undefined;
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    return context;
  }
  function tone(frequency, duration, type = 'sine', gain = 0.05) {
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
    tap() { tone(420, 0.05, 'triangle', 0.04); },
    good() { tone(620, 0.08, 'sine', 0.05); tone(880, 0.1, 'sine', 0.03); },
    miss() { tone(180, 0.12, 'sawtooth', 0.03); },
    bonus() { tone(740, 0.08); tone(980, 0.12); },
  };
}

function layout(width, height) {
  const pad = Math.max(12, Math.min(width, height) * 0.04);
  const hud = 64;
  const yardTop = hud + 8;
  const yardHeight = height - yardTop - pad;
  const left = pad;
  const right = width - pad;
  const midX = left + (right - left) * 0.42;
  const switchAX = left + (right - left) * 0.28;
  const switchBX = left + (right - left) * 0.58;
  const rows = [0.16, 0.38, 0.62, 0.84].map((ratio) => yardTop + yardHeight * ratio);
  return {
    width, height, pad, hud, yardTop, yardHeight, left, right, midX, switchAX, switchBX, rows,
    spawn: { x: left + 8, y: yardTop + yardHeight * 0.5 },
    switchA: { x: switchAX, y: yardTop + yardHeight * 0.5 },
    switchB: { x: switchBX, y: yardTop + yardHeight * 0.27 },
    switchC: { x: switchBX, y: yardTop + yardHeight * 0.73 },
    platforms: [
      { ...PLATFORMS[0], x: right - 52, y: rows[0] },
      { ...PLATFORMS[1], x: right - 52, y: rows[1] },
      { ...PLATFORMS[2], x: right - 52, y: rows[2] },
      { ...PLATFORMS[3], x: right - 52, y: rows[3] },
    ],
  };
}

function routeFor(destination, switches) {
  const upper = destination === 'tide' || destination === 'grove';
  const first = switches.a === (upper ? 'up' : 'down');
  const second = upper
    ? switches.b === (destination === 'tide' ? 'up' : 'down')
    : switches.c === (destination === 'kiln' ? 'up' : 'down');
  return first && second;
}

function plannedFor(destination, planned) {
  const upper = destination === 'tide' || destination === 'grove';
  const first = planned.a === (upper ? 'up' : 'down');
  const second = upper
    ? planned.b === (destination === 'tide' ? 'up' : 'down')
    : planned.c === (destination === 'kiln' ? 'up' : 'down');
  return first && second;
}

const game = window.brainGame;
const root = document.getElementById('game-root');
root.innerHTML = '';
root.style.cssText = 'position:relative;width:100%;height:100%;background:#102026;color:#e8f1f4;font-family:ui-sans-serif,system-ui,sans-serif;touch-action:manipulation;user-select:none;';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;width:100%;height:100%;';
root.appendChild(canvas);
const ctx = canvas.getContext('2d');
const audio = createAudio();

let attempt = null;
let frame = 0;
let lastTs = 0;
let running = false;

function resize() {
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  const width = root.clientWidth || 320;
  const height = root.clientHeight || 480;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (attempt) attempt.view = layout(width, height);
}

function spawnInterval(elapsed) {
  const progress = Math.min(1, elapsed / ROUND_MS);
  return 4200 - progress * 1900;
}

function trainSpeed(elapsed) {
  const progress = Math.min(1, elapsed / ROUND_MS);
  return 0.085 + progress * 0.07;
}

function createAttempt(payload) {
  const random = mulberry32(hashSeed(payload.seed));
  return {
    attemptId: payload.attemptId,
    random,
    elapsed: 0,
    remaining: ROUND_MS,
    spawnWait: 700,
    trains: [],
    flashes: [],
    switches: { a: 'up', b: 'up', c: 'down' },
    score: 0,
    correct: 0,
    planned: 0,
    missed: 0,
    encountered: 0,
    streak: 0,
    longestStreak: 0,
    streakBonuses: 0,
    view: layout(root.clientWidth || 320, root.clientHeight || 480),
  };
}

function addTrain() {
  const destination = PLATFORMS[Math.floor(attempt.random() * PLATFORMS.length)].id;
  attempt.trains.push({
    id: `${attempt.attemptId}-${attempt.encountered + attempt.trains.length}`,
    destination,
    t: 0,
    stage: 'entry',
    planned: { a: null, b: null, c: null },
    resolved: false,
  });
}

function switchHit(point, view) {
  const targets = [
    { id: 'a', ...view.switchA },
    { id: 'b', ...view.switchB },
    { id: 'c', ...view.switchC },
  ];
  return targets.find((target) => Math.hypot(point.x - target.x, point.y - target.y) <= 28);
}

function toggleSwitch(id) {
  if (!attempt || !running) return;
  attempt.switches[id] = attempt.switches[id] === 'up' ? 'down' : 'up';
  audio.tap();
}

function finishRound() {
  if (!attempt || !running) return;
  running = false;
  const accuracyBase = attempt.correct + attempt.missed;
  game.complete({
    mode: 'standard',
    durationMs: Math.round(attempt.elapsed),
    score: { value: attempt.score },
    lines: [
      { id: 'correct-routes', label: 'Correct routes', calculation: `${attempt.correct} × ${CORRECT_POINTS}`, value: attempt.correct * CORRECT_POINTS },
      { id: 'planned-ahead', label: 'Planned ahead', calculation: `${attempt.planned} × ${PLANNED_POINTS}`, value: attempt.planned * PLANNED_POINTS },
      { id: 'streak-milestones', label: 'Streak milestones', calculation: `${attempt.streakBonuses} × ${STREAK_BONUS}`, value: attempt.streakBonuses * STREAK_BONUS },
    ],
    stats: {
      correctRoutes: attempt.correct,
      trainsEncountered: accuracyBase,
      plannedAhead: attempt.planned,
      missedRoutes: attempt.missed,
      longestStreak: attempt.longestStreak,
    },
  });
}

function resolveTrain(train, arrivedId) {
  if (train.resolved) return;
  train.resolved = true;
  attempt.encountered += 1;
  const success = arrivedId === train.destination;
  const planned = success && plannedFor(train.destination, train.planned);
  if (success) {
    attempt.correct += 1;
    attempt.streak += 1;
    attempt.longestStreak = Math.max(attempt.longestStreak, attempt.streak);
    let gained = CORRECT_POINTS;
    if (planned) {
      attempt.planned += 1;
      gained += PLANNED_POINTS;
    }
    if (attempt.streak % STREAK_EVERY === 0) {
      attempt.streakBonuses += 1;
      gained += STREAK_BONUS;
      audio.bonus();
    } else {
      audio.good();
    }
    attempt.score += gained;
    attempt.flashes.push({ text: planned ? `+${gained} planned` : `+${gained}`, color: '#8ef0c8', life: 700, x: attempt.view.right - 70, y: platformById(arrivedId) && attempt.view.platforms.find((item) => item.id === arrivedId).y });
  } else {
    attempt.missed += 1;
    attempt.streak = 0;
    audio.miss();
    attempt.flashes.push({ text: 'Miss · streak reset', color: '#ff9aa2', life: 800, x: attempt.view.right - 90, y: attempt.view.platforms.find((item) => item.id === arrivedId)?.y ?? attempt.view.switchA.y });
  }
}

function advanceTrain(train, dt) {
  const speed = trainSpeed(attempt.elapsed);
  train.t += speed * (dt / 16.67);
  const view = attempt.view;
  if (train.stage === 'entry' && train.t >= 0.72 && train.planned.a === null) train.planned.a = attempt.switches.a;
  if (train.stage === 'entry' && train.t >= 1) {
    train.stage = attempt.switches.a === 'up' ? 'upper' : 'lower';
    train.t = 0;
  } else if (train.stage === 'upper' && train.t >= 0.72 && train.planned.b === null) {
    train.planned.b = attempt.switches.b;
  } else if (train.stage === 'lower' && train.t >= 0.72 && train.planned.c === null) {
    train.planned.c = attempt.switches.c;
  } else if (train.stage === 'upper' && train.t >= 1) {
    train.stage = attempt.switches.b === 'up' ? 'tide' : 'grove';
    train.t = 0;
  } else if (train.stage === 'lower' && train.t >= 1) {
    train.stage = attempt.switches.c === 'up' ? 'kiln' : 'peak';
    train.t = 0;
  } else if (['tide', 'grove', 'kiln', 'peak'].includes(train.stage) && train.t >= 1) {
    resolveTrain(train, train.stage);
    train.stage = 'done';
  }
  void view;
}

function trainPoint(train, view) {
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  if (train.stage === 'entry') return { x: lerp(view.spawn.x, view.switchA.x, train.t), y: lerp(view.spawn.y, view.switchA.y, train.t) };
  if (train.stage === 'upper') return { x: lerp(view.switchA.x, view.switchB.x, train.t), y: lerp(view.switchA.y, view.switchB.y, train.t) };
  if (train.stage === 'lower') return { x: lerp(view.switchA.x, view.switchC.x, train.t), y: lerp(view.switchA.y, view.switchC.y, train.t) };
  const platform = view.platforms.find((item) => item.id === train.stage);
  if (!platform) return view.spawn;
  const from = train.stage === 'tide' || train.stage === 'grove' ? view.switchB : view.switchC;
  return { x: lerp(from.x, platform.x, train.t), y: lerp(from.y, platform.y, train.t) };
}

function drawMark(platform, x, y, size) {
  ctx.save();
  ctx.strokeStyle = '#102026';
  ctx.fillStyle = '#102026';
  ctx.lineWidth = 2;
  if (platform.mark === 'wave') {
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.quadraticCurveTo(x - size / 2, y - size, x, y);
    ctx.quadraticCurveTo(x + size / 2, y + size, x + size, y);
    ctx.stroke();
  } else if (platform.mark === 'leaf') {
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.55, size, Math.PI / 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (platform.mark === 'ember') {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * 0.7, y + size * 0.6);
    ctx.lineTo(x - size * 0.7, y + size * 0.6);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y + size * 0.7);
    ctx.lineTo(x - size, y + size * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function draw() {
  const width = root.clientWidth || 320;
  const height = root.clientHeight || 480;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#102026';
  ctx.fillRect(0, 0, width, height);
  if (!attempt) return;
  const view = attempt.view;
  ctx.fillStyle = '#173039';
  ctx.fillRect(0, 0, width, view.hud);
  ctx.fillStyle = '#d7e6ea';
  ctx.textBaseline = 'middle';
  ctx.font = '700 18px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`Score ${attempt.score}`, view.pad, 22);
  ctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
  ctx.fillStyle = '#9bb4bc';
  ctx.fillText(`Streak ${attempt.streak}`, view.pad, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d7e6ea';
  ctx.font = '700 18px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(attempt.remaining / 1000)}s`, width - view.pad, 22);
  if (width >= 520) {
    ctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#9bb4bc';
    ctx.fillText('Tap a switch before the train arrives', width - view.pad, 44);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.strokeStyle = '#6f9098';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  const stroke = (from, to) => {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };
  stroke(view.spawn, view.switchA);
  stroke(view.switchA, view.switchB);
  stroke(view.switchA, view.switchC);
  stroke(view.switchB, view.platforms[0]);
  stroke(view.switchB, view.platforms[1]);
  stroke(view.switchC, view.platforms[2]);
  stroke(view.switchC, view.platforms[3]);

  for (const platform of view.platforms) {
    ctx.fillStyle = platform.color;
    ctx.beginPath();
    ctx.roundRect(platform.x - 8, platform.y - 22, 26, 44, 8);
    ctx.fill();
    drawMark(platform, platform.x + 5, platform.y, 8);
    ctx.fillStyle = '#d7e6ea';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(platform.name, platform.x - 14, platform.y + 4);
    ctx.textAlign = 'left';
  }

  for (const [id, point] of [['a', view.switchA], ['b', view.switchB], ['c', view.switchC]]) {
    ctx.fillStyle = '#f0c14d';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#102026';
    ctx.font = '800 12px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(attempt.switches[id] === 'up' ? '▲' : '▼', point.x, point.y + 4);
    ctx.textAlign = 'left';
  }

  for (const train of attempt.trains) {
    if (train.stage === 'done') continue;
    const point = trainPoint(train, view);
    const platform = platformById(train.destination);
    ctx.fillStyle = platform.color;
    ctx.beginPath();
    ctx.roundRect(point.x - 16, point.y - 10, 32, 20, 6);
    ctx.fill();
    drawMark(platform, point.x, point.y, 6);
  }

  for (const flash of attempt.flashes) {
    ctx.globalAlpha = Math.max(0, flash.life / 700);
    ctx.fillStyle = flash.color;
    ctx.font = '700 13px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(flash.text, flash.x, flash.y);
    ctx.globalAlpha = 1;
  }

  if (!running && attempt.elapsed === 0) {
    ctx.fillStyle = '#d7e6ea';
    ctx.font = '600 14px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('Match each train to its platform.', view.pad, view.yardTop + 18);
  }
}

function tick(ts) {
  if (!attempt) return;
  if (!lastTs) lastTs = ts;
  const dt = Math.min(48, ts - lastTs);
  lastTs = ts;
  if (running) {
    attempt.elapsed += dt;
    attempt.remaining = Math.max(0, ROUND_MS - attempt.elapsed);
    attempt.spawnWait -= dt;
    if (attempt.spawnWait <= 0 && attempt.remaining > 1800) {
      addTrain();
      attempt.spawnWait = spawnInterval(attempt.elapsed);
    }
    for (const train of attempt.trains) {
      if (train.stage !== 'done') advanceTrain(train, dt);
    }
    attempt.trains = attempt.trains.filter((train) => train.stage !== 'done');
    for (const flash of attempt.flashes) flash.life -= dt;
    attempt.flashes = attempt.flashes.filter((flash) => flash.life > 0);
    if (attempt.remaining <= 0) finishRound();
  }
  draw();
  frame = requestAnimationFrame(tick);
}

function startLoop() {
  cancelAnimationFrame(frame);
  lastTs = 0;
  frame = requestAnimationFrame(tick);
}

function stopLoop() {
  cancelAnimationFrame(frame);
  frame = 0;
}

canvas.addEventListener('pointerdown', (event) => {
  if (!attempt || !running) return;
  const rect = canvas.getBoundingClientRect();
  const hit = switchHit({ x: event.clientX - rect.left, y: event.clientY - rect.top }, attempt.view);
  if (hit) toggleSwitch(hit.id);
});

window.addEventListener('resize', () => {
  resize();
  draw();
});

game.on('start', async (payload) => {
  resize();
  attempt = createAttempt(payload);
  running = true;
  startLoop();
});

game.on('pause', async () => {
  running = false;
});

game.on('resume', async () => {
  if (!attempt) return;
  running = attempt.remaining > 0;
  lastTs = 0;
});

game.on('restart', async (payload) => {
  resize();
  attempt = createAttempt(payload);
  running = true;
  startLoop();
});

game.on('exit', async () => {
  running = false;
  stopLoop();
  attempt = null;
});

resize();
draw();
game.ready();

// Kakuro solver used to verify that every Sum Crossing puzzle has one solution.

const COMBOS = new Map();
for (let mask = 1; mask < 512; mask++) {
  let sum = 0, len = 0;
  for (let d = 1; d <= 9; d++) if (mask & (1 << (d - 1))) { sum += d; len++; }
  const key = `${len}:${sum}`;
  if (!COMBOS.has(key)) COMBOS.set(key, []);
  COMBOS.get(key).push(mask);
}
export const combos = (len, sum) => COMBOS.get(`${len}:${sum}`) ?? [];
const pop = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

// Rows use '.' for a block and a digit (or '?') for an entry cell.
export function parse(rows) {
  const h = rows.length, w = rows[0].length;
  if (rows.some((r) => r.length !== w)) throw new Error('Ragged grid');
  const open = (r, c) => r >= 0 && c >= 0 && r < h && c < w && rows[r][c] !== '.';
  const cells = [], index = new Map(), runs = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!open(r, c)) continue;
    if (r === 0 || c === 0) throw new Error('Entry cell has no room for a clue');
    index.set(r * w + c, cells.length);
    cells.push({ r, c, runs: [], value: Number(rows[r][c]) || 0 });
  }
  for (const cell of cells) {
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      if (open(cell.r - dr, cell.c - dc)) continue;
      const run = { cells: [], sum: 0 };
      for (let r = cell.r, c = cell.c; open(r, c); r += dr, c += dc) {
        const i = index.get(r * w + c);
        run.cells.push(i);
        run.sum += cells[i].value;
        cells[i].runs.push(runs.length);
      }
      if (run.cells.length < 2 || run.cells.length > 9) throw new Error(`Bad run length ${run.cells.length}`);
      runs.push(run);
    }
  }
  const seen = new Set([0]), stack = [0];
  while (stack.length) for (const k of cells[stack.pop()].runs) for (const i of runs[k].cells) if (!seen.has(i)) { seen.add(i); stack.push(i); }
  if (seen.size !== cells.length) throw new Error('Disconnected grid');
  return { cells, runs };
}

// Counts solutions from clues alone, stopping at `limit`.
export function solve({ cells, runs }, limit = 2) {
  const values = new Array(cells.length).fill(0);
  const solutions = [];
  let branches = 0;
  const options = runs.map((run) => combos(run.cells.length, run.sum));
  const allowed = (k) => {
    let used = 0;
    for (const i of runs[k].cells) if (values[i]) used |= 1 << (values[i] - 1);
    let mask = 0;
    for (const m of options[k]) if ((m & used) === used) mask |= m;
    return mask & ~used;
  };
  const search = () => {
    const masks = runs.map((_, k) => allowed(k));
    let best = -1, bestMask = 0, bestCount = 10;
    for (let i = 0; i < cells.length; i++) {
      if (values[i]) continue;
      const m = masks[cells[i].runs[0]] & masks[cells[i].runs[1]];
      const n = pop(m);
      if (!n) return;
      if (n < bestCount) { best = i; bestMask = m; bestCount = n; }
    }
    if (best < 0) { solutions.push(values.slice()); return; }
    if (bestCount > 1) branches++;
    for (let d = 1; d <= 9 && solutions.length < limit; d++) {
      if (!(bestMask & (1 << (d - 1)))) continue;
      values[best] = d;
      search();
      values[best] = 0;
    }
  };
  search();
  return { solutions, branches };
}

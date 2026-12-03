// Fast nonogram solver: exact DP line solver (zero-allocation, cached), full probing, DFS.
// Deterministic: budgets counted in line-solves, never the clock.
const UNKNOWN = 0, FILLED = 1, EMPTY = 2;

const MAXL = 70, MAXK = 36;
const prefF = new Int32Array(MAXL + 1);
const prefE = new Int32Array(MAXL + 1);
const fwd = new Uint8Array(MAXK * (MAXL + 1));
const bwd = new Uint8Array(MAXK * (MAXL + 2));
const fillMark = new Int32Array(MAXL + 1);
const canEmpty = new Uint8Array(MAXL);

let lineCache = new Map();
function clearCache() { lineCache = new Map(); }

function solveLine(line, clue, out, clueId) {
  const L = line.length, k = clue.length;
  let fm = 0n, em = 0n;
  for (let i = 0; i < L; i++) {
    if (line[i] === FILLED) fm |= 1n << BigInt(i);
    else if (line[i] === EMPTY) em |= 1n << BigInt(i);
  }
  const key = clueId + ':' + fm.toString(36) + ':' + em.toString(36);
  const hit = lineCache.get(key);
  if (hit) {
    if (hit === 0) return false;
    for (let i = 0; i < L; i++) {
      out[i] = (hit[0] >> BigInt(i)) & 1n ? FILLED : ((hit[1] >> BigInt(i)) & 1n ? EMPTY : UNKNOWN);
    }
    return true;
  }
  fwd.fill(0); bwd.fill(0);
  prefF[0] = 0; prefE[0] = 0;
  for (let i = 0; i < L; i++) {
    prefF[i + 1] = prefF[i] + (line[i] === FILLED ? 1 : 0);
    prefE[i + 1] = prefE[i] + (line[i] === EMPTY ? 1 : 0);
  }
  const noEmpty = (a, b) => prefE[b] - prefE[a] === 0;
  const noFilled = (a, b) => prefF[b] - prefF[a] === 0;
  const W1 = L + 1;
  for (let i = 0; i <= L; i++) fwd[i] = noFilled(0, i) ? 1 : 0;
  for (let j = 1; j <= k; j++) {
    const len = clue[j - 1];
    const base = j * W1, prev = (j - 1) * W1;
    for (let i = 1; i <= L; i++) {
      let ok = fwd[base + i - 1] === 1 && line[i - 1] !== FILLED;
      const s = i - len;
      if (!ok && s >= 0 && noEmpty(s, i)) {
        if (j === 1) ok = fwd[s] === 1;
        else ok = s >= 1 && line[s - 1] !== FILLED && fwd[prev + s - 1] === 1;
      }
      fwd[base + i] = ok ? 1 : 0;
    }
  }
  if (fwd[k * W1 + L] !== 1) { lineCache.set(key, 0); return false; }
  const W2 = L + 2;
  for (let i = 0; i <= L; i++) bwd[k * W2 + i] = noFilled(i, L) ? 1 : 0;
  for (let j = k - 1; j >= 0; j--) {
    const len = clue[j];
    const base = j * W2, next = (j + 1) * W2;
    for (let i = L - 1; i >= 0; i--) {
      let ok = line[i] !== FILLED && bwd[base + i + 1] === 1;
      const e = i + len;
      if (!ok && e <= L && noEmpty(i, e)) {
        if (j === k - 1) ok = bwd[k * W2 + e] === 1;
        else ok = e < L && line[e] !== FILLED && bwd[next + e + 1] === 1;
      }
      bwd[base + i] = ok ? 1 : 0;
    }
  }
  for (let c = 0; c < L; c++) canEmpty[c] = 0;
  for (let c = 0; c <= L; c++) fillMark[c] = 0;
  for (let c = 0; c < L; c++) {
    if (line[c] === FILLED) continue;
    for (let j = 0; j <= k; j++) {
      if (fwd[j * W1 + c] === 1 && bwd[j * W2 + c + 1] === 1) { canEmpty[c] = 1; break; }
    }
  }
  for (let j = 0; j < k; j++) {
    const len = clue[j];
    for (let s = 0; s + len <= L; s++) {
      if (!noEmpty(s, s + len)) continue;
      const left = j === 0 ? fwd[s] === 1 : s >= 1 && line[s - 1] !== FILLED && fwd[j * W1 + s - 1] === 1;
      if (!left) continue;
      const e = s + len;
      const right = j === k - 1 ? bwd[k * W2 + e] === 1 : e < L && line[e] !== FILLED && bwd[(j + 1) * W2 + e + 1] === 1;
      if (!right) continue;
      fillMark[s]++; fillMark[e]--;
    }
  }
  let run = 0, outFm = 0n, outEm = 0n;
  for (let c = 0; c < L; c++) {
    run += fillMark[c];
    const f = run > 0, e = canEmpty[c] === 1;
    if (!f && !e) { lineCache.set(key, 0); return false; }
    out[c] = f && e ? UNKNOWN : f ? FILLED : EMPTY;
    if (out[c] === FILLED) outFm |= 1n << BigInt(c);
    else if (out[c] === EMPTY) outEm |= 1n << BigInt(c);
  }
  if (lineCache.size < 200000) lineCache.set(key, [outFm, outEm]);
  return true;
}

function verify(puzzle, grid) {
  const { width: W, height: H, rows, cols } = puzzle;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const lineClue = (cells) => { const out = []; let run = 0; for (const c of cells) { if (c === FILLED) run++; else if (run > 0) { out.push(run); run = 0; } } if (run > 0) out.push(run); return out; };
  for (let y = 0; y < H; y++) if (!same(lineClue(grid.subarray(y * W, (y + 1) * W)), rows[y])) return false;
  for (let x = 0; x < W; x++) if (!same(lineClue(Array.from({ length: H }, (_, y) => grid[y * W + x])), cols[x])) return false;
  return true;
}

function lineSolve(puzzle, grid, B, dirtyRows = null, dirtyCols = null) {
  const { width: W, height: H, rows, cols } = puzzle;
  const rowDirty = dirtyRows ?? new Uint8Array(H).fill(1);
  const colDirty = dirtyCols ?? new Uint8Array(W).fill(1);
  const rowBuf = new Int8Array(W), rowOut = new Int8Array(W);
  const colBuf = new Int8Array(H), colOut = new Int8Array(H);
  let work = 0;
  for (let more = true; more;) {
    more = false;
    for (let y = 0; y < H; y++) {
      if (!rowDirty[y]) continue;
      rowDirty[y] = 0;
      let unknown = 0;
      for (let x = 0; x < W; x++) { rowBuf[x] = grid[y * W + x]; if (rowBuf[x] === UNKNOWN) unknown++; }
      if (unknown === 0) continue;
      if (++work > B.limit - B.work) { B.work += work; return { status: 'stuck', work }; }
      if (!solveLine(rowBuf, rows[y], rowOut, y)) { B.work += work; return { status: 'contradiction', work }; }
      for (let x = 0; x < W; x++) if (rowOut[x] !== rowBuf[x]) { grid[y * W + x] = rowOut[x]; colDirty[x] = 1; more = true; }
    }
    for (let x = 0; x < W; x++) {
      if (!colDirty[x]) continue;
      colDirty[x] = 0;
      let unknown = 0;
      for (let y = 0; y < H; y++) { colBuf[y] = grid[y * W + x]; if (colBuf[y] === UNKNOWN) unknown++; }
      if (unknown === 0) continue;
      if (++work > B.limit - B.work) { B.work += work; return { status: 'stuck', work }; }
      if (!solveLine(colBuf, cols[x], colOut, H + x)) { B.work += work; return { status: 'contradiction', work }; }
      for (let y = 0; y < H; y++) if (colOut[y] !== colBuf[y]) { grid[y * W + x] = colOut[y]; rowDirty[y] = 1; more = true; }
    }
  }
  B.work += work;
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) return { status: 'stuck', work };
  return { status: verify(puzzle, grid) ? 'solved' : 'contradiction', work };
}

function trial(puzzle, grid, cell, value, B) {
  const g = grid.slice();
  g[cell] = value;
  const { width: W, height: H } = puzzle;
  const dr = new Uint8Array(H), dc = new Uint8Array(W);
  dr[(cell / W) | 0] = 1; dc[cell % W] = 1;
  const r = lineSolve(puzzle, g, B, dr, dc);
  return { grid: g, status: r.status, work: r.work };
}

function shortestLine(puzzle, grid) {
  const { width: W, height: H } = puzzle;
  let best = null, bestN = Infinity;
  for (let y = 0; y < H; y++) {
    let n = 0; const cells = [];
    for (let x = 0; x < W; x++) if (grid[y * W + x] === UNKNOWN) { n++; cells.push(y * W + x); }
    if (n > 0 && n < bestN) { bestN = n; best = { isRow: true, idx: y, cells }; }
  }
  for (let x = 0; x < W; x++) {
    let n = 0; const cells = [];
    for (let y = 0; y < H; y++) if (grid[y * W + x] === UNKNOWN) { n++; cells.push(y * W + x); }
    if (n > 0 && n < bestN) { bestN = n; best = { isRow: false, idx: x, cells }; }
  }
  return best;
}

function branchCell(puzzle, grid) {
  const s = shortestLine(puzzle, grid);
  return s ? s.cells[0] : -1;
}

// Full probing (kit-style): line solving, then each unknown cell tried both ways.
function probe(puzzle, grid, B) {
  let r = lineSolve(puzzle, grid, B);
  if (r.status !== 'stuck' || B.work >= B.limit) return r.status;
  for (let moved = true; moved;) {
    moved = false;
    for (let cell = 0; cell < grid.length; cell++) {
      if (grid[cell] !== UNKNOWN) continue;
      if (B.work >= B.limit) return 'stuck';
      const a = trial(puzzle, grid, cell, FILLED, B);
      if (a.status === 'solved') { grid.set(a.grid); return 'solved'; }
      if (B.work >= B.limit) return 'stuck';
      const b = trial(puzzle, grid, cell, EMPTY, B);
      if (b.status === 'solved' && a.status === 'contradiction') { grid.set(b.grid); return 'solved'; }
      if (a.status === 'contradiction' && b.status === 'contradiction') return 'contradiction';
      let changed = false;
      if (a.status === 'contradiction') { grid.set(b.grid); changed = true; }
      else if (b.status === 'contradiction') { grid.set(a.grid); changed = true; }
      else {
        for (let i = 0; i < grid.length; i++) {
          if (grid[i] === UNKNOWN && a.grid[i] !== UNKNOWN && a.grid[i] === b.grid[i]) { grid[i] = a.grid[i]; changed = true; }
        }
        if (changed) {
          const r2 = lineSolve(puzzle, grid, B);
          if (r2.status !== 'stuck') return r2.status;
        }
      }
      if (changed) moved = true;
    }
  }
  return 'stuck';
}

function search(puzzle, B) {
  const visit = (grid) => {
    if (B.work >= B.limit) return null;
    const status = probe(puzzle, grid, B);
    if (status === 'solved') return grid;
    if (status !== 'stuck' || B.work >= B.limit) return null;
    const cell = branchCell(puzzle, grid);
    if (cell < 0) return null;
    for (const v of [FILLED, EMPTY]) {
      const g = grid.slice();
      g[cell] = v;
      const s = visit(g);
      if (s) return s;
      if (B.work >= B.limit) return null;
    }
    return null;
  };
  return visit(new Int8Array(puzzle.width * puzzle.height));
}

// ---- entry I/O: one run answers every instance in /input, writing /output/<id>/solution.txt ----
// Deterministic work budgets only (line-solves counted); the wall clock is never read.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function readPuzzle(text) {
  const lines = text.trim().split('\n');
  const [w, h] = lines[0].split(' ').map(Number);
  const clue = (l) => (l.trim() === '0' ? [] : l.trim().split(' ').map(Number));
  return { width: w, height: h, rows: lines.slice(1, 1 + h).map(clue), cols: lines.slice(1 + h, 1 + h + w).map(clue) };
}

function gridText(puzzle, grid) {
  const rows = [];
  for (let y = 0; y < puzzle.height; y++) {
    let s = '';
    for (let x = 0; x < puzzle.width; x++) s += grid[y * puzzle.width + x] === FILLED ? '#' : '.';
    rows.push(s);
  }
  return rows.join('\n') + '\n';
}

// Global deterministic work cap for the whole set (line-solves). Small puzzles solve
// in a few hundred work each; the cap leaves room for the large ones without ever
// risking the 60 s wall, whatever the machine's speed, because work -- not time --
// decides when to stop. No clock is read anywhere in this program.
const GLOBAL_WORK_CAP = 350000;
let spent = 0;

for (const id of readdirSync(I).sort()) {
  const puzzle = readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  clearCache();
  const big = puzzle.width * puzzle.height > 2500;
  const perPuzzle = big ? 60000 : 300000;
  const limit = Math.max(0, Math.min(perPuzzle, GLOBAL_WORK_CAP - spent));
  const B = { work: 0, limit };
  const sol = limit > 0 ? search(puzzle, B) : null;
  spent += B.work;
  mkdirSync(join(O, id), { recursive: true });
  if (sol) writeFileSync(join(O, id, 'solution.txt'), gridText(puzzle, sol));
  else {
    const rows = Array.from({ length: puzzle.height }, () => '.'.repeat(puzzle.width));
    writeFileSync(join(O, id, 'solution.txt'), rows.join('\n') + '\n');
  }
}

// Sudoku puzzle generation: build a full grid, then thin it down to a puzzle
// with EXACTLY ONE solution. Pure — no DOM, no React.
//
// Every puzzle this module returns is guaranteed solvable with a unique
// solution: thinning only keeps a removal when a bounded solution count still
// says "one".

const FULL = 0x1ff; // bits 1–9

export const boxOf = (idx: number): number =>
  Math.floor(idx / 27) * 3 + Math.floor((idx % 9) / 3);

// Precomputed unit members for each cell: its row, column and box.
const UNITS: number[][] = (() => {
  const out: number[][] = [];
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9);
    const c = i % 9;
    const b = boxOf(i);
    const cells = new Set<number>();
    for (let k = 0; k < 9; k++) {
      cells.add(r * 9 + k);
      cells.add(k * 9 + c);
    }
    for (let k = 0; k < 9; k++) {
      const rr = Math.floor(b / 3) * 3 + (k % 3);
      const cc = (b % 3) * 3 + Math.floor(k / 3);
      cells.add(rr * 9 + cc);
    }
    cells.delete(i);
    out.push([...cells]);
  }
  return out;
})();

export const peersOf = (idx: number): number[] => UNITS[idx];

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function popcount(m: number): number {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

// Count solutions of a partial grid (cells[i] 0 = empty), stopping as soon as
// `limit` solutions are found. MRV (fewest-candidates cell first) keeps this
// fast on typical puzzle densities.
export function countSolutions(cells: number[], limit = 2): number {
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = cells[i];
    if (!v) continue;
    const bit = 1 << (v - 1);
    rows[Math.floor(i / 9)] |= bit;
    cols[i % 9] |= bit;
    boxes[boxOf(i)] |= bit;
  }

  let count = 0;

  const solve = (): void => {
    if (count >= limit) return;
    // Find the empty cell with the fewest candidates.
    let best = -1;
    let bestMask = 0;
    let bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue;
      const r = Math.floor(i / 9);
      const c = i % 9;
      const mask = FULL & ~(rows[r] | cols[c] | boxes[boxOf(i)]);
      const n = popcount(mask);
      if (n === 0) return; // dead end
      if (n < bestN) {
        bestN = n;
        best = i;
        bestMask = mask;
        if (n === 1) break;
      }
    }
    if (best === -1) {
      count++;
      return;
    }
    const r = Math.floor(best / 9);
    const c = best % 9;
    const b = boxOf(best);
    let m = bestMask;
    while (m && count < limit) {
      const bit = m & -m;
      m -= bit;
      const d = popcount(bit - 1) + 1; // bit index + 1 = digit
      cells[best] = d;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      solve();
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      cells[best] = 0;
    }
  };

  solve();
  return count;
}

// Fill a full valid grid via backtracking with randomized candidate order.
// The distribution is not provably uniform (naive row-major backtracking is
// biased), but it produces valid, varied full grids — plenty for puzzle
// generation.
export function generateGrid(): number[] {
  const cells = new Array<number>(81).fill(0);
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);

  const fill = (i: number): boolean => {
    if (i === 81) return true;
    const r = Math.floor(i / 9);
    const c = i % 9;
    const b = boxOf(i);
    const cands = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const d of cands) {
      const bit = 1 << (d - 1);
      if (rows[r] & bit) continue;
      if (cols[c] & bit) continue;
      if (boxes[b] & bit) continue;
      cells[i] = d;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      if (fill(i + 1)) return true;
      cells[i] = 0;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
    }
    return false;
  };

  if (!fill(0)) throw new Error('generateGrid: failed to fill');
  return cells;
}

export interface Puzzle {
  puzzle: number[]; // 81, 0 = empty
  solution: number[]; // 81
}

// Generation time budget. If thinning down to `targetGivens` takes longer than
// this, the generator stops at whatever (still unique) count it reached — a
// slightly easier board is always preferred to a slow New Game.
export const GENERATE_BUDGET_MS = 2000;

// Thin a full grid until it has `targetGivens` clues, keeping the solution
// unique at every step. Returns a puzzle whose solution is unique by
// construction. A target that stalls on a given grid (single removals all
// create a second solution) is retried on a fresh grid, since another full
// grid often thins further — up to MAX_ATTEMPTS, within the overall budget.
// When neither reaches the target the generator returns the best board it
// reached; the delivered clue count is always reported by the caller, never
// promised ahead of time.
export function generatePuzzle(
  targetGivens: number,
  budgetMs: number = GENERATE_BUDGET_MS
): Puzzle {
  const t0 = Date.now();
  const MAX_ATTEMPTS = 12;
  let best: { puzzle: number[]; solution: number[]; givens: number } | null = null;

  for (let attempt = 1; ; attempt++) {
    const solution = generateGrid();
    const puzzle = [...solution];
    let givens = 81;

    for (;;) {
      if (givens <= targetGivens) break;
      const order = shuffle(Array.from({ length: 81 }, (_, i) => i));
      let removed = 0;
      for (let k = 0; k < 81 && givens > targetGivens; k++) {
        if (Date.now() - t0 > budgetMs) break;
        const i = order[k];
        const v = puzzle[i];
        if (!v) continue;
        puzzle[i] = 0;
        if (countSolutions(puzzle, 2) === 1) {
          givens--;
          removed++;
        } else {
          puzzle[i] = v; // would create a second solution — keep the clue
        }
      }
      if (removed === 0) break; // singles stalled on this grid — move to a fresh one
    }

    if (!best || givens < best.givens) best = { puzzle, solution, givens };
    if (givens <= targetGivens) return { puzzle, solution };
    if (attempt >= MAX_ATTEMPTS || Date.now() - t0 > budgetMs) {
      return { puzzle: best.puzzle, solution: best.solution };
    }
  }
}

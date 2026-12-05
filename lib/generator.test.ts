import { describe, expect, it } from 'vitest';
import { countSolutions, generateGrid, generatePuzzle, peersOf } from './generator';

// Every row, column and box of the board, as cell indices — the unit list a
// valid solution must be a permutation on.
function units(): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < 9; r++) out.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c++) out.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let b = 0; b < 9; b++) {
    out.push(
      Array.from(
        { length: 9 },
        (_, k) =>
          (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + ((b % 3) * 3 + (k % 3))
      )
    );
  }
  return out;
}

const UNITS = units();

function expectValidGrid(grid: number[]): void {
  for (const unit of UNITS) {
    expect(new Set(unit.map((i) => grid[i])).size).toBe(9);
  }
}

describe('countSolutions', () => {
  it('counts exactly one for a full valid grid', () => {
    expect(countSolutions(generateGrid(), 5)).toBe(1);
  });

  it('stops at the limit on an empty grid', () => {
    expect(countSolutions(new Array<number>(81).fill(0), 2)).toBe(2);
  });
});

describe('generateGrid', () => {
  it('builds valid full grids', () => {
    for (let run = 0; run < 3; run++) {
      expectValidGrid(generateGrid());
    }
  });
});

describe('peersOf', () => {
  it('gives every cell its 20 peers, symmetrically, without itself', () => {
    for (let i = 0; i < 81; i++) {
      const peers = peersOf(i);
      expect(peers).toHaveLength(20);
      expect(peers).not.toContain(i);
      for (const p of peers) expect(peersOf(p)).toContain(i);
    }
  });

  it('covers exactly the row, column and box of a cell', () => {
    // Cell 40: row 4, column 4, box 4 (rows 3–5 × columns 3–5).
    const peers = new Set(peersOf(40));
    for (let k = 0; k < 9; k++) {
      if (k !== 4) expect(peers.has(36 + k)).toBe(true); // row 4
      if (k !== 4) expect(peers.has(k * 9 + 4)).toBe(true); // column 4
    }
    for (const idx of [30, 31, 32, 39, 41, 48, 49, 50]) {
      expect(peers.has(idx)).toBe(true); // the rest of box 4
    }
    expect(peers.has(0)).toBe(false);
    expect(peers.size).toBe(20);
  });
});

describe('generatePuzzle', () => {
  for (const target of [23, 28, 34, 41]) {
    it(`delivers unique-solution puzzles at or below ${target} givens`, () => {
      for (let run = 0; run < 3; run++) {
        const { puzzle, solution } = generatePuzzle(target);
        // The whole point: exactly one solution, by construction.
        expect(countSolutions([...puzzle], 3)).toBe(1);
        expectValidGrid(solution);
        // Clues agree with the solution, and the delivered count never
        // exceeds the target (it may fall short — the budget can cut thinning
        // early, and the caller reports what was actually delivered).
        let clues = 0;
        for (let i = 0; i < 81; i++) {
          if (puzzle[i]) {
            clues++;
            expect(puzzle[i]).toBe(solution[i]);
          }
        }
        expect(clues).toBeLessThanOrEqual(target);
        expect(clues).toBeGreaterThan(0);
      }
    });
  }

  it('stays far inside a generous ceiling even at the sparsest target', () => {
    // The 2 s budget is advisory (checked between removals, not inside a
    // solution count); in practice a 23-clue board generates in tens of
    // milliseconds. This guards against hangs, not against the budget itself.
    const t0 = Date.now();
    generatePuzzle(23);
    expect(Date.now() - t0).toBeLessThan(10_000);
  });
});
import { describe, expect, it } from 'vitest';
import type { CellState, GameState } from './types';
import {
  applyHint,
  clearTransientFlags,
  createBlankGame,
  createGame,
  eraseCell,
  setDigit,
  setNotesMode,
  setSelection,
  toggleNote,
} from './game';
import { DIFFICULTIES } from './difficulty';

// A hand-built board for deterministic rule tests: every cell empty, and a
// column-cycling "solution" (the rules only compare values against it — they
// never validate that it is a real sudoku). Cell 40 is row 4, column 4; its
// peers include 37 (row), 13 (column) and the box cells 30–50, while 0 and 80
// are not peers of it.
function blankState(over: Partial<GameState> = {}): GameState {
  const grid: CellState[][] = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => ({ value: 0, given: false, notes: 0 }))
  );
  return {
    difficulty: 'easy',
    givens: 0,
    grid,
    solution: Array.from({ length: 81 }, (_, i) => (i % 9) + 1),
    selection: null,
    notesMode: false,
    lastDigit: 1,
    errors: 0,
    hintsUsed: 0,
    timer: 0,
    started: false,
    won: false,
    gameId: 1,
    ...over,
  };
}

const at = (s: GameState, idx: number): CellState =>
  s.grid[Math.floor(idx / 9)][idx % 9];

// solution[40] = 40 % 9 + 1 = 5.
const SOLUTION_40 = 5;

describe('setDigit', () => {
  it('places a value, starts the game and remembers the digit', () => {
    const s = setDigit(blankState(), 40, 5, true);
    expect(at(s, 40).value).toBe(5);
    expect(s.started).toBe(true);
    expect(s.lastDigit).toBe(5);
    expect(s.errors).toBe(0);
    expect(s.won).toBe(false);
  });

  it('is a no-op on a given cell', () => {
    const base = blankState();
    base.grid[0][0] = { value: 7, given: true, notes: 0 };
    expect(setDigit(base, 0, 3, true)).toBe(base);
  });

  it('rejects digits outside 1–9', () => {
    const s = blankState();
    expect(setDigit(s, 40, 0, true)).toBe(s);
    expect(setDigit(s, 40, 10, true)).toBe(s);
  });

  it('is a no-op when nothing would change', () => {
    const s = setDigit(blankState(), 40, SOLUTION_40, true);
    expect(setDigit(s, 40, SOLUTION_40, true)).toBe(s);
  });

  it('counts a newly typed wrong digit once, and only once', () => {
    let s = setDigit(blankState(), 40, 6, true); // wrong
    expect(s.errors).toBe(1);
    expect(at(s, 40).wrong).toBe(true);
    s = setDigit(s, 40, 7, true); // another wrong digit
    expect(s.errors).toBe(2);
    s = setDigit(s, 40, SOLUTION_40, true); // corrected
    expect(s.errors).toBe(2); // the mistake stays counted
    expect(at(s, 40).wrong).toBe(false);
  });

  it('wins exactly when the last correct cell lands', () => {
    let s = blankState({ started: true });
    for (let i = 0; i < 81; i++) {
      s = setDigit(s, i, s.solution[i], true);
      if (i < 80) expect(s.won).toBe(false);
    }
    expect(s.won).toBe(true);
    expect(s.errors).toBe(0);
  });

  it('in notes mode, toggles a note instead of placing on an empty cell', () => {
    const s = setDigit(blankState({ notesMode: true }), 40, 5, true);
    expect(at(s, 40).value).toBe(0);
    expect(at(s, 40).notes & (1 << 4)).toBeTruthy();
  });
});

describe('toggleNote', () => {
  it('toggles a digit on and off', () => {
    const on = toggleNote(blankState(), 40, 5);
    expect(at(on, 40).notes & (1 << 4)).toBeTruthy();
    expect(on.started).toBe(true);
    expect(on.lastDigit).toBe(5);
    const off = toggleNote(on, 40, 5);
    expect(at(off, 40).notes).toBe(0);
  });

  it('is a no-op on givens and on filled cells', () => {
    const base = blankState();
    base.grid[0][0] = { value: 7, given: true, notes: 0 };
    base.grid[0][1] = { value: 3, given: false, notes: 0 };
    expect(toggleNote(base, 0, 5)).toBe(base);
    expect(toggleNote(base, 1, 5)).toBe(base);
  });

  it('rejects digits outside 1–9', () => {
    const s = blankState();
    expect(toggleNote(s, 40, 0)).toBe(s);
    expect(toggleNote(s, 40, 10)).toBe(s);
  });
});

describe('auto-erase', () => {
  it('strips the placed digit from peers\' notes only', () => {
    let s = blankState();
    for (const idx of [37, 13, 0, 80]) s = toggleNote(s, idx, 5);
    s = setDigit(s, 40, SOLUTION_40, true);
    expect(at(s, 37).notes & (1 << 4)).toBe(0); // row peer
    expect(at(s, 13).notes & (1 << 4)).toBe(0); // column peer
    expect(at(s, 0).notes & (1 << 4)).toBeTruthy(); // not a peer
    expect(at(s, 80).notes & (1 << 4)).toBeTruthy(); // not a peer
  });

  it('leaves notes alone when auto-erase is off', () => {
    let s = toggleNote(blankState(), 37, 5);
    s = setDigit(s, 40, SOLUTION_40, false);
    expect(at(s, 37).notes & (1 << 4)).toBeTruthy();
  });

  it('does not strip when the cell only gains a note (no value placed)', () => {
    let s = toggleNote(blankState(), 37, 5);
    s = toggleNote(s, 40, 6);
    expect(at(s, 37).notes & (1 << 4)).toBeTruthy();
  });
});

describe('eraseCell', () => {
  it('clears value and wrong flag; the error count stays (cumulative)', () => {
    let s = setDigit(blankState(), 40, 6, true); // wrong (solution is 5)
    expect(s.errors).toBe(1);
    s = eraseCell(s, 40);
    expect(at(s, 40).value).toBe(0);
    expect(at(s, 40).wrong).toBe(false);
    expect(s.errors).toBe(1);
  });

  it('clears notes on an otherwise empty cell', () => {
    const s = eraseCell(toggleNote(blankState(), 40, 5), 40);
    expect(at(s, 40).notes).toBe(0);
  });

  it('is a no-op on givens and on truly empty cells', () => {
    const base = blankState();
    base.grid[0][0] = { value: 7, given: true, notes: 0 };
    expect(eraseCell(base, 0)).toBe(base);
    expect(eraseCell(base, 40)).toBe(base); // nothing to erase
  });
});

describe('applyHint', () => {
  it('fills the selected wrong cell with its solution value', () => {
    let s = setDigit(blankState(), 40, 6, true); // wrong
    s = setSelection(s, 40);
    s = applyHint(s, 3, true);
    expect(at(s, 40).value).toBe(SOLUTION_40);
    expect(at(s, 40).wrong).toBe(false);
    expect(s.hintsUsed).toBe(1);
    expect(s.errors).toBe(1); // the mistake stays counted
  });

  it('prefers an empty selected cell', () => {
    const s = applyHint(setSelection(blankState(), 40), 3, true);
    expect(at(s, 40).value).toBe(SOLUTION_40);
    expect(s.hintsUsed).toBe(1);
  });

  it('skips a selected given and fills some unsolved cell instead', () => {
    const base = blankState();
    base.grid[0][0] = { value: 1, given: true, notes: 0 }; // solution[0] is 1
    const s = applyHint(setSelection(base, 0), 3, true);
    expect(at(s, 0).value).toBe(1); // the given is untouched
    expect(s.grid.flat().filter((c) => !c.given && c.value !== 0)).toHaveLength(1);
    expect(s.hintsUsed).toBe(1);
  });

  it('auto-erases the hinted digit from peers\' notes', () => {
    let s = toggleNote(blankState(), 37, SOLUTION_40);
    s = setSelection(s, 40);
    s = applyHint(s, 3, true);
    expect(at(s, 40).value).toBe(SOLUTION_40);
    expect(at(s, 37).notes & (1 << 4)).toBe(0);
  });

  it('refuses when no hints are left or the board is already solved', () => {
    const noHints = blankState();
    expect(applyHint(noHints, 0, true)).toBe(noHints);
    const full = blankState();
    for (let i = 0; i < 81; i++) {
      full.grid[Math.floor(i / 9)][i % 9] = { value: full.solution[i], given: false, notes: 0 };
    }
    expect(applyHint(full, 3, true)).toBe(full);
  });
});

describe('inputs after a win', () => {
  it('every transition is inert', () => {
    const won = blankState({ won: true, started: true });
    expect(setDigit(won, 40, 5, true)).toBe(won);
    expect(toggleNote(won, 40, 5)).toBe(won);
    expect(eraseCell(won, 40)).toBe(won);
    expect(setSelection(won, 5)).toBe(won);
    expect(applyHint(won, 3, true)).toBe(won);
  });
});

describe('selection and notes mode', () => {
  it('selects, clears, and no-ops on the same selection', () => {
    const s = setSelection(blankState(), 40);
    expect(s.selection).toBe(40);
    expect(setSelection(s, 40)).toBe(s);
    expect(setSelection(s, null).selection).toBe(null);
  });

  it('toggles notes mode idempotently', () => {
    const s = setNotesMode(blankState(), true);
    expect(s.notesMode).toBe(true);
    expect(setNotesMode(s, true)).toBe(s);
  });
});

describe('clearTransientFlags', () => {
  it('removes wrong/pop markers and keeps untouched cell identities', () => {
    const grid: CellState[][] = Array.from({ length: 9 }, (_, r) =>
      Array.from({ length: 9 }, (_, c) => {
        if (r === 0 && c === 0) return { value: 6, given: false, notes: 0, wrong: true, pop: 3 };
        if (r === 0 && c === 1) return { value: 2, given: false, notes: 0 };
        return { value: 0, given: false, notes: 0 };
      })
    );
    const out = clearTransientFlags(grid);
    expect(out[0][0]).toEqual({ value: 6, given: false, notes: 0, wrong: false, pop: 0 });
    expect(out[0][1]).toBe(grid[0][1]); // untouched cells keep their identity
    expect(out[1][0]).toBe(grid[1][0]);
  });
});

describe('createBlankGame / createGame', () => {
  it('createBlankGame is the deterministic empty stand-in', () => {
    const s = createBlankGame('easy', 0);
    expect(s.grid.flat().every((c) => c.value === 0 && !c.given)).toBe(true);
    expect(s.solution.every((v) => v === 0)).toBe(true);
    expect(s.started).toBe(false);
    expect(s.gameId).toBe(0);
  });

  it('createGame reports the clues it actually delivered', () => {
    const s = createGame('expert', DIFFICULTIES.expert, 7);
    const clues = s.grid.flat().filter((c) => c.given).length;
    expect(s.givens).toBe(clues);
    expect(clues).toBeGreaterThan(0);
    expect(clues).toBeLessThanOrEqual(DIFFICULTIES.expert.givens);
    expect(s.gameId).toBe(7);
    s.grid.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell.given) expect(cell.value).toBe(s.solution[r * 9 + c]);
      })
    );
  });
});
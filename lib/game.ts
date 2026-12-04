// Pure game rules as state transitions — copy-on-write, no DOM, no React.
// A transition either returns the previous state unchanged (no-op) or a new
// state where only the touched rows/cells are new objects, so memoized cells
// and undo snapshots stay cheap.

import type { BoardConfig, CellState, DifficultyName, GameState } from './types';
import { generatePuzzle } from './generator';
import { peersOf } from './generator';

const EMPTY = (value = 0): CellState => ({ value, given: false, notes: 0 });

// A deterministic stand-in board used for the first (server) render, so the
// HTML and the client's first pass agree before the real puzzle is generated
// on mount. Generation uses Math.random(), which would otherwise desync the
// server and client boards.
export function createBlankGame(difficulty: DifficultyName, gameId: number): GameState {
  const grid: CellState[][] = [];
  for (let r = 0; r < 9; r++) {
    const row: CellState[] = [];
    for (let c = 0; c < 9; c++) row.push(EMPTY());
    grid.push(row);
  }
  return {
    difficulty,
    givens: 0,
    grid,
    solution: Array.from({ length: 81 }, () => 0),
    selection: null,
    notesMode: false,
    lastDigit: 1,
    errors: 0,
    hintsUsed: 0,
    timer: 0,
    started: false,
    won: false,
    gameId,
  };
}

export function createGame(
  difficulty: DifficultyName,
  config: BoardConfig,
  gameId: number
): GameState {
  const { puzzle, solution } = generatePuzzle(config.givens);
  const grid: CellState[][] = [];
  for (let r = 0; r < 9; r++) {
    const row: CellState[] = [];
    for (let c = 0; c < 9; c++) {
      const v = puzzle[r * 9 + c];
      row.push(v ? { value: v, given: true, notes: 0 } : EMPTY());
    }
    grid.push(row);
  }
  // Report the clues actually delivered — the generator may reach a sparser
  // board than requested, and the board (and its custom best-time key) must
  // not claim more than it has.
  const givens = puzzle.filter((v) => v).length;
  return {
    difficulty,
    givens,
    grid,
    solution,
    selection: null,
    notesMode: false,
    lastDigit: 1,
    errors: 0,
    hintsUsed: 0,
    timer: 0,
    started: false,
    won: false,
    gameId,
  };
}

// Drop the one-shot animation markers so restoring an undo snapshot never
// replays a flash/pop.
export function clearTransientFlags(grid: CellState[][]): CellState[][] {
  return grid.map((row) =>
    row.map((cell) =>
      cell.wrong || cell.pop ? { ...cell, wrong: false, pop: 0 } : cell
    )
  );
}

// Clone grid + one cell (copy-on-write at row and cell granularity).
function withCell(
  grid: CellState[][],
  idx: number,
  next: CellState
): CellState[][] {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const row = grid[r].slice();
  row[c] = next;
  const out = grid.slice();
  out[r] = row;
  return out;
}

function isComplete(grid: CellState[][], solution: number[]): boolean {
  for (let i = 0; i < 81; i++) {
    if (grid[Math.floor(i / 9)][i % 9].value !== solution[i]) return false;
  }
  return true;
}

// The single entry point for typing a digit into the selected cell.
//  - notes mode + empty cell  -> toggles the pencil note for `digit`
//  - otherwise                -> places the value (clearing notes); a value
//    that isn't the solution is kept on the board, marked wrong (flash) and
//    counted in `errors`.
// `autoErase` strips the placed digit from the pencil notes of every peer.
export function setDigit(
  state: GameState,
  idx: number,
  digit: number,
  autoErase: boolean
): GameState {
  if (state.won || digit < 1 || digit > 9) return state;
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const cell = state.grid[r][c];
  if (cell.given) return state;

  let value = cell.value;
  let notes = cell.notes;
  if (state.notesMode && cell.value === 0) {
    notes = cell.notes ^ (1 << (digit - 1));
  } else {
    value = digit;
    notes = 0;
  }
  if (value === cell.value && notes === cell.notes) return state;

  const wrong = value !== 0 && state.solution[idx] !== value;
  const popped = value !== cell.value;
  let grid = withCell(state.grid, idx, {
    ...cell,
    value,
    notes,
    // One-shot markers: present only in this transition — any later update to
    // the cell recomputes them (so a corrected cell loses its red flash, and a
    // re-filled cell remounts its digit and replays the pop).
    wrong,
    pop: popped ? (cell.pop ?? 0) + 1 : 0,
  });

  if (autoErase && value !== cell.value) {
    const bit = 1 << (digit - 1);
    for (const p of peersOf(idx)) {
      const pr = Math.floor(p / 9);
      const pc = p % 9;
      const peer = grid[pr][pc];
      if (!peer.given && peer.value === 0 && peer.notes & bit) {
        grid = withCell(grid, p, { ...peer, notes: peer.notes & ~bit });
      }
    }
  }

  const errors = state.errors + (wrong && cell.value !== value ? 1 : 0);
  return {
    ...state,
    grid,
    errors,
    started: true,
    lastDigit: digit,
    won: !wrong && isComplete(grid, state.solution),
  };
}

// Right-click / long-press: toggle the pencil note for `digit` on the cell.
// Only works on empty, non-given cells.
export function toggleNote(state: GameState, idx: number, digit: number): GameState {
  if (state.won || digit < 1 || digit > 9) return state;
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const cell = state.grid[r][c];
  if (cell.given || cell.value !== 0) return state;
  const notes = cell.notes ^ (1 << (digit - 1));
  if (notes === cell.notes) return state;
  return {
    ...state,
    grid: withCell(state.grid, idx, { ...cell, notes, wrong: false, pop: 0 }),
    started: true,
    lastDigit: digit,
  };
}

// Clear the cell's value and notes (givens are protected).
export function eraseCell(state: GameState, idx: number): GameState {
  if (state.won) return state;
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const cell = state.grid[r][c];
  if (cell.given) return state;
  if (cell.value === 0 && cell.notes === 0 && !cell.wrong) return state;
  return {
    ...state,
    grid: withCell(state.grid, idx, { value: 0, given: false, notes: 0, wrong: false, pop: 0 }),
    started: true,
  };
}

export function setSelection(state: GameState, idx: number | null): GameState {
  if (state.won) return state;
  if (state.selection === idx) return state;
  return { ...state, selection: idx };
}

export function setNotesMode(state: GameState, on: boolean): GameState {
  if (state.notesMode === on) return state;
  return { ...state, notesMode: on };
}

// Fill one cell with its solution value. The selected cell (if it's empty or
// wrong) is preferred; otherwise a random unsolved cell is picked.
export function applyHint(state: GameState, hintsLeft: number): GameState {
  if (state.won || hintsLeft <= 0) return state;

  let target = -1;
  if (
    state.selection != null &&
    !state.grid[Math.floor(state.selection / 9)][state.selection % 9].given &&
    state.grid[Math.floor(state.selection / 9)][state.selection % 9].value !==
      state.solution[state.selection]
  ) {
    target = state.selection;
  } else {
    const empty: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (state.grid[Math.floor(i / 9)][i % 9].value !== state.solution[i]) empty.push(i);
    }
    if (empty.length === 0) return state;
    target = empty[Math.floor(Math.random() * empty.length)];
  }

  const r = Math.floor(target / 9);
  const c = target % 9;
  const cell = state.grid[r][c];
  return {
    ...state,
    grid: withCell(state.grid, target, {
      ...cell,
      value: state.solution[target],
      notes: 0,
      wrong: false,
      pop: (cell.pop ?? 0) + 1,
    }),
    hintsUsed: state.hintsUsed + 1,
    started: true,
    won: isComplete(withCell(state.grid, target, { ...cell, value: state.solution[target], notes: 0, wrong: false }), state.solution),
  };
}

// Which cells hold a player-placed value that contradicts the solution.
// Drives the "highlight errors" option — it never touches givens.
export function errorCells(state: GameState): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < 81; i++) {
    const cell = state.grid[Math.floor(i / 9)][i % 9];
    if (!cell.given && cell.value !== 0 && cell.value !== state.solution[i]) out.add(i);
  }
  return out;
}

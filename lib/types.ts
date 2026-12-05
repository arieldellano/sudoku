// Shared domain types for the game. No DOM, no React.

export type DifficultyName = 'easy' | 'medium' | 'hard' | 'expert' | 'custom';

export interface BoardConfig {
  givens: number;
  label: string;
}

export interface CellState {
  value: number; // 0 = empty, 1–9
  given: boolean;
  notes: number; // bitmask, bit (d-1) = pencil note for digit d
  // Transient markers that drive one-shot CSS animations. They exist only in
  // the state produced by the transition that triggered them — any later
  // update to the cell recomputes them — and are never persisted. `pop` is an
  // incrementing counter (not a boolean) so re-filling a cell remounts the
  // digit and replays the pop animation genuinely.
  wrong?: boolean; // the moment a wrong value was typed (red flash)
  pop?: number; // the directly-placed value's placement count (scale pop)
}

export interface GameState {
  difficulty: DifficultyName;
  // Clues actually present on this board (also the record key for custom).
  givens: number;
  grid: CellState[][]; // 9x9
  solution: number[]; // 81
  selection: number | null; // 0–80, or null
  notesMode: boolean; // typing a digit writes/removes a pencil note
  lastDigit: number; // last digit used (right-click / long-press note target)
  errors: number; // wrong values typed this board
  hintsUsed: number;
  timer: number;
  // True once any move (value, note, erase or hint) has been made — the timer
  // starts, and a reload restores, only after that.
  started: boolean;
  won: boolean;
  // Bumped on every new board so view-layer effects (entrance cascade, timers)
  // can key off a fresh game without deep-comparing the grid.
  gameId: number;
}

// A best time plus who set it. `name` is null for an anonymous record — either
// the player skipped the prompt, or the record predates name tracking.
export interface BestRecord {
  time: number;
  name: string | null;
}

// Longest record-holder name kept; anything longer is truncated on save so the
// options dialog rows stay readable.
export const MAX_NAME_LENGTH = 14;

// Hints per board.
export const MAX_HINTS = 3;

// A record that has just been set and is waiting for the player to name it.
export interface PendingRecord {
  difficulty: DifficultyName;
  config: BoardConfig;
  time: number;
}

// A board-replacing action held back for confirmation while a game is in
// progress: 'restart' (R / the ↻ button) keeps the current difficulty without
// making it the remembered default, 'switch' (the difficulty bar) remembers
// the choice, and 'custom' starts the custom puzzle. Each confirms with the
// same side effects its ungated path has.
export type PendingReplace =
  | { kind: 'restart'; difficulty: DifficultyName }
  | { kind: 'switch'; difficulty: DifficultyName }
  | { kind: 'custom'; givens: number };

export interface Settings {
  defaultDifficulty: DifficultyName;
  highlightErrors: boolean;
  autoErase: boolean;
  undoEnabled: boolean;
  highlightPeers: boolean; // row / column / box of the selection
}

// localStorage persistence: the in-progress game (survives reloads), per-config
// best times, and the last-used custom givens count. All client-only and
// defensively wrapped so private-mode / disabled storage just plays without
// persistence.

import type {
  BestRecord,
  BoardConfig,
  CellState,
  DifficultyName,
  GameState,
  Settings,
} from './types';
import { MAX_NAME_LENGTH } from './types';
import { DIFFICULTIES, DEFAULT_CUSTOM, clampGivens } from './difficulty';
import { TIMER_CAP_SEC } from './format';

const SAVE_KEY = 'sudoku.save';
const CUSTOM_KEY = 'sudoku.custom';
const MUTED_KEY = 'sudoku.muted';
const SETTINGS_KEY = 'sudoku.settings';
const PLAYER_KEY = 'sudoku.player';

export const DEFAULT_SETTINGS: Settings = {
  defaultDifficulty: 'easy',
  highlightErrors: true,
  autoErase: true,
  undoEnabled: true,
  highlightPeers: true,
};

function ls(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

// ---- Custom puzzle config ---------------------------------------------------
export function loadCustomConfig(): BoardConfig {
  const store = ls();
  if (!store) return { ...DEFAULT_CUSTOM };
  try {
    const raw = store.getItem(CUSTOM_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM };
    const parsed = JSON.parse(raw);
    return { givens: clampGivens(parsed.givens), label: 'Custom' };
  } catch {
    return { ...DEFAULT_CUSTOM };
  }
}

export function saveCustomConfig(config: BoardConfig): void {
  const store = ls();
  if (!store) return;
  try {
    store.setItem(CUSTOM_KEY, JSON.stringify({ givens: config.givens }));
  } catch {
    /* ignore */
  }
}

// ---- Best times -------------------------------------------------------------
// Custom bests are keyed by their givens count so different custom puzzles keep
// separate records.
function bestKey(difficulty: DifficultyName, custom: BoardConfig): string {
  if (difficulty === 'custom') {
    return `sudoku.best.custom.${custom.givens}`;
  }
  return `sudoku.best.${difficulty}`;
}

// Trim a player-supplied name to something storable. Returns null for anything
// blank, so "no name" has exactly one representation.
export function normalizeName(name: string): string | null {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
  return clean || null;
}

// Records are stored as {"t":time,"n":name}. Records written before names
// existed are a bare number string, and still read fine as anonymous.
function parseBest(raw: string | null): BestRecord | null {
  if (!raw) return null;
  const legacy = Number(raw);
  // A best time is a positive duration; a stored zero/negative is corrupt.
  if (Number.isFinite(legacy) && legacy > 0) return { time: legacy, name: null };
  try {
    const parsed = JSON.parse(raw);
    // Same positive-duration guard as the legacy branch above.
    if (!parsed || typeof parsed.t !== 'number' || !Number.isFinite(parsed.t) || parsed.t <= 0)
      return null;
    return { time: parsed.t, name: typeof parsed.n === 'string' ? normalizeName(parsed.n) : null };
  } catch {
    return null;
  }
}

export function getBest(difficulty: DifficultyName, custom: BoardConfig): BestRecord | null {
  const store = ls();
  if (!store) return null;
  try {
    return parseBest(store.getItem(bestKey(difficulty, custom)));
  } catch {
    return null;
  }
}

export function setBest(
  difficulty: DifficultyName,
  custom: BoardConfig,
  time: number,
  name: string | null = null
): void {
  const store = ls();
  if (!store) return;
  try {
    store.setItem(bestKey(difficulty, custom), JSON.stringify({ t: time, n: name }));
  } catch {
    /* ignore */
  }
}

// Attach a name to an already-saved record. Guarded on the time so a stale
// prompt can never relabel a record someone else has since beaten.
export function setBestName(
  difficulty: DifficultyName,
  custom: BoardConfig,
  time: number,
  name: string | null
): boolean {
  const current = getBest(difficulty, custom);
  if (!current || current.time !== time) return false;
  setBest(difficulty, custom, time, name);
  return true;
}

// ---- Player name (prefilled into the new-record prompt) ---------------------
export function loadPlayerName(): string {
  const store = ls();
  if (!store) return '';
  try {
    return normalizeName(store.getItem(PLAYER_KEY) || '') || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  const store = ls();
  if (!store) return;
  try {
    const clean = normalizeName(name);
    if (clean) store.setItem(PLAYER_KEY, clean);
    else store.removeItem(PLAYER_KEY);
  } catch {
    /* ignore */
  }
}

// ---- Sound mute -------------------------------------------------------------
export function loadMuted(): boolean {
  const store = ls();
  if (!store) return false;
  try {
    return store.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  const store = ls();
  if (!store) return;
  try {
    store.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    /* ignore */
  }
}

// ---- Settings ----------------------------------------------------------------
export function loadSettings(): Settings {
  const store = ls();
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const dd = parsed.defaultDifficulty;
    const valid = dd === 'easy' || dd === 'medium' || dd === 'hard' || dd === 'expert' || dd === 'custom';
    return {
      defaultDifficulty: valid ? dd : DEFAULT_SETTINGS.defaultDifficulty,
      highlightErrors:
        typeof parsed.highlightErrors === 'boolean' ? parsed.highlightErrors : true,
      autoErase: typeof parsed.autoErase === 'boolean' ? parsed.autoErase : true,
      undoEnabled: typeof parsed.undoEnabled === 'boolean' ? parsed.undoEnabled : true,
      highlightPeers:
        typeof parsed.highlightPeers === 'boolean' ? parsed.highlightPeers : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  const store = ls();
  if (!store) return;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

// Clear the best-time records for the preset difficulties (custom bests are
// keyed by givens and left as-is).
export function clearBests(): void {
  const store = ls();
  if (!store) return;
  try {
    (['easy', 'medium', 'hard', 'expert'] as const).forEach((d) =>
      store.removeItem(`sudoku.best.${d}`)
    );
  } catch {
    /* ignore */
  }
}

// ---- In-progress game --------------------------------------------------------
interface SavePayload {
  v: 1;
  difficulty: DifficultyName;
  custom: { givens: number } | null;
  started: boolean;
  timer: number;
  errors: number;
  hintsUsed: number;
  won: boolean;
  notesMode: boolean;
  givens: string; // 81 x '0'|'1'
  values: string; // 81 x '0'-'9'
  // Three hex chars per cell — a 9-bit mask needs up to 0x1ff ("1ff"). Saves
  // written before the wider encoding are 162 chars (two per cell); both are
  // accepted on load so in-progress games survive the upgrade.
  notes: string;
  solution: string; // 81 x '1'-'9'
  lastDigit?: number; // right-click / long-press note target; absent in older saves
}

export function saveGame(state: GameState): void {
  const store = ls();
  if (!store) return;
  try {
    let givens = '';
    let values = '';
    let notes = '';
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = state.grid[r][c];
        givens += cell.given ? '1' : '0';
        values += String(cell.value);
        notes += (cell.notes & 0x1ff).toString(16).padStart(3, '0');
      }
    }
    const payload: SavePayload = {
      v: 1,
      difficulty: state.difficulty,
      custom:
        state.difficulty === 'custom' ? { givens: state.givens } : null,
      started: state.started,
      timer: state.timer,
      errors: state.errors,
      hintsUsed: state.hintsUsed,
      won: state.won,
      notesMode: state.notesMode,
      givens,
      values,
      notes,
      solution: state.solution.map(String).join(''),
      lastDigit: state.lastDigit,
    };
    store.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    /* storage unavailable / full — play without persistence */
  }
}

// Rebuild a saved game into a GameState. Returns null when there is nothing
// valid to restore.
export function loadGame(gameId: number): GameState | null {
  const store = ls();
  if (!store) return null;
  let data: SavePayload;
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || data.v !== 1) return null;

  if (data.difficulty === 'custom') {
    if (!data.custom) return null;
  } else if (!DIFFICULTIES[data.difficulty as Exclude<DifficultyName, 'custom'>]) {
    return null;
  }

  const n = 81;
  if (typeof data.givens !== 'string' || data.givens.length !== n) return null;
  if (typeof data.values !== 'string' || data.values.length !== n) return null;
  // 2 hex chars per cell in saves from before the wider encoding; 3 otherwise.
  const charsPerCell = data.notes?.length === 3 * n ? 3 : data.notes?.length === 2 * n ? 2 : 0;
  if (!charsPerCell) return null;
  if (typeof data.solution !== 'string' || data.solution.length !== n) return null;

  const solution: number[] = [];
  for (let i = 0; i < n; i++) {
    solution[i] = Number(data.solution[i]);
    if (solution[i] < 1 || solution[i] > 9) return null;
  }

  const grid: CellState[][] = [];
  for (let r = 0; r < 9; r++) {
    const row: CellState[] = [];
    for (let c = 0; c < 9; c++) {
      const i = r * 9 + c;
      const value = Number(data.values[i]);
      if (Number.isNaN(value) || value < 0 || value > 9) return null;
      row.push({
        value,
        given: data.givens[i] === '1',
        notes: parseInt(data.notes.slice(charsPerCell * i, charsPerCell * (i + 1)), 16) & 0x1ff,
      });
    }
    grid.push(row);
  }

  // The clue count must describe the board that was saved, not the request:
  // the generator can deliver fewer clues than asked (lib/generator.ts) and
  // saveGame stores the actual count. Counting the givens string keeps
  // state.givens — and the custom best-time key built from it — stable across
  // reloads, even for boards below CUSTOM_LIMITS.givens.min.
  let givenCount = 0;
  for (let i = 0; i < n; i++) {
    if (data.givens[i] === '1') givenCount++;
  }

  return {
    difficulty: data.difficulty,
    givens: givenCount,
    grid,
    solution,
    selection: null,
    notesMode: !!data.notesMode,
    errors: data.errors | 0,
    hintsUsed: data.hintsUsed | 0,
    timer: Math.max(0, Math.min(TIMER_CAP_SEC, data.timer | 0)),
    started: !!data.started,
    won: !!data.won,
    // Older saves have no lastDigit — default to a real digit so the
    // right-click / long-press note gesture works immediately after reload.
    lastDigit:
      typeof data.lastDigit === 'number' && data.lastDigit >= 1 && data.lastDigit <= 9
        ? data.lastDigit
        : 1,
    gameId,
  };
}

import { beforeEach, describe, expect, it } from 'vitest';
import type { CellState, GameState } from './types';
import { DEFAULT_CUSTOM } from './difficulty';
import { TIMER_CAP_SEC } from './format';
import {
  DEFAULT_SETTINGS,
  clearBests,
  getBest,
  loadCustomConfig,
  loadGame,
  loadMuted,
  loadPlayerName,
  loadSettings,
  normalizeName,
  saveCustomConfig,
  saveGame,
  saveMuted,
  savePlayerName,
  saveSettings,
  setBest,
  setBestName,
} from './persistence';

// persistence.ts guards every access on `typeof window !== 'undefined'` and
// wraps storage in try/catch — a Map-backed stub is all it needs. Set at
// module scope; the reads happen lazily inside the functions under test.
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
};

beforeEach(() => store.clear());

const PRESET_CFG = { givens: 0, label: '' }; // ignored for preset difficulties

// A hand-built game in progress: a given, a wrong value, a full 9-bit note
// mask, and non-default stats.
function midGame(): GameState {
  const grid: CellState[][] = Array.from({ length: 9 }, (_, r) =>
    Array.from({ length: 9 }, (_, c) => {
      const i = r * 9 + c;
      if (i === 0) return { value: 5, given: true, notes: 0 };
      if (i === 1) return { value: 6, given: false, notes: 0 };
      if (i === 40) return { value: 0, given: false, notes: 0x1ff };
      return { value: 0, given: false, notes: 0 };
    })
  );
  return {
    difficulty: 'custom',
    givens: 1,
    grid,
    solution: Array.from({ length: 81 }, (_, i) => (i % 9) + 1),
    selection: 40, // not persisted — the reload restores no selection
    notesMode: true,
    lastDigit: 7,
    errors: 2,
    hintsUsed: 1,
    timer: 123,
    started: true,
    won: false,
    gameId: 5,
  };
}

// A minimal valid save payload, for corruption tests to bend.
function validPayload(over: Record<string, unknown> = {}): string {
  return JSON.stringify({
    v: 1,
    difficulty: 'easy',
    custom: null,
    started: true,
    timer: 5,
    errors: 0,
    hintsUsed: 0,
    won: false,
    notesMode: false,
    givens: '0'.repeat(81),
    values: '0'.repeat(81),
    notes: '0'.repeat(243),
    solution: '1'.repeat(81),
    ...over,
  });
}

describe('saveGame / loadGame', () => {
  it('round-trips a game in progress', () => {
    const s = midGame();
    saveGame(s);
    const back = loadGame(99);
    expect(back).not.toBeNull();
    expect(back!.difficulty).toBe('custom');
    expect(back!.givens).toBe(1);
    expect(back!.timer).toBe(123);
    expect(back!.errors).toBe(2);
    expect(back!.hintsUsed).toBe(1);
    expect(back!.notesMode).toBe(true);
    expect(back!.lastDigit).toBe(7);
    expect(back!.started).toBe(true);
    expect(back!.won).toBe(false);
    expect(back!.gameId).toBe(99); // assigned by the loader, not the save
    expect(back!.selection).toBe(null);
    expect(back!.grid[0][0]).toEqual({ value: 5, given: true, notes: 0 });
    expect(back!.grid[4][4].notes).toBe(0x1ff); // the 3-hex encoding survives
    expect(back!.solution).toEqual(s.solution);
  });

  it('loads legacy saves with two hex chars per cell and no lastDigit', () => {
    store.set(
      'sudoku.save',
      validPayload({
        givens: '1'.repeat(81),
        notes: 'ff'.repeat(81),
        solution: '123456789'.repeat(9),
      })
    );
    const back = loadGame(3);
    expect(back).not.toBeNull();
    expect(back!.givens).toBe(81);
    expect(back!.grid[0][0].notes).toBe(0xff);
    expect(back!.lastDigit).toBe(1); // older saves default to a real digit
  });

  it('recomputes the givens count from the board, not the payload', () => {
    // A save whose stored custom givens disagrees with the board must not
    // shift the custom best-time key.
    store.set(
      'sudoku.save',
      validPayload({
        difficulty: 'custom',
        custom: { givens: 99 },
        givens: '11'.repeat(1) + '0'.repeat(79),
      })
    );
    const back = loadGame(1);
    expect(back!.givens).toBe(2);
  });

  it('clamps a corrupt timer into range', () => {
    store.set('sudoku.save', validPayload({ timer: -10 }));
    expect(loadGame(1)!.timer).toBe(0);
    store.set('sudoku.save', validPayload({ timer: 99999 }));
    expect(loadGame(1)!.timer).toBe(TIMER_CAP_SEC);
  });

  it('rejects corrupt saves', () => {
    const cases: string[] = [
      'not json',
      validPayload({ v: 2 }),
      validPayload({ difficulty: 'impossible' }),
      validPayload({ difficulty: 'custom', custom: null }),
      validPayload({ givens: '0'.repeat(80) }),
      validPayload({ notes: '0'.repeat(242) }),
      validPayload({ solution: '1'.repeat(80) + '0' }),
      validPayload({ values: 'a'.repeat(81) }),
    ];
    for (const raw of cases) {
      store.set('sudoku.save', raw);
      expect(loadGame(1), raw.slice(0, 48)).toBe(null);
    }
  });

  it('returns null with nothing stored', () => {
    expect(loadGame(1)).toBe(null);
  });
});

describe('best times', () => {
  it('reads legacy bare numbers as anonymous records', () => {
    store.set('sudoku.best.easy', '95');
    expect(getBest('easy', PRESET_CFG)).toEqual({ time: 95, name: null });
  });

  it('round-trips the named shape', () => {
    setBest('medium', PRESET_CFG, 120, 'Ariel');
    expect(getBest('medium', PRESET_CFG)).toEqual({ time: 120, name: 'Ariel' });
  });

  it('refuses to rename a record whose time has moved on', () => {
    setBest('medium', PRESET_CFG, 120, 'Ariel');
    expect(setBestName('medium', PRESET_CFG, 999, 'Stale')).toBe(false);
    expect(setBestName('medium', PRESET_CFG, 120, 'Renamed')).toBe(true);
    expect(getBest('medium', PRESET_CFG)!.name).toBe('Renamed');
  });

  it('keys custom records by their givens count', () => {
    setBest('custom', { givens: 25, label: 'Custom' }, 200, null);
    expect(getBest('custom', { givens: 25, label: 'Custom' })!.time).toBe(200);
    expect(getBest('custom', { givens: 26, label: 'Custom' })).toBe(null);
  });

  it('rejects non-positive stored times', () => {
    store.set('sudoku.best.hard', '{"t":-5,"n":"x"}');
    expect(getBest('hard', PRESET_CFG)).toBe(null);
    store.set('sudoku.best.hard', '0');
    expect(getBest('hard', PRESET_CFG)).toBe(null);
  });

  it('clears preset records but keeps custom ones', () => {
    setBest('easy', PRESET_CFG, 10, null);
    setBest('custom', { givens: 25, label: 'Custom' }, 20, null);
    clearBests();
    expect(getBest('easy', PRESET_CFG)).toBe(null);
    expect(getBest('custom', { givens: 25, label: 'Custom' })!.time).toBe(20);
  });
});

describe('settings', () => {
  it('round-trips', () => {
    saveSettings({
      defaultDifficulty: 'hard',
      highlightErrors: false,
      autoErase: false,
      undoEnabled: false,
      highlightPeers: false,
    });
    expect(loadSettings()).toEqual({
      defaultDifficulty: 'hard',
      highlightErrors: false,
      autoErase: false,
      undoEnabled: false,
      highlightPeers: false,
    });
  });

  it('falls back to defaults for corrupt or partial values', () => {
    store.set('sudoku.settings', '{"defaultDifficulty":"weird"}');
    const s = loadSettings();
    expect(s.defaultDifficulty).toBe(DEFAULT_SETTINGS.defaultDifficulty);
    expect(s.highlightErrors).toBe(true); // missing key → its default
  });

  it('accepts every difficulty as the default, custom included', () => {
    for (const d of ['easy', 'medium', 'hard', 'expert', 'custom'] as const) {
      saveSettings({ ...DEFAULT_SETTINGS, defaultDifficulty: d });
      expect(loadSettings().defaultDifficulty).toBe(d);
    }
  });
});

describe('custom config', () => {
  it('round-trips and clamps', () => {
    saveCustomConfig({ givens: 30, label: 'Custom' });
    expect(loadCustomConfig()).toEqual({ givens: 30, label: 'Custom' });
    store.set('sudoku.custom', '{"givens":999}');
    expect(loadCustomConfig().givens).toBe(36);
  });

  it('falls back to the default on corrupt data', () => {
    store.set('sudoku.custom', 'junk');
    expect(loadCustomConfig().givens).toBe(DEFAULT_CUSTOM.givens);
  });
});

describe('names and mute', () => {
  it('normalizes whitespace and length', () => {
    expect(normalizeName('  Ari   el ')).toBe('Ari el');
    expect(normalizeName('   ')).toBe(null);
    expect(normalizeName('x'.repeat(30))).toHaveLength(14);
  });

  it('remembers the player name, clearing it when blank', () => {
    savePlayerName('Ariel');
    expect(loadPlayerName()).toBe('Ariel');
    savePlayerName('  ');
    expect(loadPlayerName()).toBe('');
  });

  it('round-trips mute', () => {
    expect(loadMuted()).toBe(false);
    saveMuted(true);
    expect(loadMuted()).toBe(true);
  });
});
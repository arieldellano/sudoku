'use client';

// The single game hook: owns GameState, the timer, persistence, sound, best
// times and the win/entrance triggers. Components call its action methods
// (inputDigit / erase / select / hint / newGame / startCustom) and render its
// state.

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BestRecord,
  BoardConfig,
  DifficultyName,
  GameState,
  PendingRecord,
  PendingReplace,
} from '@/lib/types';
import { MAX_HINTS } from '@/lib/types';
import { TIMER_CAP_SEC } from '@/lib/format';
import { DEFAULT_CUSTOM, getConfig } from '@/lib/difficulty';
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
} from '@/lib/game';
import {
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
} from '@/lib/persistence';
import { ensureAudio, reviveAudio, setMuted, sound } from '@/lib/sound';

export interface UseGame {
  state: GameState;
  custom: BoardConfig;
  muted: boolean;
  best: BestRecord | null;
  isNewBest: boolean;
  pendingRecord: PendingRecord | null;
  pendingReplace: PendingReplace | null;
  playerName: string;
  dealNonce: number;
  winNonce: number;
  defaultDifficulty: DifficultyName;
  highlightErrors: boolean;
  autoErase: boolean;
  undoEnabled: boolean;
  highlightPeers: boolean;
  canUndo: boolean;
  newGame: (difficulty: DifficultyName) => void;
  chooseDifficulty: (difficulty: DifficultyName) => void;
  startCustom: (givens: number) => void;
  confirmReplace: () => void;
  cancelReplace: () => void;
  select: (idx: number | null) => void;
  inputDigit: (digit: number) => void;
  noteDigit: (idx: number) => void;
  eraseSelected: () => void;
  moveSelection: (dr: number, dc: number) => void;
  toggleNotesMode: () => void;
  hint: () => void;
  undo: () => void;
  nameRecord: (name: string) => void;
  skipRecordName: () => void;
  toggleMute: () => void;
  setDefaultDifficulty: (difficulty: DifficultyName) => void;
  setHighlightErrors: (value: boolean) => void;
  setAutoErase: (value: boolean) => void;
  setUndoEnabled: (value: boolean) => void;
  setHighlightPeers: (value: boolean) => void;
  refreshBest: () => void;
}

// How many moves back undo can reach. Snapshots share their untouched rows with
// the live grid (copy-on-write), so a deep stack stays cheap.
const MAX_UNDO = 100;

export function useGame(): UseGame {
  // The first render is a deterministic blank board: puzzle generation uses
  // Math.random(), and the server prerender and the client's first pass must
  // agree. The real board (or a saved game) replaces it on mount, below.
  const [state, setState] = useState<GameState>(() => createBlankGame('easy', 0));
  const [custom, setCustom] = useState<BoardConfig>(DEFAULT_CUSTOM);
  const [muted, setMutedState] = useState(false);
  const [best, setBestState] = useState<BestRecord | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [pendingRecord, setPendingRecord] = useState<PendingRecord | null>(null);
  const [pendingReplace, setPendingReplace] = useState<PendingReplace | null>(null);
  const [playerName, setPlayerNameState] = useState('');
  const [dealNonce, setDealNonce] = useState(0);
  const [winNonce, setWinNonce] = useState(0);
  const [defaultDifficulty, setDefaultDifficultyState] = useState<DifficultyName>('easy');
  const [highlightErrors, setHighlightErrorsState] = useState(true);
  const [autoErase, setAutoEraseState] = useState(true);
  const [undoEnabled, setUndoEnabledState] = useState(true);
  const [highlightPeers, setHighlightPeersState] = useState(true);
  const [canUndo, setCanUndo] = useState(false);

  // Refs so the stable action callbacks always see the latest values.
  const stateRef = useRef(state);
  stateRef.current = state;
  const customRef = useRef(custom);
  customRef.current = custom;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const highlightErrorsRef = useRef(highlightErrors);
  highlightErrorsRef.current = highlightErrors;
  const autoEraseRef = useRef(autoErase);
  autoEraseRef.current = autoErase;
  const defaultDifficultyRef = useRef(defaultDifficulty);
  defaultDifficultyRef.current = defaultDifficulty;
  const undoEnabledRef = useRef(undoEnabled);
  undoEnabledRef.current = undoEnabled;
  const highlightPeersRef = useRef(highlightPeers);
  highlightPeersRef.current = highlightPeers;
  const pendingRecordRef = useRef(pendingRecord);
  pendingRecordRef.current = pendingRecord;
  const pendingReplaceRef = useRef(pendingReplace);
  pendingReplaceRef.current = pendingReplace;
  // Undo stack of pre-move snapshots. In-memory only: a reload restores the
  // board but not its history.
  const historyRef = useRef<GameState[]>([]);
  const gameIdRef = useRef(0);
  const hydratedRef = useRef(false);
  // Cached restore payload. `undefined` = not attempted yet; read exactly once
  // so StrictMode's double-mount still restores the real game.
  const restoredRef = useRef<GameState | null | undefined>(undefined);
  // Cached initial fresh board, so StrictMode's double-mount doesn't generate
  // two puzzles (generation is the one thing that costs real time).
  const freshRef = useRef<GameState | null>(null);
  const nextGameId = () => (gameIdRef.current += 1);

  const apply = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // ---- Undo history ----------------------------------------------------------
  const pushHistory = useCallback((snapshot: GameState) => {
    if (!undoEnabledRef.current) return;
    const stack = historyRef.current;
    stack.push(snapshot);
    if (stack.length > MAX_UNDO) stack.shift();
    setCanUndo(true);
  }, []);

  const resetHistory = useCallback(() => {
    historyRef.current = [];
    setCanUndo(false);
  }, []);

  const persistSettings = useCallback(() => {
    saveSettings({
      defaultDifficulty: defaultDifficultyRef.current,
      highlightErrors: highlightErrorsRef.current,
      autoErase: autoEraseRef.current,
      undoEnabled: undoEnabledRef.current,
      highlightPeers: highlightPeersRef.current,
    });
  }, []);

  // ---- Mount: load prefs, restore a saved game, wire audio unlock ------------
  useEffect(() => {
    const m = loadMuted();
    setMuted(m);
    setMutedState(m);
    const c = loadCustomConfig();
    customRef.current = c;
    setCustom(c);
    const settings = loadSettings();
    setDefaultDifficultyState(settings.defaultDifficulty);
    defaultDifficultyRef.current = settings.defaultDifficulty;
    setHighlightErrorsState(settings.highlightErrors);
    highlightErrorsRef.current = settings.highlightErrors;
    setAutoEraseState(settings.autoErase);
    autoEraseRef.current = settings.autoErase;
    setUndoEnabledState(settings.undoEnabled);
    undoEnabledRef.current = settings.undoEnabled;
    setHighlightPeersState(settings.highlightPeers);
    highlightPeersRef.current = settings.highlightPeers;
    setPlayerNameState(loadPlayerName());

    // Only restore a board the player has actually engaged with (a move made).
    // An untouched board is discarded so the default difficulty applies.
    if (restoredRef.current === undefined) {
      const raw = loadGame(nextGameId());
      restoredRef.current = raw && raw.started ? raw : null;
    }
    const restored = restoredRef.current;
    if (restored) {
      if (restored.difficulty === 'custom') {
        const actual: BoardConfig = { givens: restored.givens, label: 'Custom' };
        customRef.current = actual;
        setCustom(actual);
        saveCustomConfig(actual);
      }
      apply(restored);
      setBestState(getBest(restored.difficulty, customRef.current));
    } else {
      // No saved game: start a fresh board at the configured default difficulty.
      if (!freshRef.current) {
        const dd = settings.defaultDifficulty;
        freshRef.current = createGame(dd, getConfig(dd, c), nextGameId());
      }
      apply(freshRef.current);
      setBestState(getBest(freshRef.current.difficulty, c));
      setDealNonce((n: number) => n + 1); // animate the initial board's entrance
    }
    hydratedRef.current = true;

    // Keep the audio context awake — every gesture, not once (a backgrounded
    // tab or the autoplay policy can re-suspend it).
    const wake = () => ensureAudio();
    const events: (keyof DocumentEventMap)[] = ['pointerdown', 'touchend', 'keydown'];
    for (const ev of events) document.addEventListener(ev, wake, { passive: true });
    const onVis = () => {
      // A visibility change is not a user gesture, so it can neither create
      // nor unlock a context — but it is exactly when WebKit's silent-while-
      // running state strikes. Revive an existing context instead.
      if (!document.hidden) reviveAudio();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      for (const ev of events) document.removeEventListener(ev, wake);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Persist on every change (after hydration) ------------------------------
  // The timer ticks once a second; a write whose only difference from the
  // previous one is the timer is skipped (it is flushed on pause / unmount /
  // visibilitychange below), so an idle running board doesn't rewrite storage
  // every second.
  const prevPersistRef = useRef<GameState | null>(null);
  useEffect(() => {
    if (!hydratedRef.current) return;
    const pending = restoredRef.current;
    if (pending && state.gameId !== pending.gameId) {
      // gameId 0 is the untouched blank first render: keep waiting for the
      // restore to land so this write can't clobber the saved game. Any other
      // mismatch means the restore was superseded (a board was started) —
      // drop it and persist normally, rather than wedging saves forever.
      if (state.gameId === 0) return;
      restoredRef.current = null;
    } else if (pending) {
      restoredRef.current = null;
    }
    const prev = prevPersistRef.current;
    prevPersistRef.current = state;
    const onlyTimerMoved =
      prev != null &&
      prev.gameId === state.gameId &&
      prev.timer !== state.timer &&
      prev.grid === state.grid &&
      prev.solution === state.solution &&
      prev.selection === state.selection &&
      prev.notesMode === state.notesMode &&
      prev.lastDigit === state.lastDigit &&
      prev.errors === state.errors &&
      prev.hintsUsed === state.hintsUsed &&
      prev.started === state.started &&
      prev.won === state.won &&
      prev.givens === state.givens &&
      prev.difficulty === state.difficulty;
    if (onlyTimerMoved) return;
    saveGame(state);
  }, [state]);

  // Flush the (possibly stale) timer when the tab goes away, and on unmount.
  useEffect(() => {
    const flush = () => {
      if (hydratedRef.current && stateRef.current) saveGame(stateRef.current);
    };
    const onHidden = () => {
      if (document.hidden) flush();
    };
    const onPageHide = () => flush();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
      flush();
    };
  }, []);

  // ---- Timer: tick while a started board is in play ----------------------------
  // Wall-clock, not tick-count: browsers throttle background-tab intervals to
  // about a minute, so counting ticks would let a tabbed-out board run slow
  // (and farm best times). Each tick adds the seconds actually elapsed.
  useEffect(() => {
    if (!state.started || state.won) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const elapsed = Math.floor((now - last) / 1000);
      if (elapsed <= 0) return;
      last += elapsed * 1000;
      setState((prev: GameState) => {
        // At the cap the board is finished timing: return the same state so
        // nothing re-renders or re-saves every second forever.
        if (prev.won || prev.timer >= TIMER_CAP_SEC) return prev;
        const next = { ...prev, timer: Math.min(prev.timer + elapsed, TIMER_CAP_SEC) };
        stateRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [state.started, state.won, state.gameId]);

  // ---- Terminal side-effects: win sound, confetti, best time -------------------
  const terminalRef = useRef({ gameId: state.gameId, won: state.won });
  useEffect(() => {
    const prev = terminalRef.current;
    const sameGame = prev.gameId === state.gameId;
    if (sameGame && state.won && !prev.won) {
      sound.win();
      setWinNonce((n: number) => n + 1);
      setCanUndo(false); // the board is finished; undo stays disabled until a new game
      const prevBest = getBest(state.difficulty, customRef.current);
      const isNew = prevBest == null || state.timer < prevBest.time;
      if (isNew) {
        // Bank the record straight away as anonymous, then ask who set it —
        // dismissing the prompt loses the name, never the time.
        setBest(state.difficulty, customRef.current, state.timer);
        setBestState({ time: state.timer, name: null });
        setPendingRecord({
          difficulty: state.difficulty,
          config: customRef.current,
          time: state.timer,
        });
      } else {
        setBestState(prevBest);
      }
      setIsNewBest(isNew);
    }
    terminalRef.current = { gameId: state.gameId, won: state.won };
  }, [state]);

  // ---- Actions -----------------------------------------------------------------
  const startBoard = useCallback(
    (difficulty: DifficultyName, config: BoardConfig, silent = false) => {
      const next = createGame(difficulty, config, nextGameId());
      // The generator may deliver fewer clues than requested (a sparse target
      // stalls). The custom config — and the best-time key it feeds — must
      // reflect the count the board actually has, not the request.
      if (difficulty === 'custom' && next.givens !== config.givens) {
        const actual: BoardConfig = { givens: next.givens, label: 'Custom' };
        customRef.current = actual;
        setCustom(actual);
        saveCustomConfig(actual);
      }
      resetHistory(); // undo never reaches back into a previous board
      apply(next);
      setBestState(getBest(difficulty, customRef.current));
      setIsNewBest(false);
      setDealNonce((n: number) => n + 1);
      if (!silent) sound.newgame();
    },
    [apply, resetHistory]
  );

  // Picking a difficulty (the bar, or a custom game) also makes it the
  // default, so a reload deals the next board at the level the player last
  // chose. Restarting the current board doesn't count as picking.
  const rememberDifficulty = useCallback(
    (difficulty: DifficultyName) => {
      if (defaultDifficultyRef.current === difficulty) return;
      defaultDifficultyRef.current = difficulty;
      setDefaultDifficultyState(difficulty);
      persistSettings();
    },
    [persistSettings]
  );

  // A board with moves on it is worth protecting: every path that replaces it
  // (R / ↻, the difficulty bar, a custom puzzle) asks first, and the
  // confirmation replays the same side effects the ungated path has.
  const boardInPlay = useCallback(
    () => stateRef.current.started && !stateRef.current.won,
    []
  );

  const newGame = useCallback(
    (difficulty: DifficultyName) => {
      if (boardInPlay()) {
        setPendingReplace({ kind: 'restart', difficulty });
        return;
      }
      startBoard(difficulty, getConfig(difficulty, customRef.current));
    },
    [boardInPlay, startBoard]
  );

  const chooseDifficulty = useCallback(
    (difficulty: DifficultyName) => {
      if (boardInPlay()) {
        setPendingReplace({ kind: 'switch', difficulty });
        return;
      }
      rememberDifficulty(difficulty);
      newGame(difficulty);
    },
    [boardInPlay, rememberDifficulty, newGame]
  );

  const startCustomGame = useCallback(
    (givens: number) => {
      const cfg: BoardConfig = { givens, label: 'Custom' };
      saveCustomConfig(cfg);
      customRef.current = cfg;
      setCustom(cfg);
      rememberDifficulty('custom');
      startBoard('custom', cfg);
    },
    [rememberDifficulty, startBoard]
  );

  const startCustom = useCallback(
    (givens: number) => {
      if (boardInPlay()) {
        setPendingReplace({ kind: 'custom', givens });
        return;
      }
      startCustomGame(givens);
    },
    [boardInPlay, startCustomGame]
  );

  // The confirmation dialog's two exits. Confirming replays the pending
  // action exactly as if it had been called on a board that wasn't in play.
  const confirmReplace = useCallback(() => {
    const pending = pendingReplaceRef.current;
    setPendingReplace(null);
    if (!pending) return;
    if (pending.kind === 'custom') {
      startCustomGame(pending.givens);
      return;
    }
    // 'switch' remembers the picked difficulty; 'restart' deliberately does
    // not (restarting isn't picking).
    if (pending.kind === 'switch') rememberDifficulty(pending.difficulty);
    startBoard(pending.difficulty, getConfig(pending.difficulty, customRef.current));
  }, [rememberDifficulty, startBoard, startCustomGame]);

  const cancelReplace = useCallback(() => setPendingReplace(null), []);

  const select = useCallback(
    (idx: number | null) => {
      const prev = stateRef.current;
      if (prev.won) return;
      // Clicking the selected cell again clears the selection.
      apply(setSelection(prev, prev.selection === idx ? null : idx));
    },
    [apply]
  );

  const inputDigit = useCallback(
    (digit: number) => {
      const prev = stateRef.current;
      if (prev.won || digit < 1 || digit > 9 || prev.selection == null) return;
      const next = setDigit(prev, prev.selection, digit, autoEraseRef.current);
      if (next === prev) return;
      pushHistory(prev);
      apply(next);
      const cell = next.grid[Math.floor(prev.selection / 9)][prev.selection % 9];
      if (cell.value === digit && digit !== prev.solution[prev.selection]) sound.wrong();
      else if (cell.value === digit) sound.place();
      else sound.note();
    },
    [apply, pushHistory]
  );

  // Right-click / long-press: toggle a pencil note for the last-used digit.
  // A board that has never placed a digit still has a valid target — fall back
  // to 1 rather than silently doing nothing (the status bar advertises this
  // gesture flatly).
  const noteDigit = useCallback(
    (idx: number) => {
      const prev = stateRef.current;
      if (prev.won) return;
      const digit = prev.lastDigit >= 1 && prev.lastDigit <= 9 ? prev.lastDigit : 1;
      const next = toggleNote(prev, idx, digit);
      if (next === prev) return;
      pushHistory(prev);
      apply(next);
      sound.note();
    },
    [apply, pushHistory]
  );

  const eraseSelected = useCallback(() => {
    const prev = stateRef.current;
    if (prev.won || prev.selection == null) return;
    const next = eraseCell(prev, prev.selection);
    if (next === prev) return;
    pushHistory(prev);
    apply(next);
    sound.erase();
  }, [apply, pushHistory]);

  const moveSelection = useCallback(
    (dr: number, dc: number) => {
      const prev = stateRef.current;
      if (prev.won) return;
      let r = 4;
      let c = 4;
      if (prev.selection != null) {
        r = Math.floor(prev.selection / 9) + dr;
        c = (prev.selection % 9) + dc;
      }
      r = Math.max(0, Math.min(8, r));
      c = Math.max(0, Math.min(8, c));
      apply(setSelection(prev, r * 9 + c));
    },
    [apply]
  );

  const toggleNotesMode = useCallback(() => {
    const prev = stateRef.current;
    if (prev.won) return;
    apply(setNotesMode(prev, !prev.notesMode));
    sound.note();
  }, [apply]);

  const hint = useCallback(() => {
    const prev = stateRef.current;
    if (prev.won || prev.hintsUsed >= MAX_HINTS) return;
    const next = applyHint(prev, MAX_HINTS - prev.hintsUsed, autoEraseRef.current);
    if (next === prev) return;
    pushHistory(prev);
    apply(next);
    sound.hint();
  }, [apply, pushHistory]);

  // Step back one move. The clock is deliberately not rewound: undoing a
  // mistake shouldn't hand back the time it cost. A finished board is final —
  // every other input is guarded on `won`, and undoing the winning move would
  // let the same board be "won" twice, replaying the celebration.
  const undo = useCallback(() => {
    if (stateRef.current.won) return;
    if (!undoEnabledRef.current) return;
    const stack = historyRef.current;
    const snapshot = stack.pop();
    if (!snapshot) return;
    setCanUndo(stack.length > 0);
    apply({
      ...snapshot,
      grid: clearTransientFlags(snapshot.grid),
      timer: stateRef.current.timer,
    });
    setIsNewBest(false);
    sound.undo();
  }, [apply]);

  // ---- New-record naming ---------------------------------------------------------
  const nameRecord = useCallback((name: string) => {
    const pending = pendingRecordRef.current;
    setPendingRecord(null);
    if (!pending) return;
    const clean = normalizeName(name);
    if (!clean) return; // blank submit is the same as skipping
    if (!setBestName(pending.difficulty, pending.config, pending.time, clean)) return;
    savePlayerName(clean);
    setPlayerNameState(clean);
    // Reflect it in the status bar, unless the record has moved on since.
    setBestState((prev: BestRecord | null) => (prev && prev.time === pending.time ? { ...prev, name: clean } : prev));
  }, []);

  const skipRecordName = useCallback(() => setPendingRecord(null), []);

  const toggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    setMutedState(nextMuted);
    saveMuted(nextMuted);
    if (!nextMuted) sound.note(); // confirmation blip when unmuting
  }, []);

  const setDefaultDifficulty = useCallback(
    (difficulty: DifficultyName) => {
      defaultDifficultyRef.current = difficulty;
      setDefaultDifficultyState(difficulty);
      persistSettings();
      // If the current board is untouched, switch to the new default right away so
      // the choice is visible immediately (a started game is left alone).
      const cur = stateRef.current;
      if (!cur.started && !cur.won) {
        startBoard(difficulty, getConfig(difficulty, customRef.current), true);
      }
    },
    [persistSettings, startBoard]
  );

  const setHighlightErrors = useCallback(
    (value: boolean) => {
      highlightErrorsRef.current = value;
      setHighlightErrorsState(value);
      persistSettings();
    },
    [persistSettings]
  );

  const setAutoErase = useCallback(
    (value: boolean) => {
      autoEraseRef.current = value;
      setAutoEraseState(value);
      persistSettings();
    },
    [persistSettings]
  );

  const setUndoEnabled = useCallback(
    (value: boolean) => {
      undoEnabledRef.current = value;
      setUndoEnabledState(value);
      persistSettings();
      // Drop the stack when switching off, so re-enabling can't undo across the
      // moves made while it was disabled.
      if (!value) resetHistory();
    },
    [persistSettings, resetHistory]
  );

  const setHighlightPeers = useCallback(
    (value: boolean) => {
      highlightPeersRef.current = value;
      setHighlightPeersState(value);
      persistSettings();
    },
    [persistSettings]
  );

  // Re-read the best time for the current difficulty (e.g. after clearing records).
  const refreshBest = useCallback(() => {
    setBestState(getBest(stateRef.current.difficulty, customRef.current));
    setIsNewBest(false);
  }, []);

  return {
    state,
    custom,
    muted,
    best,
    isNewBest,
    dealNonce,
    winNonce,
    defaultDifficulty,
    highlightErrors,
    autoErase,
    undoEnabled,
    highlightPeers,
    canUndo,
    pendingRecord,
    pendingReplace,
    playerName,
    newGame,
    chooseDifficulty,
    startCustom,
    confirmReplace,
    cancelReplace,
    select,
    inputDigit,
    noteDigit,
    eraseSelected,
    moveSelection,
    toggleNotesMode,
    hint,
    undo,
    nameRecord,
    skipRecordName,
    toggleMute,
    setDefaultDifficulty,
    setHighlightErrors,
    setAutoErase,
    setUndoEnabled,
    setHighlightPeers,
    refreshBest,
  };
}

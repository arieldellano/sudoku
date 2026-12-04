'use client';

// The digit pad: 1–9 with live remaining counts, plus erase, notes-mode and
// hint. This is the primary input on touch, and a convenient click target on
// desktop — the keyboard does the same things.

import { RefObject, useMemo } from 'react';
import type { CellState } from '@/lib/types';

interface NumPadProps {
  grid: CellState[][];
  solution: number[];
  won: boolean;
  notesMode: boolean;
  hintsLeft: number;
  onDigit: (digit: number) => void;
  onErase: () => void;
  onToggleNotes: () => void;
  onHint: () => void;
  rootRef: RefObject<HTMLDivElement | null>;
}

export function NumPad({
  grid,
  solution,
  won,
  notesMode,
  hintsLeft,
  onDigit,
  onErase,
  onToggleNotes,
  onHint,
  rootRef,
}: NumPadProps) {
  // How many of each digit are correctly on the board — wrong entries are
  // not "placed", so the remaining count stays true to the goal. A digit's
  // key is disabled once all nine are correctly placed (the keyboard stays
  // unrestricted); the count is floored at 0.
  const counts = useMemo(() => {
    const c = new Array<number>(10).fill(0);
    for (let i = 0; i < 81; i++) {
      const cell = grid[Math.floor(i / 9)][i % 9];
      if (cell.value !== 0 && cell.value === solution[i]) c[cell.value]++;
    }
    return c;
  }, [grid, solution]);

  return (
    <div className="numpad" ref={rootRef}>
      <div className="numpad-digits">
        {Array.from({ length: 9 }, (_, i) => {
          const d = i + 1;
          const left = Math.max(0, 9 - counts[d]);
          return (
            <button
              key={d}
              type="button"
              className="pad-digit"
              disabled={won || left === 0}
              onClick={() => onDigit(d)}
              aria-label={left === 0 ? `Digit ${d}, all placed` : `Digit ${d}, ${left} remaining`}
            >
              <span className="pad-num">{d}</span>
              <span className="pad-left">{left}</span>
            </button>
          );
        })}
      </div>
      <div className="numpad-controls">
        <button
          type="button"
          className="pad-action"
          title="Erase (Backspace / 0)"
          aria-label="Erase"
          disabled={won}
          onClick={onErase}
        >
          ⌫
        </button>
        <button
          type="button"
          className={'pad-action' + (notesMode ? ' active' : '')}
          title="Notes mode (N) — digits write pencil marks"
          aria-label="Toggle notes mode"
          aria-pressed={notesMode}
          disabled={won}
          onClick={onToggleNotes}
        >
          ✏️
        </button>
        <button
          type="button"
          className={'pad-action' + (hintsLeft <= 0 ? ' done' : '')}
          title="Hint (H) — fills one cell"
          aria-label={`Hint, ${hintsLeft} left`}
          disabled={won || hintsLeft <= 0}
          onClick={onHint}
        >
          💡
          <span className="pad-left">{hintsLeft}</span>
        </button>
      </div>
    </div>
  );
}

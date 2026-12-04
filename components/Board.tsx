'use client';

// The 9x9 board: nine rows of cells (a 3x3 box divider drawn as a thicker gap
// at each box edge). One cell is selected at a time; the row, column and box
// of the selection (SelectionBands, which slide between selections), plus
// every matching digit, are highlighted. Exposed to
// assistive tech as a grid — rows and gridcells, with the selected cell
// marked aria-selected.
//
// Input: tap/click selects. Right-click — or a long touch-press — toggles a
// pencil note for the last-used digit.

import { useCallback, useMemo, useRef } from 'react';
import type { GameState } from '@/lib/types';
import { boxOf } from '@/lib/generator';
import { Cell } from './Cell';
import { SelectionBands } from './SelectionBands';

interface BoardProps {
  state: GameState;
  cellPx: number;
  fontSize: number;
  noteSize: number;
  dealing: boolean;
  onSelect: (idx: number) => void;
  onNote: (idx: number) => void;
  onDealEnd: () => void;
}

const LONG_PRESS_MS = 400;

export function Board({
  state,
  cellPx,
  fontSize,
  noteSize,
  dealing,
  onSelect,
  onNote,
  onDealEnd,
}: BoardProps) {
  // Long-press (touch) note toggle: one shared timer; the click that follows a
  // long press is swallowed so it doesn't also select.
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressFired = useRef(false);

  const cancelPress = useCallback(() => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }, []);

  const startPress = useCallback(
    (idx: number) => {
      cancelPress();
      pressFired.current = false;
      onDealEnd();
      pressTimer.current = setTimeout(() => {
        pressTimer.current = null;
        pressFired.current = true;
        if (navigator.vibrate) navigator.vibrate(28);
        onNote(idx);
      }, LONG_PRESS_MS);
    },
    [cancelPress, onDealEnd, onNote]
  );

  const click = useCallback(
    (idx: number) => {
      if (pressFired.current) {
        pressFired.current = false;
        return;
      }
      onDealEnd();
      onSelect(idx);
    },
    [onDealEnd, onSelect]
  );

  const note = useCallback(
    (idx: number) => {
      cancelPress();
      onDealEnd();
      onNote(idx);
    },
    [cancelPress, onDealEnd, onNote]
  );

  // Memoize the 81 cell elements: only cells whose derived props change
  // re-render when the selection or a value changes.
  const rows = useMemo(() => {
    const sel = state.selection;
    const selValue = sel != null ? state.grid[Math.floor(sel / 9)][sel % 9].value : 0;
    const out: React.ReactNode[] = [];
    for (let r = 0; r < 9; r++) {
      const cells: React.ReactNode[] = [];
      for (let c = 0; c < 9; c++) {
        const idx = r * 9 + c;
        const cell = state.grid[r][c];
        const isSel = sel === idx;
        const isPeer =
          sel != null &&
          !isSel &&
          (Math.floor(sel / 9) === r || sel % 9 === c || boxOf(sel) === boxOf(idx));
        const isMatch = selValue !== 0 && cell.value === selValue;
        const isError =
          !cell.given && cell.value !== 0 && cell.value !== state.solution[idx];
        cells.push(
          <Cell
            key={idx}
            cell={cell}
            idx={idx}
            isSel={isSel}
            isPeer={isPeer}
            isMatch={isMatch}
            isError={isError}
            boxRight={c % 3 === 2}
            dealDelay={dealing ? idx * 12 : null}
            onClick={click}
            onNote={note}
            onLongPressStart={startPress}
            onLongPressCancel={cancelPress}
          />
        );
      }
      out.push(
        <div
          className={'board-row' + (r % 3 === 2 ? ' box-bottom' : '')}
          role="row"
          aria-rowindex={r + 1}
          key={r}
        >
          {cells}
        </div>
      );
    }
    return out;
  }, [state.grid, state.selection, state.solution, dealing, click, note, startPress, cancelPress]);

  return (
    <div className="board-container">
      <div
        className={'board' + (dealing ? ' dealing' : '')}
        role="grid"
        aria-label="Sudoku board"
        aria-rowcount={9}
        aria-colcount={9}
        style={
          {
            '--cell': `${cellPx}px`,
            '--fsize': `${fontSize}px`,
            '--nsize': `${noteSize}px`,
          } as React.CSSProperties
        }
      >
        {rows}
        <SelectionBands selection={state.selection} cellPx={cellPx} hidden={dealing} />
      </div>
    </div>
  );
}

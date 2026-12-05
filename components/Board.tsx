'use client';

// The 9x9 board: nine rows of cells (a 3x3 box divider drawn as a thicker gap
// at each box edge). One cell is selected at a time; the row, column and box
// of the selection (SelectionBands, which slide between selections), plus
// every matching digit, are highlighted. Exposed to
// assistive tech as a grid — rows and gridcells, with the selected cell
// marked aria-selected.
//
// Completing a row, column or box plays a burst over it (UnitBursts).
//
// Input: tap/click selects; tapping the selected cell again clears it.
// Clicking a cell that holds a digit wiggles every cell with that digit. Right-click — or a long touch-press — toggles a
// pencil note for the last-used digit.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameState } from '@/lib/types';
import { boxOf } from '@/lib/generator';
import { Cell } from './Cell';
import { SelectionBands } from './SelectionBands';
import { UnitBursts } from './UnitBursts';

interface BoardProps {
  state: GameState;
  cellPx: number;
  fontSize: number;
  noteSize: number;
  dealing: boolean;
  highlightPeers: boolean;
  highlightErrors: boolean;
  onSelect: (idx: number) => void;
  onNote: (idx: number) => void;
  onDealEnd: () => void;
}

const LONG_PRESS_MS = 400;

// The matching cells grow with a slight wiggle, overshoot small, and settle
// back to their size. Raised above their neighbours while they're bigger.
// They all start together, but each cell gets its own random tilt direction
// and amount, peak size and speed, so they don't move in lockstep.
function randomWiggle(): { keyframes: Keyframe[]; options: KeyframeAnimationOptions } {
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const dir = Math.random() < 0.5 ? -1 : 1;
  const tilt = rand(2.5, 6);
  const grow = rand(1.1, 1.18);
  const frame = (scale: number, deg: number, offset?: number): Keyframe => ({
    transform: `scale(${scale.toFixed(3)}) rotate(${deg.toFixed(2)}deg)`,
    zIndex: 2,
    ...(offset === undefined ? {} : { offset }),
  });
  return {
    keyframes: [
      frame(1, 0),
      frame(grow, dir * tilt, rand(0.25, 0.35)),
      frame(rand(0.92, 0.96), -dir * tilt * rand(0.5, 0.8), rand(0.5, 0.6)),
      frame(rand(1.02, 1.05), dir * tilt * rand(0.2, 0.35), rand(0.74, 0.82)),
      frame(1, 0),
    ],
    options: { duration: rand(340, 440), easing: 'ease-in-out' },
  };
}
// The digit grows on top of the cell's own scale, in step with it, so it
// visibly swells with the box (about 1.35x at the peak).
const DIGIT_GROW: Keyframe[] = [
  { transform: 'scale(1)' },
  { transform: 'scale(1.18)', offset: 0.3 },
  { transform: 'scale(0.96)', offset: 0.55 },
  { transform: 'scale(1.04)', offset: 0.78 },
  { transform: 'scale(1)' },
];

export function Board({
  state,
  cellPx,
  fontSize,
  noteSize,
  dealing,
  highlightPeers,
  highlightErrors,
  onSelect,
  onNote,
  onDealEnd,
}: BoardProps) {
  // Long-press (touch) note toggle: one shared timer; the click that follows a
  // long press is swallowed so it doesn't also select.
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  // Bumped by a click that selects a cell holding a digit; the effect below
  // then wiggles the matching cells once they have their match class.
  const [bounceNonce, setBounceNonce] = useState(0);

  useEffect(() => {
    if (bounceNonce === 0 || !boardRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    boardRef.current.querySelectorAll<HTMLElement>('.cell.match').forEach((el) => {
      const { keyframes, options } = randomWiggle();
      el.animate(keyframes, options);
      el.querySelector('.num')?.animate(DIGIT_GROW, { duration: 460, easing: 'ease-in-out' });
    });
  }, [bounceNonce]);
  // Which cell the long-press timer last toggled a note for (-1 = none). The
  // click and contextmenu that follow a long press check it, so neither
  // re-fires what the press already did.
  const pressFiredIdx = useRef(-1);

  const cancelPress = useCallback(() => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }, []);
  // A press pending at unmount must not fire into a torn-down hook.
  useEffect(() => cancelPress, [cancelPress]);

  const startPress = useCallback(
    (idx: number) => {
      cancelPress();
      pressFiredIdx.current = -1;
      onDealEnd();
      pressTimer.current = setTimeout(() => {
        pressTimer.current = null;
        pressFiredIdx.current = idx;
        if (navigator.vibrate) navigator.vibrate(28);
        onNote(idx);
      }, LONG_PRESS_MS);
    },
    [cancelPress, onDealEnd, onNote]
  );

  const click = useCallback(
    (idx: number) => {
      // The click that follows a long press on this cell is swallowed so it
      // doesn't also select.
      if (pressFiredIdx.current === idx) {
        pressFiredIdx.current = -1;
        return;
      }
      onDealEnd();
      const s = stateRef.current;
      const deselect = s.selection === idx;
      const value = s.grid[Math.floor(idx / 9)][idx % 9].value;
      onSelect(idx);
      if (!deselect && value !== 0 && !s.won) setBounceNonce((n) => n + 1);
    },
    [onDealEnd, onSelect]
  );

  // Right-click (desktop) and contextmenu (also fired by Android Chrome after
  // a held touch) toggle a note — unless the long-press timer already did for
  // this cell, in which case a second toggle would cancel the first.
  const note = useCallback(
    (idx: number) => {
      if (pressFiredIdx.current === idx) {
        pressFiredIdx.current = -1;
        return;
      }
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
          highlightErrors && !cell.given && cell.value !== 0 && cell.value !== state.solution[idx];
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
  }, [state.grid, state.selection, state.solution, dealing, highlightErrors, click, note, startPress, cancelPress]);

  return (
    <div className="board-container">
      <div
        ref={boardRef}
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
        <SelectionBands selection={state.selection} cellPx={cellPx} hidden={dealing || !highlightPeers} />
        <UnitBursts state={state} cellPx={cellPx} />
      </div>
    </div>
  );
}

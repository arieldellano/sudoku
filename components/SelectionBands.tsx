'use client';

// The row, column and box highlight of the selection, drawn as three bands
// laid over the board that slide from the previous selection to the next.
// Each band is made of cell-shaped tiles laid out like the board's own cells,
// so the gaps and box dividers stay dark under it. The bands are a translucent
// tint; digits, notes, the selected cell and error cells sit above them (see
// the .bands rules in globals.css).

import { useState } from 'react';

interface SelectionBandsProps {
  selection: number | null;
  cellPx: number;
  hidden: boolean;
}

// Offset of row/column `i` from the board's edge: cells plus 2px gaps, plus
// the extra 2px of each box divider before it.
function offset(i: number, cellPx: number) {
  return i * (cellPx + 2) + Math.floor(i / 3) * 2;
}

function Tiles({ count, divideEvery }: { count: number; divideEvery?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={
            'band-tile' +
            (divideEvery && i % divideEvery === divideEvery - 1 ? ' band-divide' : '')
          }
        />
      ))}
    </>
  );
}

export function SelectionBands({ selection, cellPx, hidden }: SelectionBandsProps) {
  // `last` is the selection as of the previous render; `pos` is the last cell
  // that was actually selected, so the bands fade out in place when the
  // selection clears. Coming back from no selection, or when the board is
  // resized, they jump instead of sliding.
  const [last, setLast] = useState(selection);
  const [pos, setPos] = useState(selection);
  const [lastPx, setLastPx] = useState(cellPx);
  const [instant, setInstant] = useState(true);
  if (selection !== last) {
    setLast(selection);
    if (selection != null) {
      setInstant(last == null);
      setPos(selection);
    }
  }
  if (cellPx !== lastPx) {
    setLastPx(cellPx);
    setInstant(true);
  }

  const show = selection != null && !hidden;
  const r = pos != null ? Math.floor(pos / 9) : 0;
  const c = pos != null ? pos % 9 : 0;
  const boxR = Math.floor(r / 3) * 3;
  const boxC = Math.floor(c / 3) * 3;

  return (
    <div
      className={'bands' + (show ? ' show' : '') + (instant ? ' instant' : '')}
      aria-hidden="true"
    >
      <div
        className="band band-row"
        style={{ transform: `translateY(${offset(r, cellPx)}px)` }}
      >
        <Tiles count={9} divideEvery={3} />
      </div>
      <div
        className="band band-col"
        style={{ transform: `translateX(${offset(c, cellPx)}px)` }}
      >
        <Tiles count={9} divideEvery={3} />
      </div>
      <div
        className="band band-box"
        style={{
          transform: `translate(${offset(boxC, cellPx)}px, ${offset(boxR, cellPx)}px)`,
        }}
      >
        <Tiles count={9} />
      </div>
    </div>
  );
}

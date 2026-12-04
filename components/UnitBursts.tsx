'use client';

// A one-shot burst over each row, column or box the last move completed: a
// soft light ring that spreads out from the placed cell, clipped to that unit.
// A unit is complete when all nine of its cells hold their solution values.
// Bursts play only when a single cell's value changed (a placement, hint or
// redo), so a new game or a restored save doesn't set off every finished unit.

import { useState } from 'react';
import type { GameState } from '@/lib/types';
import { offset } from './SelectionBands';

interface UnitBurstsProps {
  state: GameState;
  cellPx: number;
}

interface Burst {
  key: number;
  x: number;
  y: number;
  w: number;
  h: number;
  originX: number; // the placed cell's center, relative to the unit
  originY: number;
  size: number; // diameter that reaches the unit's far corner
}

// Units 0–8 are rows, 9–17 columns, 18–26 boxes.
function unitCells(u: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 9; k++) {
    if (u < 9) out.push(u * 9 + k);
    else if (u < 18) out.push(k * 9 + (u - 9));
    else {
      const b = u - 18;
      out.push((Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3));
    }
  }
  return out;
}

const UNITS = Array.from({ length: 27 }, (_, u) => unitCells(u));

function completeUnits(state: GameState): boolean[] {
  return UNITS.map((cells) =>
    cells.every((i) => state.grid[Math.floor(i / 9)][i % 9].value === state.solution[i])
  );
}

function unitRect(u: number, cellPx: number) {
  const full = 9 * cellPx + 20;
  if (u < 9) return { x: 0, y: offset(u, cellPx), w: full, h: cellPx };
  if (u < 18) return { x: offset(u - 9, cellPx), y: 0, w: cellPx, h: full };
  const b = u - 18;
  const span = 3 * cellPx + 4;
  return {
    x: offset((b % 3) * 3, cellPx),
    y: offset(Math.floor(b / 3) * 3, cellPx),
    w: span,
    h: span,
  };
}

export function UnitBursts({ state, cellPx }: UnitBurstsProps) {
  const [prev, setPrev] = useState(() => ({
    grid: state.grid,
    complete: completeUnits(state),
  }));
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [nextKey, setNextKey] = useState(0);

  if (prev.grid !== state.grid) {
    const complete = completeUnits(state);
    let changed = -1;
    let changes = 0;
    for (let i = 0; i < 81; i++) {
      if (prev.grid[Math.floor(i / 9)][i % 9].value !== state.grid[Math.floor(i / 9)][i % 9].value) {
        changed = i;
        changes++;
      }
    }
    if (changes === 1) {
      const cx = offset(changed % 9, cellPx) + cellPx / 2;
      const cy = offset(Math.floor(changed / 9), cellPx) + cellPx / 2;
      const fresh: Burst[] = [];
      complete.forEach((done, u) => {
        if (!done || prev.complete[u] || !UNITS[u].includes(changed)) return;
        const r = unitRect(u, cellPx);
        const originX = cx - r.x;
        const originY = cy - r.y;
        const reach = Math.hypot(
          Math.max(originX, r.w - originX),
          Math.max(originY, r.h - originY)
        );
        fresh.push({ key: nextKey + fresh.length, ...r, originX, originY, size: reach * 2 });
      });
      if (fresh.length) {
        setBursts((b) => [...b, ...fresh]);
        setNextKey(nextKey + fresh.length);
      }
    }
    setPrev({ grid: state.grid, complete });
  }

  return (
    <div className="bursts" aria-hidden="true">
      {bursts.map((b) => (
        <div
          key={b.key}
          className="burst"
          style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
        >
          <span
            className="burst-glow"
            style={{
              left: b.originX - b.size / 2,
              top: b.originY - b.size / 2,
              width: b.size,
              height: b.size,
            }}
            onAnimationEnd={() => setBursts((all) => all.filter((x) => x.key !== b.key))}
          />
        </div>
      ))}
    </div>
  );
}

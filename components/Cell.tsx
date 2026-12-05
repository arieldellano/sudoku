import { memo } from 'react';
import type { CellState } from '@/lib/types';

interface CellProps {
  cell: CellState;
  idx: number;
  isSel: boolean;
  isPeer: boolean;
  isMatch: boolean;
  isError: boolean;
  boxRight?: boolean; // right edge of a 3x3 box — extra gap after this cell
  dealDelay: number | null; // ms; null = no entrance animation
  onClick: (idx: number) => void;
  onNote: (idx: number) => void; // right-click / long-press
  onLongPressStart: (idx: number) => void; // touch pointer-down
  onLongPressCancel: () => void; // touch pointer-up / leave
}

// The digits a notes bitmask holds, in order — shared by the visual grid and
// the cell's accessible label, so pencil marks are never a silent blind spot.
function noteDigits(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & (1 << (d - 1))) out.push(d);
  return out;
}

// Render the 9 slots of a notes bitmask (1–9, 3x3).
function Notes({ mask }: { mask: number }) {
  const noted = noteDigits(mask);
  const slots: (number | 0)[] = [];
  for (let d = 1; d <= 9; d++) slots.push(noted.includes(d) ? d : 0);
  return (
    <span className="notes" aria-hidden="true">
      {slots.map((d, i) => (
        <span key={i}>{d || ''}</span>
      ))}
    </span>
  );
}

function CellImpl({
  cell,
  idx,
  isSel,
  isPeer,
  isMatch,
  isError,
  boxRight,
  dealDelay,
  onClick,
  onNote,
  onLongPressStart,
  onLongPressCancel,
}: CellProps) {
  const cls = ['cell'];
  if (isPeer) cls.push('peer');
  if (isSel) cls.push('sel');
  if (isMatch) cls.push('match');
  if (isError) cls.push('error');
  if (boxRight) cls.push('box-right');
  if (cell.given) cls.push('given');
  else if (cell.value !== 0) cls.push('value');
  else cls.push('empty');
  if (cell.wrong) cls.push('wrong-flash');
  if (cell.pop) cls.push('pop');

  let label = 'Empty cell';
  if (cell.given) label = `Given ${cell.value}`;
  else if (cell.value !== 0) label = `Your ${cell.value}${isError ? ', wrong' : ''}`;
  else if (cell.notes !== 0) label = `Empty cell, notes ${noteDigits(cell.notes).join(' ')}`;

  let content: React.ReactNode = null;
  if (cell.value !== 0) {
    // Remount the digit whenever it is re-placed (pop increments) so the
    // scale animation genuinely replays — the class stays put otherwise.
    content = <span className="num" key={cell.pop ?? 0}>{cell.value}</span>;
  } else if (cell.notes !== 0) content = <Notes mask={cell.notes} />;

  return (
    <button
      type="button"
      role="gridcell"
      aria-rowindex={Math.floor(idx / 9) + 1}
      aria-colindex={(idx % 9) + 1}
      aria-selected={isSel}
      className={cls.join(' ')}
      data-idx={idx}
      style={dealDelay === null ? undefined : { animationDelay: `${dealDelay}ms` }}
      aria-label={label}
      onClick={() => onClick(idx)}
      onContextMenu={(e) => {
        e.preventDefault();
        onNote(idx);
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') onLongPressStart(idx);
      }}
      onPointerUp={onLongPressCancel}
      onPointerLeave={onLongPressCancel}
      onPointerCancel={onLongPressCancel}
    >
      {content}
    </button>
  );
}

export const Cell = memo(CellImpl);

import { RefObject } from 'react';
import type { BestRecord } from '@/lib/types';
import { formatTime } from '@/lib/format';

interface StatusBarProps {
  muted: boolean;
  undoEnabled: boolean;
  canUndo: boolean;
  onToggleMute: () => void;
  onUndo: () => void;
  onOpenOptions: () => void;
  statusText: string;
  statusClass: '' | 'win';
  best: BestRecord | null;
  isNewBest: boolean;
  rootRef: RefObject<HTMLDivElement | null>;
}

export function StatusBar({
  muted,
  undoEnabled,
  canUndo,
  onToggleMute,
  onUndo,
  onOpenOptions,
  statusText,
  statusClass,
  best,
  isNewBest,
  rootRef,
}: StatusBarProps) {
  return (
    <div className="statusbar" ref={rootRef}>
      <div className="sb-left">
        <button
          type="button"
          className={muted ? 'icon-btn muted' : 'icon-btn'}
          title="Toggle sound"
          aria-label="Toggle sound"
          onClick={onToggleMute}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        {undoEnabled && (
          <button
            type="button"
            className="icon-btn"
            title="Undo last move (Ctrl/⌘ + Z)"
            aria-label="Undo last move"
            onClick={onUndo}
            disabled={!canUndo}
          >
            ↩️
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          title="Options"
          aria-label="Options"
          aria-haspopup="dialog"
          aria-controls="options-dialog"
          onClick={onOpenOptions}
        >
          ⚙️
        </button>
        <div className={statusClass ? `status ${statusClass}` : 'status'} role="status" aria-live="polite">{statusText}</div>
      </div>
      <div className="best">
        {best == null ? (
          '🏆 Best: —'
        ) : (
          <>
            🏆 Best: {formatTime(best.time)}
            {best.name && <span className="best-holder">{best.name}</span>}
            {isNewBest && <span className="new-best">NEW!</span>}
          </>
        )}
      </div>
    </div>
  );
}

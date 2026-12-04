'use client';

// Options dialog: default difficulty, sound, error highlighting, auto-erase,
// undo, and a read-out of the best times per preset difficulty (with a clear
// action). Matches the card + modal look. Rendered only while open.

import { useCallback, useEffect, useState } from 'react';
import type { BestRecord, DifficultyName } from '@/lib/types';
import { useDialog } from '@/hooks/useDialog';
import { DIFFICULTIES } from '@/lib/difficulty';
import { formatTime } from '@/lib/format';
import { clearBests, getBest } from '@/lib/persistence';
import { Toggle } from './Toggle';

interface OptionsModalProps {
  open: boolean;
  defaultDifficulty: DifficultyName;
  muted: boolean;
  highlightErrors: boolean;
  autoErase: boolean;
  undoEnabled: boolean;
  highlightPeers: boolean;
  onClose: () => void;
  onChangeDefault: (difficulty: DifficultyName) => void;
  onToggleSound: () => void;
  onToggleHighlight: (value: boolean) => void;
  onToggleAutoErase: (value: boolean) => void;
  onToggleUndo: (value: boolean) => void;
  onToggleHighlightPeers: (value: boolean) => void;
  onRecordsCleared: () => void;
}

const PRESETS: Exclude<DifficultyName, 'custom'>[] = ['easy', 'medium', 'hard', 'expert'];

const DIFFS: { key: DifficultyName; label: string }[] = [
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
  { key: 'expert', label: 'Expert' },
  { key: 'custom', label: 'Custom' },
];

export function OptionsModal({
  open,
  defaultDifficulty,
  muted,
  highlightErrors,
  autoErase,
  undoEnabled,
  highlightPeers,
  onClose,
  onChangeDefault,
  onToggleSound,
  onToggleHighlight,
  onToggleAutoErase,
  onToggleUndo,
  onToggleHighlightPeers,
  onRecordsCleared,
}: OptionsModalProps) {
  const [records, setRecords] = useState<Record<string, BestRecord | null>>({});
  const dialogRef = useDialog(open);

  const readRecords = useCallback(() => {
    const next: Record<string, BestRecord | null> = {};
    // custom is excluded (its bests are keyed by givens); the custom arg is
    // unused for presets.
    for (const d of PRESETS) next[d] = getBest(d, { givens: 0, label: '' });
    setRecords(next);
  }, []);

  useEffect(() => {
    if (open) readRecords();
  }, [open, readRecords]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleClear = () => {
    clearBests();
    readRecords();
    onRecordsCleared();
  };

  return (
    <div className="modal-overlay">
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Close dialog"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        id="options-dialog"
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="options-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <h2 id="options-title">Options</h2>

        <div className="opt-select">
          <span className="opt-heading">Default difficulty</span>
          <div className="opt-seg" role="group" aria-label="Default difficulty">
            {DIFFS.map((d) => (
              <button
                key={d.key}
                type="button"
                className={defaultDifficulty === d.key ? 'active' : undefined}
                aria-pressed={defaultDifficulty === d.key}
                onClick={() => onChangeDefault(d.key)}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="opt-row">
          <div className="opt-label">
            <span>Sound</span>
            <small>Placement, notes and win cues</small>
          </div>
          <Toggle checked={!muted} onChange={onToggleSound} label="Sound" />
        </div>

        <div className="opt-row">
          <div className="opt-label">
            <span>Highlight row, column &amp; box</span>
            <small>Shade the selected cell&rsquo;s row, column and box</small>
          </div>
          <Toggle
            checked={highlightPeers}
            onChange={onToggleHighlightPeers}
            label="Highlight row, column and box"
          />
        </div>

        <div className="opt-row">
          <div className="opt-label">
            <span>Highlight errors</span>
            <small>Wrong values glow red on the board</small>
          </div>
          <Toggle
            checked={highlightErrors}
            onChange={onToggleHighlight}
            label="Highlight errors"
          />
        </div>

        <div className="opt-row">
          <div className="opt-label">
            <span>Auto-erase notes</span>
            <small>Placing a digit removes it from peers&rsquo; pencil notes</small>
          </div>
          <Toggle checked={autoErase} onChange={onToggleAutoErase} label="Auto-erase notes" />
        </div>

        <div className="opt-row">
          <div className="opt-label">
            <span>Undo</span>
            <small>Take back your last move</small>
          </div>
          <Toggle checked={undoEnabled} onChange={onToggleUndo} label="Undo" />
        </div>

        <div className="opt-records">
          <h3>Best times</h3>
          {PRESETS.map((d) => {
            const rec = records[d];
            return (
              <div className="rec-row" key={d}>
                <span className="rec-name">{DIFFICULTIES[d].label}</span>
                <span className="rec-holder">{rec?.name ?? (rec ? 'Anonymous' : '')}</span>
                <span className={rec == null ? 'rec-time none' : 'rec-time'}>
                  {rec == null ? '—' : formatTime(rec.time)}
                </span>
              </div>
            );
          })}
          <button type="button" className="link-btn" onClick={handleClear}>
            Clear records
          </button>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

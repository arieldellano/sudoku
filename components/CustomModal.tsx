'use client';

// Custom-puzzle dialog: choose the number of givens (23–36) with a live
// difficulty readout, then start a board. Fewer givens = harder; 23 is the
// smallest count this generator delivers reliably. Matches the card + modal
// look. Rendered only while open, so the entrance animation replays.

import { useEffect, useRef, useState } from 'react';
import type { BoardConfig } from '@/lib/types';
import { useDialog } from '@/hooks/useDialog';
import { CUSTOM_LIMITS, clampGivens, describeGivens } from '@/lib/difficulty';

interface CustomModalProps {
  open: boolean;
  initial: BoardConfig;
  onStart: (givens: number) => void;
  onClose: () => void;
}

// One parser owns the field: the live readout and the Start button both use
// clampGivens, so the readout can never promise a different count than Start
// delivers.

export function CustomModal({ open, initial, onStart, onClose }: CustomModalProps) {
  const [givens, setGivens] = useState(String(initial.givens));
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useDialog(open);

  // Reset to the current config and focus the field each time it opens.
  useEffect(() => {
    if (!open) return;
    setGivens(String(initial.givens));
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, [open, initial.givens]);

  // Close on Escape while open.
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

  const gNum = clampGivens(givens);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart(clampGivens(givens));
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
        id="custom-dialog"
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <h2 id="custom-title">Custom Puzzle</h2>
        <form onSubmit={submit}>
          <label className="field">
            <span>Givens</span>
            <small>
              {CUSTOM_LIMITS.givens.min}–{CUSTOM_LIMITS.givens.max} · fewer = harder
            </small>
            <input
              ref={inputRef}
              type="number"
              inputMode="numeric"
              min={CUSTOM_LIMITS.givens.min}
              max={CUSTOM_LIMITS.givens.max}
              value={givens}
              onChange={(e) => setGivens(e.target.value)}
              onBlur={() => setGivens(String(clampGivens(givens)))}
            />
          </label>
          <div className="modal-summary">
            {gNum} clues · ≈ {describeGivens(gNum)}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Start
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

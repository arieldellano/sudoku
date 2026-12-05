'use client';

// Top-level game orchestrator: wires the useGame hook to the view, derives the
// status readout, manages board sizing, the entrance-cascade trigger and the
// dialogs.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DifficultyName } from '@/lib/types';
import { MAX_HINTS } from '@/lib/types';
import { formatTime } from '@/lib/format';
import { useGame } from '@/hooks/useGame';
import { useBoardMetrics } from '@/hooks/useBoardMetrics';
import { Board } from './Board';
import { Confetti } from './Confetti';
import { CustomModal } from './CustomModal';
import { DifficultyBar } from './DifficultyBar';
import { Header } from './Header';
import { NumPad } from './NumPad';
import { OptionsModal } from './OptionsModal';
import { RecordModal } from './RecordModal';
import { StatusBar } from './StatusBar';

// How long the entrance cascade runs before the dealing class can be dropped
// (81 cells x 12ms stagger + the 340ms drop).
const DEAL_MS = 81 * 12 + 340 + 60;

export function Sudoku() {
  const game = useGame();
  const { state } = game;

  const titleRef = useRef<HTMLHeadingElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const numpadRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  const measureChrome = useCallback(() => {
    const h = (el: HTMLElement | null) => (el ? el.offsetHeight : 0);
    return (
      h(titleRef.current) +
      h(barRef.current) +
      h(headerRef.current) +
      h(numpadRef.current) +
      h(statusRef.current)
    );
  }, []);
  const { cellPx, fontSize, noteSize } = useBoardMetrics(measureChrome, cardRef);

  const [dealing, setDealing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  // Trigger the entrance cascade whenever the hook bumps the deal nonce, and
  // clear it once the animation window has passed.
  useEffect(() => {
    if (game.dealNonce === 0) return;
    setDealing(true);
    const id = setTimeout(() => setDealing(false), DEAL_MS);
    return () => clearTimeout(id);
  }, [game.dealNonce]);
  const endDeal = useCallback(() => setDealing(false), []);

  // Keyboard: digits place, 0/Backspace/Delete erases, arrows move the
  // selection, N toggles notes mode, H hints, R restarts, Ctrl/⌘+Z undoes
  // (all ignored while a modal is up — otherwise typing a name would play).
  const anyModalOpen = modalOpen || optionsOpen || game.pendingRecord !== null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyModalOpen) return;
      // Structural guard: never play keystrokes made into a text field (the
      // modals are the only inputs today, but their handler is document-level).
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      )
        return;
      if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        game.undo();
        return;
      }
      if (e.metaKey || e.ctrlKey) return;
      const k = e.key;
      if (k >= '1' && k <= '9') {
        game.inputDigit(Number(k));
      } else if (k === '0' || k === 'Backspace' || k === 'Delete') {
        game.eraseSelected();
      } else if (k === 'ArrowUp') {
        e.preventDefault();
        game.moveSelection(-1, 0);
      } else if (k === 'ArrowDown') {
        e.preventDefault();
        game.moveSelection(1, 0);
      } else if (k === 'ArrowLeft') {
        e.preventDefault();
        game.moveSelection(0, -1);
      } else if (k === 'ArrowRight') {
        e.preventDefault();
        game.moveSelection(0, 1);
      } else if (k === 'n' || k === 'N') {
        game.toggleNotesMode();
      } else if (k === 'h' || k === 'H') {
        game.hint();
      } else if (k === 'r' || k === 'R') {
        game.newGame(state.difficulty);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [game, state.difficulty, anyModalOpen]);

  let statusText: string;
  let statusClass: '' | 'win';
  if (state.won) {
    statusText = `🎉 Solved! Time ${formatTime(state.timer)}`;
    statusClass = 'win';
  } else if (state.errors > 0) {
    statusText = `✕ ${state.errors} wrong ${state.errors === 1 ? 'entry' : 'entries'}`;
    statusClass = '';
  } else if (state.notesMode) {
    statusText = 'Pencil mode — digits write notes (N to exit)';
    statusClass = '';
  } else {
    statusText = 'Select a cell, then type a digit · right-click for notes';
    statusClass = '';
  }

  const onSelect = useCallback((d: DifficultyName) => game.chooseDifficulty(d), [game]);

  return (
    <>
      <Confetti nonce={game.winNonce} />
      <div id="app">
        <h1 ref={titleRef}>Sudoku</h1>
        <DifficultyBar
          active={state.difficulty}
          onSelect={onSelect}
          onCustom={() => setModalOpen(true)}
          rootRef={barRef}
        />
        <div className="card" ref={cardRef}>
          <Header
            timer={state.timer}
            hintsLeft={MAX_HINTS - state.hintsUsed}
            onReset={() => game.newGame(state.difficulty)}
            rootRef={headerRef}
          />
          <Board
            state={state}
            cellPx={cellPx}
            fontSize={fontSize}
            noteSize={noteSize}
            dealing={dealing}
            highlightPeers={game.highlightPeers}
            highlightErrors={game.highlightErrors}
            onSelect={game.select}
            onNote={game.noteDigit}
            onDealEnd={endDeal}
          />
          <NumPad
            grid={state.grid}
            solution={state.solution}
            won={state.won}
            notesMode={state.notesMode}
            hintsLeft={MAX_HINTS - state.hintsUsed}
            onDigit={game.inputDigit}
            onErase={game.eraseSelected}
            onToggleNotes={game.toggleNotesMode}
            onHint={game.hint}
            rootRef={numpadRef}
          />
          <StatusBar
            muted={game.muted}
            undoEnabled={game.undoEnabled}
            canUndo={game.canUndo}
            onToggleMute={game.toggleMute}
            onUndo={game.undo}
            onOpenOptions={() => setOptionsOpen(true)}
            statusText={statusText}
            statusClass={statusClass}
            best={game.best}
            isNewBest={game.isNewBest}
            rootRef={statusRef}
          />
        </div>
      </div>
      <CustomModal
        open={modalOpen}
        initial={game.custom}
        onStart={(givens) => {
          game.startCustom(givens);
          setModalOpen(false);
        }}
        onClose={() => setModalOpen(false)}
      />
      <OptionsModal
        open={optionsOpen}
        defaultDifficulty={game.defaultDifficulty}
        muted={game.muted}
        highlightErrors={game.highlightErrors}
        autoErase={game.autoErase}
        undoEnabled={game.undoEnabled}
        highlightPeers={game.highlightPeers}
        onClose={() => setOptionsOpen(false)}
        onChangeDefault={game.setDefaultDifficulty}
        onToggleSound={game.toggleMute}
        onToggleHighlight={game.setHighlightErrors}
        onToggleAutoErase={game.setAutoErase}
        onToggleUndo={game.setUndoEnabled}
        onToggleHighlightPeers={game.setHighlightPeers}
        onRecordsCleared={game.refreshBest}
      />
      <RecordModal
        record={game.pendingRecord}
        initialName={game.playerName}
        onSubmit={game.nameRecord}
        onSkip={game.skipRecordName}
      />
    </>
  );
}

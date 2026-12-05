# Sudoku

Sudoku built with **Next.js (App Router) + TypeScript** and idiomatic React.
Unique-solution puzzles, pencil notes, hints, undo, a staggered entrance
cascade, synthesized sound, and saved games that survive reloads.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

Other scripts:

```bash
npm run build    # production build
npm run start    # serve the production build
npm run typecheck
npm run lint     # ESLint (flat config, next/core-web-vitals + next/typescript)
npm test         # Vitest — unit tests for the pure game logic in lib/
```

## Difficulties

Easy (41 givens), Medium (34), Hard (28), Expert (23), and **Custom** — click
**Custom** to choose the givens count (23–36, fewer = harder; 23 is the
smallest count this generator delivers reliably). A live readout maps the
count to a rough label. Your last custom count is remembered. Best times are
tracked per difficulty (custom bests are keyed by the exact givens count the
board actually has).

## Solvable, unique puzzles — every board

All generation lives in framework-free TypeScript (`lib/generator.ts`). A full
grid is built by backtracking with randomized candidate order, then thinned:
clues are removed in random order, and a removal is kept **only if a bounded
solution count still says exactly one** — otherwise the clue is restored. So
every puzzle the app serves has exactly one solution, by construction, not by
luck. Thinning is capped by a 2-second time budget; if a very sparse target is
out of reach in time, the board ships at whatever (still unique) count it
reached, rather than stalling the New Game button. The board then reports the
count it actually has — never the requested one.

## Options

The ⚙️ button (status bar) opens an options dialog:

- **Default difficulty** — which board a fresh session starts on (an untouched
  board switches to it immediately; a game in progress is left alone).
- **Sound** — on/off, synced with the 🔊 quick toggle.
- **Highlight errors** — on by default; values that contradict the solution
  glow red.
- **Auto-erase notes** — on by default; placing a digit removes it from the
  pencil notes of every peer.
- **Undo** — on by default; adds a ↩️ button to the status bar (and Ctrl/⌘+Z).
- **Best times** — the record for each preset difficulty and who set it, with
  a clear action.

Settings persist in `localStorage`.

## Playing

- **Select** a cell by tapping/clicking (or arrow keys). Its row, column and
  box light up, and every matching digit on the board glows.
- **Place** with the number pad, the keyboard (1–9), or typing while a cell is
  selected. `0` / Backspace / Delete erases.
- **Pencil notes**: right-click (or long-press on touch) toggles a note for
  the last-used digit (or 1 on a fresh board); the ✏️ key (or `N`) flips *notes
  mode*, in which every digit you type writes a note instead of a value.
  Tapping a digit that a noted cell already holds fills the value.
- **Hints** (💡, or `H`): 3 per board, each fills one cell with its solution
  value — the selected cell first if it's empty or wrong.
- **Undo** (↩️, or Ctrl/⌘+Z) takes back the last move; the clock is not
  rewound — undoing a mistake shouldn't hand back the time it cost.
- **R** starts a new board at the current difficulty. Replacing a board that
  is in progress — R, the ↻ button, the difficulty bar, or starting a custom
  puzzle — asks first; **Keep playing**, Escape, or a click outside keeps the
  current game. (A finished or untouched board is replaced without asking.)

## Saved games (survive reloads)

The full game state is written to `localStorage` (`sudoku.save`) on every
change that moves the game (a bare timer tick is skipped and flushed when the
tab is hidden or the page unloads), and restored on load — values, notes,
givens, the timer, errors, hint count and win status all come back, and an
in-progress timer resumes. A saved
game is only restored once it has actually been started (any move made), so
the default difficulty always applies to a fresh, untouched board. Undo history
is in-memory only: a reload restores the board but not its history, so undo is
unavailable until the next move.

## Layout

Rendering is idiomatic React (components + hooks); the pure game rules are
framework-free TypeScript in `lib/`.

| Path                        | Responsibility                                                             |
| --------------------------- | -------------------------------------------------------------------------- |
| `app/page.tsx` / `layout.tsx` | Next.js entry + document shell; loads `app/globals.css`.                 |
| `app/globals.css`           | All styling and animations (dark theme, LED counters, modal).             |
| `lib/types.ts`              | Domain types (cells, game state, difficulty).                             |
| `lib/difficulty.ts`         | Presets, custom givens limits, clamping, config resolution.                |
| `lib/generator.ts`          | Full-grid builder + thinning to a unique-solution puzzle (bounded).        |
| `lib/game.ts`               | Pure rules as state transitions: place, note, erase, hint, win (copy-on-write). |
| `lib/persistence.ts`        | `localStorage` save/restore, named best times, custom config, mute.        |
| `lib/sound.ts`              | Web Audio sound effects (synthesized, no assets).                         |
| `lib/format.ts`             | mm:ss timer formatting.                                                    |
| `hooks/useGame.ts`          | Owns game state, timer, persistence, sound, best times, undo stack.        |
| `hooks/useBoardMetrics.ts`  | Fits the board to the viewport (cell size + font sizes).                   |
| `components/Sudoku.tsx`     | Top-level orchestrator; derives status, wires dialogs and the keyboard.    |
| `components/Board.tsx`      | 3x3-of-3x3 grid; selection/match/conflict highlighting; long-press notes.  |
| `components/Cell.tsx`       | Memoized single cell (only changed cells re-render).                       |
| `components/NumPad.tsx`     | Digit pad with live remaining counts + erase / notes / hint.               |
| `components/Header.tsx`, `SevenSeg.tsx` | Header LED timer + hints, seven-segment display.            |
| `components/DifficultyBar.tsx`, `StatusBar.tsx` | Difficulty control, status bar.                          |
| `components/CustomModal.tsx`| The custom-givens dialog.                                                  |
| `components/ConfirmModal.tsx`| The "lose this board?" confirmation.                                     |
| `components/OptionsModal.tsx` | Options + records.                                                       |
| `components/RecordModal.tsx`| The new-record dialog that asks who set it.                                |
| `components/Confetti.tsx`   | Win confetti canvas.                                                       |

## Idiomatic React, but fast

Cells are memoized and the transitions use **copy-on-write** — a transition
clones only the rows and cells it changes, so placing a digit (which also
strips the digit from 20 peers' notes) re-renders just the cells that actually
changed, not all 81.

## New-record naming

Beating the standing best time (or setting the first one) pops a **New
Record!** dialog asking for a name, which is then shown beside the time in the
options dialog and next to the 🏆 readout. The last name used is remembered and
prefilled, so a regular player just hits Save.

The time is banked *before* the prompt appears, so skipping it — Escape, the
Skip button, or clicking away — loses the name, never the record; those show
as "Anonymous". Names are trimmed and capped at 14 characters. Records written
before name tracking existed were bare numbers in `localStorage`; they still
load, as anonymous, and are rewritten in the `{"t":time,"n":name}` shape the
next time they're beaten. Attaching a name is guarded on the time, so a stale
prompt can't relabel a record that has since been beaten.

## License

[MIT](LICENSE).

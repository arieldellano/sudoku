# Issue tracker

**Resolutions applied 2026-12-04** — every issue below was fixed; see the note
under each finding for what changed and how it was verified. The findings
themselves are kept as the review record.

| # | Status | Fix |
| --- | --- | --- |
| [1](#1-any-pencil-note-on-digit-9-destroys-the-saved-game) | ✅ fixed | Notes encoded as 3 hex chars/cell; loads accept both 162 (legacy) and 243-char payloads. Verified end-to-end in Safari: digit-9 note written, page reloaded, board restored intact. |
| [2](#2-the-board-is-taller-than-the-viewport-and-the-overflow-is-unreachable) | ✅ fixed | `useBoardMetrics` measures the card's actual content box (chrome elements + computed gaps/paddings) instead of a 64px constant; `body`/`#app` use `margin: auto` so the app scrolls instead of clipping. Verified at 1024×664 and 375×667 (fits, no clip) and 320×480 (scrolls, reachable). |
| [3](#3-expert-and-the-entire-grandmaster-range-are-unreachable) | ✅ fixed | `generatePuzzle` retries on a fresh grid when a target stalls (up to 12 attempts, within budget). Presets now deliver exactly 41/34/28/23 (verified: 6/6 each, unique). Custom range clamped to 23–36 (23 is the smallest reliably delivered count; sparser targets stall and burn the budget) and the "Grandmaster" label retired. `state.givens` now reports the count actually delivered, and custom best times key on it. |
| [4](#4-digit-counts-go-negative-and-lock-the-primary-touch-input) | ✅ fixed | `NumPad` counts only solution-matching cells, floors the label at 0, and never disables a digit for being "done" (the keyboard stays unrestricted too). Verified in Safari: 7 wrong entries placed, pad kept all keys enabled, counts correct, status shows "✕ 7 wrong entries". |
| [5](#5-the-custom-dialogs-live-readout-and-the-start-button-disagree) | ✅ fixed | One parser (`clampGivens`) drives the readout and the Start button. Verified in Safari: typing `24.7` shows "25 clues · ≈ Expert" (and Start delivers 25). |
| [6](#6-right-click-notes-are-silently-dead-until-you-place-a-digit) | ✅ fixed | `lastDigit` defaults to 1 in `createGame` and in restored saves (and is persisted now). Verified in Safari on a fresh board and after a reload: right-click writes the note. |
| [7](#7-transient-animation-flags-never-clear) | ✅ fixed | `wrong` is one-shot (false on any transition that isn't a wrong placement); `pop` is an incrementing counter and the digit remounts per placement, so the pop genuinely replays. Verified by tests: wrong→correct clears the flag, replace increments the counter, erase clears both, undo clears both. |
| [8](#8-confetti-can-die-for-the-rest-of-the-session) | ✅ fixed | The effect cleanup now resets `activeRef`, so a re-run effect restarts the loop instead of leaving it dead. |
| [9](#9-no-accessible-representation-for-the-timer-or-hint-counters) | ✅ fixed | Header LED timers are `role="timer"`/`role="status"` with sr-only text ("Elapsed time mm:ss", "N hints remaining"); the status bar is `role="status" aria-live="polite"`; the board is `role="grid"` with `row`/`gridcell`, `aria-rowindex`/`aria-colindex` and `aria-selected`. Verified in Safari: all roles present, 81 gridcells in 9 rows, emoji aria-hidden. |
| [10](#10-dialogs-trap-no-focus-and-restore-none) | ✅ fixed | One shared `useDialog` hook (initial focus on the first control, Tab/Shift+Tab trap, restore focus to the trigger on close). Verified in Safari: initial focus on the input, forward-Tab wrap Start→input and Shift+Tab wrap input→Start, Escape returns focus to the Custom trigger. |
| [11](#11-pinch-zoom-is-disabled) | ✅ fixed | `maximumScale`/`userScalable: false` removed from the viewport export. |
| [12](#12-a-synchronous-localstorage-write-every-second-while-idle) | ✅ fixed | The persist effect skips writes whose only difference is the timer (flushed on `visibilitychange`→hidden, `pagehide`, and unmount). Verified in Safari: 0 `sudoku.save` writes in 4 s while idle; timer still ticks; `pagehide` flush writes the current timer. |
| [13](#13-npm-run-lint-lints-nothing) | ✅ fixed | ESLint 9 flat config (`eslint.config.mjs`, `next/core-web-vitals` + `next/typescript` via FlatCompat); `lint` script is `eslint .`; both `eslint` and `eslint-config-next` added to devDependencies. `npm run lint` now checks the repo (and caught one pre-existing unescaped entity, fixed). |

Also worth knowing (not addressed — kept as the review recorded them): `sudoku.best.custom.<n>` keys are not cleared by "Clear records" (the label reads as "all records" but only the four presets are removed); the `#fx` canvas is not resized mid-burst and uses 1 canvas px = 1 CSS px (soft on 2× displays); the board cells remain tabbable (81 tab stops) rather than roving-tabindex — grid roles + `aria-selected` are in place; no `devicePixelRatio` scaling on the canvas.

---

| # | Severity | Title |
| --- | --- | --- |
| [1](#1-any-pencil-note-on-digit-9-destroys-the-saved-game) | 🔴 high | Any pencil note on digit 9 destroys the saved game |
| [2](#2-the-board-is-taller-than-the-viewport-and-the-overflow-is-unreachable) | 🔴 high | Board taller than the viewport, overflow unreachable |
| [3](#3-expert-and-the-entire-grandmaster-range-are-unreachable) | 🟠 medium | "Expert" and the whole "Grandmaster" range unreachable |
| [4](#4-digit-counts-go-negative-and-lock-the-primary-touch-input) | 🟠 medium | Pad counts go negative and lock touch input |
| [5](#5-the-custom-dialogs-live-readout-and-the-start-button-disagree) | 🟡 low | Custom readout and Start button disagree |
| [6](#6-right-click-notes-are-silently-dead-until-you-place-a-digit) | 🟡 low | Right-click notes dead until you place a digit |
| [7](#7-transient-animation-flags-never-clear) | 🟡 low | Transient animation flags never clear |
| [8](#8-confetti-can-die-for-the-rest-of-the-session) | 🟡 low | Confetti can die for the rest of the session |
| [9](#9-no-accessible-representation-for-the-timer-or-hint-counters) | 🟠 medium | No accessible timer / hint readout; silent status |
| [10](#10-dialogs-trap-no-focus-and-restore-none) | 🟡 low | Dialogs trap no focus and restore none |
| [11](#11-pinch-zoom-is-disabled) | 🟡 low | Pinch-zoom disabled |
| [12](#12-a-synchronous-localstorage-write-every-second-while-idle) | 🟡 low | Synchronous `localStorage` write every second while idle |
| [13](#13-npm-run-lint-lints-nothing) | 🟡 low | `npm run lint` lints nothing |

---

## 1. Any pencil note on digit 9 destroys the saved game

**Severity:** high (silent data loss) · **Location:** `lib/persistence.ts:252` (write), `:304` (validate)
**Status:** reproduced end-to-end in Safari

`saveGame` encodes each cell's **9-bit** pencil-note mask into **two** hex characters:

```ts
notes += (cell.notes & 0x1ff).toString(16).padStart(2, '0');
```

Nine bits needs three hex digits: bit 9 is `256`, and `(256).toString(16)` is `"100"` —
`padStart(2, '0')` pads, it never truncates. The moment any cell holds a note for digit 9 the
`notes` field becomes **163** chars instead of 162, `loadGame`'s length guard rejects the whole
payload, and the persist effect immediately overwrites the save with a fresh untouched board.

The comment above the encoder (`:245`, "162 hex chars — two per cell (9-bit mask)") is
arithmetically impossible.

**Repro** — fresh board → select an empty cell → `N` → `9` → reload.

Measured on two identical fresh boards, differing only in the digit noted:

| pencil note | `notes` field length | survives reload |
| --- | --- | --- |
| digit 8 (`0x80`) | 162 | ✅ board restored exactly |
| **digit 9 (`0x100`)** | **163** | ❌ `boardChanged: true`, `started: false`, notes gone |

The bug bites precisely when pencil notes are most useful — digit 9 is a perfectly legal note, and
on a hard board 9 is often the least-constrained digit.

**Fix.** Widen the field to three hex digits (`padStart(3, '0')`, validate `3 * n`) **while still
accepting length 162** so existing saves aren't discarded — the alternative (a version bump) punishes
every player with a board in progress. Consider a fixed-width scheme that can't drift (`toString(16)`
per cell is the root of the class of bug: a self-delimiting encoding, or base64).

---

## 2. The board is taller than the viewport, and the overflow is unreachable

**Severity:** high (the title and status bar are off-screen at an ordinary window size)
**Location:** `hooks/useBoardMetrics.ts:13` (`MARGIN`), `app/globals.css:24` (`overflow: hidden`)

`useBoardMetrics` reserves `MARGIN = 64` for everything outside the board, but the real overhead
measures **115px** — 5 × 12px `#app` gaps (60) + card padding (28) + body padding (26.6).
That's a **51px shortfall**, and the board is sized roughly five cells too big as a result.

Measured at a plain **1024×664** window:

```text
#app height        704px   (viewport 664px)
h1.top            -20px    ← the "Sudoku" title is clipped off the top
app.bottom         684px    ← the status bar is clipped off the bottom
body overflow     hidden   ← and nothing can be scrolled back into view
```

`body { display: flex; align-items: center; overflow: hidden }` is the classic flexbox-centered
overflow: the item spills off *both* ends and `overflow: hidden` removes the scroll that would
recover either. The clipped-off bottom holds the mute / undo / ⚙️ options buttons and the 🏆 best-time
readout.

**Fix.** Measure the space the board actually has (the `#app` or `.card` container's content box)
instead of subtracting a constant from `window.innerHeight`; and/or let `body` scroll rather than
clipping. Verify at 1024×664, 320×480, and 375×667.

---

## 3. "Expert" and the entire "Grandmaster" range are unreachable

**Severity:** medium (the app ships boards it doesn't advertise) · **Location:** `lib/generator.ts:196`

Thinning removes **one** clue at a time and bails as soon as a whole pass removes nothing:

```ts
if (removed === 0) break; // target unreachable (e.g. below 17) — stop
```

Around 23–25 clues every remaining single removal creates a second solution, so the loop exits long
before sparse targets. Observed through the real UI:

| target | delivered |
| --- | --- |
| Easy 41 | 41, 41, 41 ✅ |
| Medium 34 | 34, 34, 34 ✅ |
| Hard 28 | 28, 28, 28 ✅ |
| **Expert 23** | **23, 24, 24, 26** |
| **Custom 17** | **25** |
| **Custom 19** | **24** |
| **Custom 21** | **23** |

This is *not* the documented 2-second-budget fallback — generation measured **1–32 ms**, nowhere near
`GENERATE_BUDGET_MS`. The algorithm simply gives up.

Two consequences beyond the difficulty itself:

- The dialog readout promises "≈ Grandmaster" and delivers an Expert-grade board.
- `state.givens` keeps the **requested** count, so the board mislabels itself and custom best times
  are keyed by a givens count the board doesn't actually have.

**Fix.** When a full pass with no singles fails, attempt removal of clue **pairs** (and only then
give up); or restart generation on a fresh grid; or clamp the advertised presets to what the solver
really reaches and retire the "Grandmaster" label. Whichever way it goes, make `state.givens` report
the count actually delivered.

---

## 4. Digit counts go negative and lock the primary touch input

**Severity:** medium · **Location:** `components/NumPad.tsx:37` (count), `:52`–`:53` (disable)

```ts
const left = 9 - counts[d];            // counts includes WRONG values
className={'pad-digit' + (left <= 0 ? ' done' : '')}
disabled={won || left <= 0}
```

The count treats wrong entries as placed, so `left` runs negative. Driving it from the keyboard
produced `aria-label="Digit 9, -34 remaining"` — a screen reader reads *"minus thirty-four
remaining"* — and once `left <= 0` the key is disabled.

I recorded **34 blocked pad attempts** after the lockout: a touch player (the pad is "the primary
input on touch" per the file's own header) who has mis-entered a digit cannot place that digit again
**anywhere**, not even into the empty cell where it belongs, and nothing on screen says to erase one
first.

**Fix.** Count only cells whose value matches the solution, floor the label at `0`
(`Math.max(0, …)`), and either leave the key enabled or make the reason visible
(e.g. "all nines placed — erase one").

---

## 5. The Custom dialog's live readout and the Start button disagree

**Severity:** low · **Location:** `components/CustomModal.tsx:19` vs `:59`

Two different clamps parse the same field:

| | parser | non-numeric fallback |
| --- | --- | --- |
| live readout (`clampGivensField`, `:19`) | `parseInt` | `CUSTOM_LIMITS.givens.min` (17) |
| Start button (`clampGivens`, `lib/difficulty.ts`) | `Number` | `DEFAULT_CUSTOM.givens` (28) |

`type="number"` keeps `input.value` for anything that parses as a float, so both paths are reachable:

| typed | readout shows | Start uses |
| --- | --- | --- |
| `"24.7"` | 24 | **25** |
| `"-"` | 17 | **28** |
| `"abc"` | 17 | **28** |
| `"1e2"` | 17 | **36** |
| `"99"` | 36 | 36 ✅ |
| `"17"` | 17 | 17 ✅ |

The readout is what the player reads as the promise, and it can be off by one — or by eleven.

**Fix.** Call `clampGivens` from both sites (or feed the readout the submit path's result) so one
function owns the parse.

---

## 6. Right-click notes are silently dead until you place a digit

**Severity:** low · **Location:** `hooks/useGame.ts:334`, `lib/game.ts:createGame`, `lib/persistence.ts:loadGame`

The status bar advertises *"Select a cell, then type a digit · right-click for notes"*, but:

```ts
if (prev.won || prev.lastDigit === 0) return;   // noteDigit
```

`createGame` initializes `lastDigit: 0`, and `loadGame` hard-resets it to `0`. So the documented
primary gesture does nothing — no note, no sound, no feedback — on a fresh board, and again after
**every reload**. Verified: right-click on a fresh board leaves `started: false` and no `.notes`
element; after placing one digit the same gesture writes the note.

**Fix.** Default `lastDigit` to a real digit (1), or when it is `0` note the digit the selected
cell's peers most need. If the gesture genuinely requires a last-used digit, say so in the status
text instead of advertising it flatly.

---

## 7. Transient animation flags never clear

**Severity:** low (cosmetic, plus a comment that lies) · **Location:** `lib/game.ts:137`–`:138`

```ts
wrong: wrong ? true : cell.wrong,
pop: value !== cell.value,
```

`CellState`'s comment in `lib/types.ts` says these flags are *"Cleared on the next update to that
cell"*. Verified otherwise:

- Place a wrong digit, then correct it → `wrong` is **still `true`** on the fixed cell. That directly
  contradicts `clearTransientFlags` (`game.ts:70`), which exists to clear exactly these two flags and
  is only ever reached by undo.
- `pop` stays in the class list when a value is **replaced**, so `.cell.pop .num { animation: valuePop }`
  never restarts — CSS only replays an animation whose class was removed and re-added. The pop plays the
  first time a cell is filled and then not again until that cell is erased.

**Fix.** Drop the flags in the same transition that supersedes them (`wrong: wrong`, and clear `pop`
when a cell's value is replaced), or move both to a short-lived `Map` keyed by cell so the class is
genuinely removed and the animation can replay.

---

## 8. Confetti can die for the rest of the session

**Severity:** low · **Location:** `components/Confetti.tsx:73`–`:78`

```ts
if (alive > 0) rafRef.current = requestAnimationFrame(tick);
else { ctx.clearRect(…); activeRef.current = false; }
…
if (!activeRef.current) { activeRef.current = true; rafRef.current = requestAnimationFrame(tick); }
return () => cancelAnimationFrame(rafRef.current);
```

The cleanup cancels the pending frame but leaves `activeRef.current === true`, while the restart is
gated on `!activeRef.current`. Nothing else ever resets the flag — so any effect re-run while a burst
is still in flight means the new burst's loop **never starts**, and the canvas stays empty for the rest
of the page session.

Triggers: winning twice inside ~1.5–2 s (solve → ↩️ undo → replace the last digit — easy with the
record dialog dismissed), and React's `StrictMode` double-mount with a non-zero nonce (`reactStrictMode`
is on in `next.config.mjs`, so this one is dev-only).

**Fix.** `activeRef.current = false` in the cleanup, or drop the guard — the effect already owns the
loop it starts.

---

## 9. No accessible representation for the timer or hint counters

**Severity:** medium (accessibility) · **Location:** `components/SevenSeg.tsx:36`, `components/StatusBar.tsx:63`

Both LED counters in the header are drawn entirely with CSS and carry **no text at all**:

```ts
<span className="counter seg-display" aria-hidden="true">
```

Measured in the page: all three `.seg-display` counters are `aria-hidden="true"` with
`textContent === ""`. The two most important live readouts on the board — elapsed time and hints
remaining — are simply absent from the accessibility tree, and the `⏱️` / `💡` emoji spans inside
`.led` carry no text alternative either.

Separately, `.status` (`StatusBar.tsx:63`) has no `aria-live`, so the messages that change without
focus ("✕ 3 wrong entries", "🎉 Solved! Time 04:12", pencil-mode entry/exit) are announced to nobody.
Measured: `aria-live` is `null`.

The board itself is `<button>`s with `aria-label`s and no `role="grid"` / `role="gridcell"`, so the
custom arrow-key navigation the app implements has nothing to navigate *in* for AT users.

**Fix.** Put `role="timer"` + `aria-live="off"` (or a polite live region) with a real `mm:ss` text
alternative on the counters, add `role="status" aria-live="polite"` to `.status`, and expose the grid
with `role="grid"` / `row` / `gridcell` plus `aria-selected` on the selected cell.

---

## 10. Dialogs trap no focus and restore none

**Severity:** low (accessibility) · **Location:** `components/CustomModal.tsx`, `components/OptionsModal.tsx`, `components/RecordModal.tsx`

`role="dialog" aria-modal="true"` is declared, but nothing enforces it. Measured with the Options
dialog open: `focusTrappedInModal: false`, `document.activeElement === document.body`. A keyboard user
tabs straight into the board behind the overlay. On close, focus lands back on `body` rather than the
⚙️ trigger that opened it. `RecordModal` does autofocus its input (verified) — the other two don't move
focus in at all.

Also worth noting: `title`-only buttons elsewhere are fine (`aria-label` present everywhere, measured
zero unlabelled icon buttons), and every dialog input is wrapped in a `<label>`.

**Fix.** One shared `useDialog(id)` hook: focus the first control on open, trap Tab inside, restore
focus to the trigger on close.

---

## 11. Pinch-zoom is disabled

**Severity:** low (accessibility) · **Location:** `app/layout.tsx:14`

```ts
maximumScale: 1,
userScalable: false,
```

WCAG 1.4.4. The board's digits are already the smallest text on screen, and the 51px layout shortfall
in [#2](#2-the-board-is-taller-than-the-viewport-and-the-overflow-is-unreachable) makes a
zoomable viewport more necessary, not less. Drop both properties.

---

## 12. A synchronous `localStorage` write every second while idle

**Severity:** low (performance) · **Location:** `hooks/useGame.ts:228`

The persist effect keys on the whole `state` object, and the timer ticks `state` every second — so a
board that is merely *running* re-serializes and re-writes `sudoku.save` once a second. Measured with
`Storage.prototype.setItem` instrumented: **3 writes in 3 seconds**, ~**575 bytes** each, i.e. ~86k
serialized boards per hour of play, each a synchronous main-thread write.

**Fix.** Skip persistence when only `timer` changed (and flush the timer on pause / unmount /
`visibilitychange`), or debounce writes to ~5 s.

---

## 13. `npm run lint` lints nothing

**Severity:** low (tooling) · **Location:** `package.json:12`, `README.md`

ESLint is not installed and there is no config file, so `npm run lint` (`next lint`) opens an
**interactive picker** and waits for input rather than checking anything:

```text
? How would you like to configure ESLint? …
❯ Strict (recommended)
  Base
  Cancel
```

The README lists `npm run lint` as a check to run, which invites an agent or a new contributor to
believe a check happened. `next lint` is also deprecated and will be removed in Next 16.

**Fix.** Either wire up ESLint 9 flat config with `eslint-config-next` (and add both to
`devDependencies`), or replace the script with `tsc --noEmit` plus whatever formatter is chosen and
update the README to match.

---

## Also worth knowing (no action taken)

- **`git log` reports "does not have any commits yet"** — every file in the app is untracked. Fixing
  anything above means branching from an initial commit first; per the workspace rules the fix lands as a
  squashed PR, never directly on `main`.
- **`aria-controls` on the ⚙️ / ↩️ / 🔊 buttons** don't reference the dialogs they open, so AT users get
  no state link between trigger and dialog.
- **`sudoku.best.custom.<n>` keys are never cleared** by the dialog's "Clear records" button
  (`persistence.ts:clearBests` removes the four presets only) — accurate to the code comment, but the
  button label reads as "all records". Either scope the label or include the custom keys.
- **`#fx` keeps a stale size after a window resize** — `Confetti` sets `canvas.width/height` only at win
  time, so a burst mid-resize draws into the old box. Harmless today; 1 canvas px is 1 CSS px (no
  `devicePixelRatio` scaling), so it is soft on 2× displays.
- **The number pad locks a digit at `left <= 0` while the keyboard stays unrestricted** — see
  [#4](#4-digit-counts-go-negative-and-lock-the-primary-touch-input); worth reconciling the two input
  paths whichever way the count is fixed.

---

## Verified working (kept so the next review doesn't re-litigate it)

**Checks:** `tsc --noEmit` clean · `next build` clean (page 10.8 kB / 114 kB first load).

**Generator.** Unique-solution guarantee holds — `countSolutions === 1` across all four presets and
five custom targets; givens always agree with the advertised solution; every grid valid by row, column
and box; `countSolutions` does **not** mutate the caller's array; `boxOf` and the `UNITS` table are
arithmetically correct.

**Rules.** Givens protected against `setDigit` / `eraseCell` / `toggleNote`; out-of-range digits
(`0`, `10`) no-op; a repeated wrong digit is not double-counted in `errors`; `autoErase` strips the
digit from exactly the free peers and leaves givens and filled cells alone; notes mode toggles and
untouched cells keep identity; win detection fires exactly on a full correct board and freezes all
further input; hint limits enforced.

**Copy-on-write is real.** One placement reallocates 1 of 9 rows and 1 cell; a 40-move undo stack still
shares **170 of 369** row arrays with the live grid, so the memoized `Cell`s do their job.

**Product behavior, driven in the browser.** Keyboard fully inert while any dialog is open (digits,
`h`, `n`, `r`, `0` sent — `saveChangedWhileOpen: false`); Escape closes all three dialogs; Skip /
Escape / clicking away banks the time and loses only the name; names collapsed, trimmed and capped at 14
(`"   Ada   Lovelace   extra-long  "` → `"Ada Lovelace e"`); guard on `setBestName` means a stale prompt
can't relabel a beaten record; clearing records updates the 🏆 readout live; toggling Undo off hides the
button, kills Ctrl/⌘+Z, drops the stack and persists the setting; a won board restores with timer,
errors and hint count intact; pencil notes on digits 1–8 round-trip exactly; `saveGame`/`loadGame`
reject malformed payloads rather than restoring garbage.

**A harness note, to save the next reviewer the detour.** `.cell` nodes come back from
`querySelectorAll` in **box-major** DOM order (the board is a 3×3 grid of 3×3 boxes), not row-major.
Indexing them positionally reports "the digit landed in the wrong cell" 12 times per solve. Select by
`dataset.idx`. Similarly, dispatching a key within ~80 ms of dismissing a dialog can hit the previous
listener, which early-returns while `anyModalOpen` was `true` — that is a passive-effect flush window, not
a broken shortcut; Ctrl/⌘+Z and ↩️ both work when measured with room to commit.

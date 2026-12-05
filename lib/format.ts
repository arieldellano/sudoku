// The timer and best times cap at 99:59.
export const TIMER_CAP_SEC = 5999;

// mm:ss formatting for the timer and best times; caps at 99:59.
export function formatTime(sec: number): string {
  const s = Math.min(TIMER_CAP_SEC, Math.max(0, Math.floor(sec)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m < 10 ? '0' + m : m}:${r < 10 ? '0' + r : r}`;
}

// mm:ss split, for the two-sided LED timer (no colon character needed).
export function splitTime(sec: number): { mm: string; ss: string } {
  const s = Math.min(TIMER_CAP_SEC, Math.max(0, Math.floor(sec)));
  return {
    mm: String(Math.floor(s / 60)).padStart(2, '0'),
    ss: String(s % 60).padStart(2, '0'),
  };
}

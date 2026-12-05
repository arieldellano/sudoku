import { splitTime } from '@/lib/format';
import { SevenSeg } from './SevenSeg';

interface HeaderProps {
  timer: number;
  hintsLeft: number;
  onReset: () => void;
  rootRef: React.RefObject<HTMLDivElement | null>;
}

export function Header({ timer, hintsLeft, onReset, rootRef }: HeaderProps) {
  const { mm, ss } = splitTime(timer);
  return (
    <div className="header" ref={rootRef}>
      <div className="led" role="timer" aria-live="off">
        <span className="ico" aria-hidden="true">⏱️</span>
        <SevenSeg text={mm} digits={2} />
        <span className="seg-colon" aria-hidden="true">:</span>
        <SevenSeg text={ss} digits={2} />
        <span className="sr-only">{`Elapsed time ${mm}:${ss}`}</span>
      </div>
      <button
        type="button"
        className="reset-btn"
        title="New game (R)"
        aria-label="New game"
        onClick={onReset}
      >
        <span className="face" aria-hidden="true">↻</span>
      </button>
      <div className="led" role="status" aria-live="polite">
        <span className="ico" aria-hidden="true">💡</span>
        <SevenSeg text={String(hintsLeft).padStart(3, '0')} digits={3} />
        <span className="sr-only">{`${hintsLeft} ${hintsLeft === 1 ? 'hint' : 'hints'} remaining`}</span>
      </div>
    </div>
  );
}

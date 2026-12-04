import { RefObject } from 'react';
import type { DifficultyName } from '@/lib/types';

interface DifficultyBarProps {
  active: DifficultyName;
  onSelect: (difficulty: DifficultyName) => void;
  onCustom: () => void;
  rootRef: RefObject<HTMLDivElement | null>;
}

const PRESETS: { key: Exclude<DifficultyName, 'custom'>; label: string }[] = [
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
  { key: 'expert', label: 'Expert' },
];

export function DifficultyBar({ active, onSelect, onCustom, rootRef }: DifficultyBarProps) {
  return (
    <div className="difficulty-bar" ref={rootRef}>
      {PRESETS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          className={active === key ? 'active' : undefined}
          onClick={() => onSelect(key)}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        className={active === 'custom' ? 'active' : undefined}
        aria-haspopup="dialog"
        aria-controls="custom-dialog"
        onClick={onCustom}
      >
        Custom
      </button>
    </div>
  );
}

// Difficulty presets and the custom-puzzle rules. Pure — safe to import anywhere.

import type { BoardConfig, DifficultyName } from './types';

export const DIFFICULTIES: Record<
  Exclude<DifficultyName, 'custom'>,
  BoardConfig
> = {
  easy: { givens: 41, label: 'Easy' },
  medium: { givens: 34, label: 'Medium' },
  hard: { givens: 28, label: 'Hard' },
  expert: { givens: 23, label: 'Expert' },
};

// ---- Custom difficulty ------------------------------------------------------
// A custom board is just a givens count. 23 is the smallest count this
// generator delivers reliably (sparser targets stall and burn the generation
// budget — see lib/generator.ts); 36 is comfortably relaxed.
export const CUSTOM_LIMITS = {
  givens: { min: 23, max: 36 },
} as const;

export function clampGivens(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n)
    ? Math.max(CUSTOM_LIMITS.givens.min, Math.min(CUSTOM_LIMITS.givens.max, n))
    : DEFAULT_CUSTOM.givens;
}

export const DEFAULT_CUSTOM: BoardConfig = {
  givens: 28,
  label: 'Custom',
};

// A short label for a givens count, used by the custom dialog's live readout.
export function describeGivens(givens: number): string {
  if (givens >= 40) return 'Easy';
  if (givens >= 34) return 'Medium';
  if (givens >= 28) return 'Hard';
  return 'Expert';
}

// Resolve a difficulty name to its board config. 'custom' is resolved against a
// caller-supplied custom config (the live one lives in persistence/state).
export function getConfig(
  difficulty: DifficultyName,
  custom: BoardConfig = DEFAULT_CUSTOM
): BoardConfig {
  if (difficulty === 'custom') {
    return { givens: custom.givens, label: 'Custom' };
  }
  return DIFFICULTIES[difficulty];
}

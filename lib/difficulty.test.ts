import { describe, expect, it } from 'vitest';
import {
  CUSTOM_LIMITS,
  DEFAULT_CUSTOM,
  DIFFICULTIES,
  clampGivens,
  describeGivens,
  getConfig,
} from './difficulty';

describe('clampGivens', () => {
  it('clamps into the custom limits', () => {
    expect(clampGivens(0)).toBe(CUSTOM_LIMITS.givens.min);
    expect(clampGivens(100)).toBe(CUSTOM_LIMITS.givens.max);
    expect(clampGivens(30)).toBe(30);
  });

  it('rounds to whole clues', () => {
    expect(clampGivens(28.4)).toBe(28);
    expect(clampGivens(28.6)).toBe(29);
  });

  it('falls back to the default for non-numbers', () => {
    expect(clampGivens('abc')).toBe(DEFAULT_CUSTOM.givens);
    expect(clampGivens(NaN)).toBe(DEFAULT_CUSTOM.givens);
  });

  it('accepts numeric strings — the dialog field is free text', () => {
    expect(clampGivens('31')).toBe(31);
    // Number('') is 0, which clamps to the minimum rather than failing.
    expect(clampGivens('')).toBe(CUSTOM_LIMITS.givens.min);
  });
});

describe('describeGivens', () => {
  it('labels the preset ranges', () => {
    expect(describeGivens(41)).toBe('Easy');
    expect(describeGivens(34)).toBe('Medium');
    expect(describeGivens(28)).toBe('Hard');
    expect(describeGivens(23)).toBe('Expert');
  });
});

describe('getConfig', () => {
  it('resolves presets to their fixed config', () => {
    expect(getConfig('easy')).toEqual(DIFFICULTIES.easy);
    expect(getConfig('expert')).toEqual(DIFFICULTIES.expert);
  });

  it('resolves custom against the caller-supplied config', () => {
    expect(getConfig('custom', { givens: 30, label: 'Custom' })).toEqual({
      givens: 30,
      label: 'Custom',
    });
  });

  it('defaults custom to DEFAULT_CUSTOM', () => {
    expect(getConfig('custom').givens).toBe(DEFAULT_CUSTOM.givens);
  });
});
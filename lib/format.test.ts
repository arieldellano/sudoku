import { describe, expect, it } from 'vitest';
import { TIMER_CAP_SEC, formatTime, splitTime } from './format';

describe('formatTime', () => {
  it('formats mm:ss', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(61)).toBe('01:01');
    expect(formatTime(599)).toBe('09:59');
  });

  it('floors sub-second values', () => {
    expect(formatTime(61.9)).toBe('01:01');
  });

  it('caps at 99:59', () => {
    expect(formatTime(TIMER_CAP_SEC)).toBe('99:59');
    expect(formatTime(99999)).toBe('99:59');
  });

  it('clamps negatives', () => {
    expect(formatTime(-5)).toBe('00:00');
  });
});

describe('splitTime', () => {
  it('splits into two-digit parts', () => {
    expect(splitTime(0)).toEqual({ mm: '00', ss: '00' });
    expect(splitTime(599)).toEqual({ mm: '09', ss: '59' });
  });

  it('caps at 99:59', () => {
    expect(splitTime(99999)).toEqual({ mm: '99', ss: '59' });
  });
});
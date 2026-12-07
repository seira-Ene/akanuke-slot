import { describe, expect, it } from 'vitest';
import { GRADUATION_TURN, seasonChanged, toPeriod } from './calendar';

describe('toPeriod', () => {
  it.each([
    [0, '1年目 春', 1],
    [1, '1年目 春', 2],
    [2, '1年目 春', 3],
    [3, '1年目 夏', 1],
    [6, '1年目 秋', 1],
    [9, '1年目 冬', 1],
    [11, '1年目 冬', 3],
    [12, '2年目 春', 1],
    [47, '4年目 冬', 3],
    [48, '社会人 1年目 春', 1],
    [60, '社会人 2年目 春', 1],
  ])('turn %i → %s（%i 回目）', (turn, label, step) => {
    const p = toPeriod(turn);
    expect(p.label).toBe(label);
    expect(p.step).toBe(step);
  });

  it('卒業は 48 スピン目から。進み具合は 0 → 1 で頭打ち', () => {
    expect(GRADUATION_TURN).toBe(48);
    expect(toPeriod(47).graduated).toBe(false);
    expect(toPeriod(48).graduated).toBe(true);
    expect(toPeriod(0).progress).toBe(0);
    expect(toPeriod(24).progress).toBe(0.5);
    expect(toPeriod(48).progress).toBe(1);
    expect(toPeriod(100).progress).toBe(1);
  });

  it.each([-1, 1.5, Number.NaN])('不正な turn（%s）はエラー', (turn) => {
    expect(() => toPeriod(turn)).toThrow('turn');
  });
});

describe('seasonChanged', () => {
  it('季節・学年・卒業の境目で true', () => {
    expect(seasonChanged(0, 1)).toBe(false);
    expect(seasonChanged(2, 3)).toBe(true);
    expect(seasonChanged(11, 12)).toBe(true);
    expect(seasonChanged(47, 48)).toBe(true);
  });
});

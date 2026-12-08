import { describe, expect, it } from 'vitest';
import { GRADUATION_TURN, toPeriod } from './calendar';

describe('toPeriod（1 回転 = 1 年）', () => {
  it.each([
    [0, '1年目', 1, false],
    [1, '2年目', 2, false],
    [2, '3年目', 3, false],
    [3, '4年目', 4, false],
    [4, '卒業！', 4, true],
    [10, '卒業！', 4, true],
  ])('turn %i → %s', (turn, label, year, graduated) => {
    const p = toPeriod(turn);
    expect(p.label).toBe(label);
    expect(p.year).toBe(year);
    expect(p.graduated).toBe(graduated);
  });

  it('4 回で卒業。進み具合は 1 回ごとに 1/4 ずつ進み、1 で頭打ち', () => {
    expect(GRADUATION_TURN).toBe(4);
    expect([0, 1, 2, 3, 4, 9].map((t) => toPeriod(t).progress)).toEqual([0, 0.25, 0.5, 0.75, 1, 1]);
  });

  it.each([-1, 1.5, Number.NaN])('不正な turn（%s）はエラー', (turn) => {
    expect(() => toPeriod(turn)).toThrow('turn');
  });
});

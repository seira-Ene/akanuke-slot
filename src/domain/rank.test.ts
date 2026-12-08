import { describe, expect, it } from 'vitest';
import { isRankUp, RANKS, RANK_MIN, toRank } from './rank';

describe('toRank', () => {
  it.each([
    [0, 'G'],
    [34, 'G'],
    [35, 'F'],
    [74, 'F'],
    [75, 'E'],
    [119, 'E'],
    [120, 'D'],
    [169, 'D'],
    [170, 'C'],
    [229, 'C'],
    [230, 'B'],
    [299, 'B'],
    [300, 'A'],
    [399, 'A'],
    [400, 'S'],
    [999, 'S'],
  ] as const)('%i → %s', (value, rank) => {
    expect(toRank(value)).toBe(rank);
  });

  it('しきい値は G から S へ単調に増える', () => {
    const mins = RANKS.map((r) => RANK_MIN[r]);
    expect(mins).toEqual([...mins].sort((a, b) => a - b));
    expect(new Set(mins).size).toBe(RANKS.length);
  });
});

describe('isRankUp', () => {
  it('ランクが上がったときだけ true（同じランク・下がったときは false）', () => {
    expect(isRankUp(30, 40)).toBe(true);
    expect(isRankUp(40, 50)).toBe(false);
    expect(isRankUp(80, 70)).toBe(false);
  });
});

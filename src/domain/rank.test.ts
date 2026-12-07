import { describe, expect, it } from 'vitest';
import { RANKS, RANK_MIN, toRank } from './rank';

describe('toRank', () => {
  it.each([
    [0, 'G'],
    [19, 'G'],
    [20, 'F'],
    [39, 'F'],
    [40, 'E'],
    [59, 'E'],
    [60, 'D'],
    [79, 'D'],
    [80, 'C'],
    [99, 'C'],
    [100, 'B'],
    [129, 'B'],
    [130, 'A'],
    [159, 'A'],
    [160, 'S'],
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

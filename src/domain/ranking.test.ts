import { describe, expect, it } from 'vitest';
import { normalCdf, PEER_COUNT, peerDistribution, peerRank } from './ranking';

describe('normalCdf', () => {
  it.each([
    [0, 0.5],
    [1, 0.841345],
    [-1, 0.158655],
    [1.96, 0.975002],
    [3, 0.99865],
  ])('Φ(%s) ≈ %s', (z, expected) => {
    expect(normalCdf(z)).toBeCloseTo(expected, 5);
  });
});

describe('peerRank', () => {
  it('同世代の平均ちょうどなら約 5,000 位', () => {
    const { mean } = peerDistribution(12);
    expect(peerRank(mean, 12)).toBeGreaterThanOrEqual(4990);
    expect(peerRank(mean, 12)).toBeLessThanOrEqual(5010);
  });

  it('1〜10,000 位の範囲に収まる', () => {
    expect(peerRank(0, 0)).toBeLessThanOrEqual(PEER_COUNT);
    expect(peerRank(100_000, 0)).toBe(1);
    expect(peerRank(-100_000, 48)).toBe(PEER_COUNT);
  });

  it('総合値が増えると順位は下がらない（単調）', () => {
    for (const turn of [0, 12, 48]) {
      let prev = Infinity;
      for (let total = 0; total <= 3000; total += 25) {
        const r = peerRank(total, turn);
        expect(r).toBeLessThanOrEqual(prev);
        prev = r;
      }
    }
  });

  it('同じ総合値なら、時期が進むほど順位は下がる（同世代も成長する）', () => {
    expect(peerRank(500, 24)).toBeGreaterThan(peerRank(500, 12));
  });
});

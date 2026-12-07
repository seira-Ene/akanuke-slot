import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { seededRng } from '../test/helpers';
import { peerRank } from './ranking';
import { median, simulatePlayer } from './simulate';

/**
 * バランスの目標値を固定するテスト（数値を変えたら npm run sim で確認し、目標から外れたら調整する）。
 * シード付き乱数なので毎回同じ結果になる。
 */
const PLAYERS = 300;
function runs(completionRate: number, seed: number) {
  const rng = seededRng(seed);
  return Array.from({ length: PLAYERS }, () => simulatePlayer(SAMPLE_CATEGORIES, completionRate, rng));
}

describe('バランス（48 スピンで卒業）', () => {
  const skipAll = runs(0, 1);
  const average = runs(0.7, 2);
  const doAll = runs(1, 3);

  it('平均的なプレイ（完了率 70%）で、卒業時に A 以上が 2〜3 個', () => {
    const a = median(average.map((r) => r.countAtLeast('A')));
    expect(a).toBeGreaterThanOrEqual(2);
    expect(a).toBeLessThanOrEqual(3);
  });

  it('S は簡単には全部そろわない（平均的なプレイで 2 個以下）', () => {
    expect(median(average.map((r) => r.countAtLeast('S')))).toBeLessThanOrEqual(2);
  });

  it('現実のアクションを完了するほど、卒業時の順位が良い', () => {
    const r0 = median(skipAll.map((r) => r.finalPeerRank));
    const r70 = median(average.map((r) => r.finalPeerRank));
    const r100 = median(doAll.map((r) => r.finalPeerRank));
    expect(r0).toBeGreaterThan(r70);
    expect(r70).toBeGreaterThan(r100);
  });

  it('平均的なプレイの卒業時の順位は 100〜600 位（上位に入れるが、1 位は簡単ではない）', () => {
    const r = median(average.map((x) => x.finalPeerRank));
    expect(r).toBeGreaterThanOrEqual(100);
    expect(r).toBeLessThanOrEqual(600);
  });

  it('最初は真ん中（約 5,000 位）から始まり、学年が進むほど順位が上がる', () => {
    expect(peerRank(60, 0)).toBeGreaterThanOrEqual(4900);
    expect(peerRank(60, 0)).toBeLessThanOrEqual(5100);
    const yearly = [0, 1, 2, 3].map((y) => peerRank(median(average.map((r) => r.totalsByYear[y] ?? 0)), (y + 1) * 12));
    for (let i = 1; i < yearly.length; i++) {
      expect(yearly[i]).toBeLessThan(yearly[i - 1] ?? Infinity);
    }
  });
});

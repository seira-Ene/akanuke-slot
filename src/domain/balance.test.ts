import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { MILESTONE_AGES, YEARS_PER_SPIN } from './life';
import { peerRank } from './ranking';
import { median, quantile, simulatePlayer } from './simulate';

/**
 * バランスの目標値を固定するテスト（数値を変えたら npm run sim で確認し、目標から外れたら調整する）。
 * シード付き乱数なので毎回同じ結果になる。
 */
const PLAYERS = 1000;
const rng = seededRng(1);
const runs = Array.from({ length: PLAYERS }, () => simulatePlayer(rng));

describe('バランス（1 回で 2 歳、15 回で 30 歳ゴール）', () => {
  it('30 歳のゴール時に、ふつうは A 以上が 2〜3 個', () => {
    const a = median(runs.map((r) => r.countAtLeast('A')));
    expect(a).toBeGreaterThanOrEqual(2);
    expect(a).toBeLessThanOrEqual(3);
  });

  it('得意カテゴリはゴール時に S に届く（中央値で）', () => {
    expect(median(runs.map((r) => r.final.stats[r.final.strong]))).toBeGreaterThanOrEqual(400);
  });

  it('S は簡単には全部そろわない（S は中央値で 1〜2 個、全部 S の人は 1% 未満）', () => {
    const s = median(runs.map((r) => r.countAtLeast('S')));
    expect(s).toBeGreaterThanOrEqual(1);
    expect(s).toBeLessThanOrEqual(2);
    expect(runs.filter((r) => r.countAtLeast('S') === 6).length).toBeLessThan(PLAYERS * 0.01);
  });

  it('どんなに運が悪くても、ゴール時に B 以上が 1 つはある', () => {
    expect(Math.min(...runs.map((r) => r.countAtLeast('B')))).toBeGreaterThanOrEqual(1);
  });

  it('8 割以上のスピンでどこかのランクが上がる（ファンファーレが鳴る）', () => {
    const spins = runs.flatMap((r) => r.rankUpsBySpin);
    expect(spins.filter((n) => n > 0).length / spins.length).toBeGreaterThanOrEqual(0.8);
  });

  it('0 歳は真ん中（約 50 万位）から始まり、年代の節目（6・12・18・22・30 歳）ごとに順位が上がる', () => {
    expect(peerRank(60, 0)).toBeGreaterThanOrEqual(499_000);
    expect(peerRank(60, 0)).toBeLessThanOrEqual(501_000);
    const atMilestones = MILESTONE_AGES.filter((a) => a > 0).map((age) =>
      median(runs.map((r) => r.peerRanksBySpin[age / YEARS_PER_SPIN - 1] ?? 0)),
    );
    expect(atMilestones[0]).toBeLessThan(500_000);
    for (let i = 1; i < atMilestones.length; i++) {
      expect(atMilestones[i]).toBeLessThan(atMilestones[i - 1] ?? Infinity);
    }
  });

  it('カットイン（ゴール以外）は 1 周で中央値 1〜4 回（多すぎず、少なすぎない）', () => {
    const counts = runs.map((r) => r.cutIns.filter((k) => k !== null && k !== 'goal').length);
    const m = median(counts);
    expect(m).toBeGreaterThanOrEqual(1);
    expect(m).toBeLessThanOrEqual(4);
  });

  it('チャンスゾーンは 1 周で平均 1〜3 回、特別ミッションは 4 回発生して成功率は 4〜6 割', () => {
    const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
    const zones = sum(runs.map((r) => r.zones)) / PLAYERS;
    expect(zones).toBeGreaterThanOrEqual(1);
    expect(zones).toBeLessThanOrEqual(3);
    expect(runs.every((r) => r.missionsIssued === 4)).toBe(true);
    const rate = sum(runs.map((r) => r.missionsSucceeded)) / sum(runs.map((r) => r.missionsIssued));
    expect(rate).toBeGreaterThanOrEqual(0.4);
    expect(rate).toBeLessThanOrEqual(0.6);
  });
});

/** ★10 や 1 位のような珍しい結果は、人数を増やして確かめる */
const MANY = 20_000;
const manyRng = seededRng(2);
const many = Array.from({ length: MANY }, () => simulatePlayer(manyRng));
const share = (f: (r: (typeof many)[number]) => boolean) => many.filter(f).length / MANY;

describe('バランス（30 歳の順位は同世代 100 万人中・★1〜★10 のピラミッド）', () => {
  it('30 歳の順位：中央値は数万〜十数万位、上位 10% は数千位以内、上位 0.5% は数十位以内', () => {
    const ranks = many.map((r) => r.finalPeerRank);
    const m = median(ranks);
    expect(m).toBeGreaterThanOrEqual(10_000);
    expect(m).toBeLessThanOrEqual(199_999);
    expect(quantile(ranks, 0.1)).toBeLessThanOrEqual(9_999);
    expect(quantile(ranks, 0.005)).toBeLessThanOrEqual(99);
  });

  it('1 位になれるのは 0.1〜0.5% の人だけ', () => {
    const first = share((r) => r.finalPeerRank === 1);
    expect(first).toBeGreaterThanOrEqual(0.001);
    expect(first).toBeLessThanOrEqual(0.005);
  });

  it('★はピラミッド：★1〜3 が約 6 割、★4〜6 が約 3 割、★7〜8 が 6〜10%、★9 が 1〜2%、★10 は 0.15% 以下', () => {
    const stars = (lo: number, hi: number) => share((r) => (r.stars ?? 0) >= lo && (r.stars ?? 0) <= hi);
    expect(stars(1, 3)).toBeGreaterThanOrEqual(0.55);
    expect(stars(1, 3)).toBeLessThanOrEqual(0.65);
    expect(stars(4, 6)).toBeGreaterThanOrEqual(0.25);
    expect(stars(4, 6)).toBeLessThanOrEqual(0.35);
    expect(stars(7, 8)).toBeGreaterThanOrEqual(0.06);
    expect(stars(7, 8)).toBeLessThanOrEqual(0.1);
    expect(stars(9, 9)).toBeGreaterThanOrEqual(0.01);
    expect(stars(9, 9)).toBeLessThanOrEqual(0.02);
    expect(stars(10, 10)).toBeGreaterThan(0);
    expect(stars(10, 10)).toBeLessThanOrEqual(0.0015);
    expect(median(many.map((r) => r.stars ?? 0))).toBe(3);
  });
});

import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { seededRng } from '../test/helpers';
import { applySpin, canSpin, INITIAL_STAT, newGame, resolveAction, spin, totalOf } from './game';
import { STAT_MAX } from './growth';
import { mapStatIds, STAT_IDS, type GameState, type RealAction, type SpinGains } from './types';

const gains = (delta: number): SpinGains => mapStatIds(() => ({ delta, rarity: 'normal' as const }));
const action: RealAction = { itemId: 1, statId: 'skincare', title: '洗顔', status: 'pending' };
const base: GameState = {
  turn: 0,
  stats: mapStatIds(() => 10),
  strong: 'skincare',
  weak: 'hair',
  boost: false,
  lastSpin: null,
};

describe('newGame', () => {
  it('初期値は範囲内、得意と苦手は別のカテゴリ、turn 0、未スピン', () => {
    const rng = seededRng(1);
    for (let i = 0; i < 500; i++) {
      const g = newGame(rng);
      expect(g.turn).toBe(0);
      expect(g.lastSpin).toBeNull();
      expect(g.boost).toBe(false);
      expect(g.strong).not.toBe(g.weak);
      for (const id of STAT_IDS) {
        expect(g.stats[id]).toBeGreaterThanOrEqual(INITIAL_STAT.min);
        expect(g.stats[id]).toBeLessThanOrEqual(INITIAL_STAT.max);
      }
    }
  });
});

describe('applySpin', () => {
  it('値を加算し、turn を進め、未対応のアクションを記録する（元の state は変えない）', () => {
    const snapshot = structuredClone(base);
    const next = applySpin(base, gains(3), action);
    expect(base).toEqual(snapshot);
    expect(next.turn).toBe(1);
    expect(next.stats.skincare).toBe(13);
    expect(next.lastSpin).toEqual({ turn: 0, gains: gains(3), action, boosted: false });
  });

  it('上限 999 を超えない', () => {
    const near = { ...base, stats: mapStatIds(() => STAT_MAX - 1) };
    expect(applySpin(near, gains(20), action).stats.body).toBe(STAT_MAX);
  });

  it('ブーストは消費され、スピンの記録に残る', () => {
    const next = applySpin({ ...base, boost: true }, gains(3), action);
    expect(next.boost).toBe(false);
    expect(next.lastSpin?.boosted).toBe(true);
  });
});

describe('回す → 完了/スキップ の流れ', () => {
  it('未対応のアクションがある間は回せない', () => {
    const next = applySpin(base, gains(3), action);
    expect(canSpin(next)).toBe(false);
    expect(() => spin(next, SAMPLE_CATEGORIES, seededRng(1))).toThrow('完了');
  });

  it('完了すると回せるようになり、次の 1 回にブーストがかかる', () => {
    const done = resolveAction(applySpin(base, gains(3), action), 'done');
    expect(done.lastSpin?.action.status).toBe('done');
    expect(done.boost).toBe(true);
    expect(canSpin(done)).toBe(true);
  });

  it('スキップでも回せるが、ブーストはつかない', () => {
    const skipped = resolveAction(applySpin(base, gains(3), action), 'skipped');
    expect(skipped.lastSpin?.action.status).toBe('skipped');
    expect(skipped.boost).toBe(false);
    expect(canSpin(skipped)).toBe(true);
  });

  it('対応待ちがないのに完了しようとするとエラー（二重完了も防ぐ）', () => {
    expect(() => resolveAction(base, 'done')).toThrow('対応待ち');
    const done = resolveAction(applySpin(base, gains(3), action), 'done');
    expect(() => resolveAction(done, 'done')).toThrow('対応待ち');
  });

  it('spin はいちばん伸びたカテゴリのアクションを出す', () => {
    const next = spin(base, SAMPLE_CATEGORIES, seededRng(3));
    const last = next.lastSpin;
    if (!last) throw new Error('no spin');
    const max = Math.max(...STAT_IDS.map((id) => last.gains[id].delta));
    expect(last.gains[last.action.statId].delta).toBe(max);
  });
});

describe('totalOf', () => {
  it('6 ステータスの合計', () => {
    expect(totalOf(base.stats)).toBe(60);
  });
});

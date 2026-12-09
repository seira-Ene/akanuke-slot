import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { applySpin, canSpin, INITIAL_STAT, isGoal, newGame, restart, spin, totalOf } from './game';
import { STAT_MAX } from './growth';
import { GOAL_TURN } from './life';
import { mapStatIds, STAT_IDS, type GameState, type SpinGains } from './types';

const gains = (delta: number): SpinGains => mapStatIds(() => ({ delta, rarity: 'normal' as const }));
const base: GameState = {
  cycle: 0,
  turn: 0,
  stats: mapStatIds(() => 10),
  strong: 'skincare',
  weak: 'hair',
  lastSpin: null,
  chance: null,
  mission: null,
  kakuhen: null,
  heroine: 'brown',
  awakening: null,
  timeSlip: null,
};

describe('newGame', () => {
  it('初期値は範囲内、得意と苦手は別のカテゴリ、turn 0、未スピン', () => {
    const rng = seededRng(1);
    for (let i = 0; i < 500; i++) {
      const g = newGame(rng);
      expect(g.cycle).toBe(0);
      expect(g.turn).toBe(0);
      expect(g.lastSpin).toBeNull();
      expect(g.strong).not.toBe(g.weak);
      for (const id of STAT_IDS) {
        expect(g.stats[id]).toBeGreaterThanOrEqual(INITIAL_STAT.min);
        expect(g.stats[id]).toBeLessThanOrEqual(INITIAL_STAT.max);
      }
    }
  });
});

describe('applySpin', () => {
  it('値を加算し、turn（2 歳ぶん）を進め、スピンを記録する（元の state は変えない）', () => {
    const snapshot = structuredClone(base);
    const next = applySpin(base, gains(3));
    expect(base).toEqual(snapshot);
    expect(next.turn).toBe(1);
    expect(next.stats.skincare).toBe(13);
    expect(next.lastSpin).toEqual({
      turn: 0,
      gains: gains(3),
      chance: null,
      bonus: 0,
      missionResult: null,
      kakuhen: false,
      premium: false,
      loop: 0,
      awakening: false,
      timeSlip: null,
    });
  });

  it('チャンスゾーンはそのスピンで使い切り、スピンの記録に残る', () => {
    const next = applySpin({ ...base, chance: 3 }, gains(3));
    expect(next.chance).toBeNull();
    expect(next.lastSpin?.chance).toBe(3);
  });

  it('上限 999 を超えない', () => {
    const near = { ...base, stats: mapStatIds(() => STAT_MAX - 1) };
    expect(applySpin(near, gains(20)).stats.body).toBe(STAT_MAX);
  });
});

describe('回す → 30 歳でゴール → もう一度人生を始める', () => {
  it('待ち時間なしで続けて回せ、15 回（30 歳）でゴールしてそれ以上は回せない', () => {
    const rng = seededRng(3);
    let s = base;
    for (let i = 0; i < GOAL_TURN; i++) {
      expect(canSpin(s)).toBe(true);
      s = spin(s, rng);
    }
    expect(s.turn).toBe(15);
    expect(isGoal(s)).toBe(true);
    expect(canSpin(s)).toBe(false);
    expect(() => spin(s, rng)).toThrow('ゴール');
  });

  it('ゴール後にもう一度人生を始めると、次の周の 0 歳の新しいゲームになる', () => {
    const rng = seededRng(4);
    let s = base;
    for (let i = 0; i < GOAL_TURN; i++) s = spin(s, rng);
    const again = restart(s, rng);
    expect(again.cycle).toBe(1);
    expect(again.turn).toBe(0);
    expect(again.lastSpin).toBeNull();
    for (const id of STAT_IDS) expect(again.stats[id]).toBeLessThanOrEqual(INITIAL_STAT.max);
  });

  it('ゴール前には始め直せない', () => {
    expect(() => restart(applySpin(base, gains(3)), seededRng(1))).toThrow('ゴールしてから');
  });
});

describe('totalOf', () => {
  it('6 ステータスの合計', () => {
    expect(totalOf(base.stats)).toBe(60);
  });
});

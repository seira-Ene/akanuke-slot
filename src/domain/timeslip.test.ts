import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { canSpin, isFinished, isGoal, newGame, restart, spin, SPIN_DRAWS } from './game';
import { GOAL_TURN, ageOf } from './life';
import {
  applyTimeSlip,
  pendingTimeSlipOf,
  rollTimeSlip,
  slipTurnOf,
  TIME_SLIP_ODDS,
  TIME_SLIP_REVEAL,
  timeSlipCurtainOf,
  timeSlipOf,
} from './timeslip';
import type { GameState, Rng } from './types';

/** シード付きの乱数のうち、スピンの最後の 1 個（タイムスリップの抽選）だけを決まった値にする（spin だけに使う） */
function slipRng(seed: number, slip: number): Rng {
  const base = seededRng(seed);
  let i = 0;
  return () => {
    const v = base();
    i++;
    return i % SPIN_DRAWS === 0 ? slip : v;
  };
}

/** 30 歳に届くまで回す */
function toGoal(state: GameState, rng: Rng): GameState {
  let s = state;
  while (canSpin(s)) s = spin(s, rng);
  return s;
}

describe('タイムスリップ抽選（30 歳）', () => {
  it('抽選は 赤 約 67%・金 約 24%・虹 約 9%（乱数 0 は赤）', () => {
    expect(rollTimeSlip(0)).toBe('red');
    expect(rollTimeSlip(0.669)).toBe('red');
    expect(rollTimeSlip(0.67)).toBe('gold');
    expect(rollTimeSlip(0.909)).toBe('gold');
    expect(rollTimeSlip(0.91)).toBe('rainbow');
    expect(rollTimeSlip(0.9999)).toBe('rainbow');
    expect(TIME_SLIP_ODDS).toEqual({ gold: 0.24, rainbow: 0.09 });
  });

  it('戻る先は 金：6 年前の 24 歳（残り 3 回）、虹：10 年前の 20 歳（残り 5 回）', () => {
    expect(ageOf(slipTurnOf('gold'))).toBe(24);
    expect(GOAL_TURN - slipTurnOf('gold')).toBe(3);
    expect(ageOf(slipTurnOf('rainbow'))).toBe(20);
    expect(GOAL_TURN - slipTurnOf('rainbow')).toBe(5);
    expect(TIME_SLIP_REVEAL.gold.sub).toBe('6年前の24歳へ!!');
    expect(TIME_SLIP_REVEAL.rainbow.sub).toBe('10年前の20歳へ!!');
  });

  it('カーテンは赤で閉まり、届いた色まで昇格する（赤は昇格なし）', () => {
    expect(timeSlipCurtainOf('red').grades).toEqual(['red']);
    expect(timeSlipCurtainOf('gold').grades).toEqual(['red', 'gold']);
    expect(timeSlipCurtainOf('rainbow').grades).toEqual(['red', 'gold', 'rainbow']);
    for (const g of ['red', 'gold', 'rainbow'] as const) expect(timeSlipCurtainOf(g).fake).toBe(false);
  });

  it('30 歳に届いたスピンだけで抽選し、結果を lastSpin.timeSlip に残す（途中のスピンは null）', () => {
    const rng = slipRng(5, 0.95);
    let s = newGame(seededRng(1));
    for (let i = 0; i < GOAL_TURN - 1; i++) {
      s = spin(s, rng);
      expect(s.lastSpin?.timeSlip).toBeNull();
    }
    s = spin(s, rng);
    expect(isGoal(s)).toBe(true);
    expect(s.lastSpin?.timeSlip).toBe('rainbow');
  });

  it('赤ならそのまま人生の終わり（もう一度人生を始められる）', () => {
    const rng = slipRng(6, 0);
    const s = toGoal(newGame(seededRng(1)), rng);
    expect(s.lastSpin?.timeSlip).toBe('red');
    expect(pendingTimeSlipOf(s)).toBeNull();
    expect(isFinished(s)).toBe(true);
    expect(() => applyTimeSlip(s)).toThrow('タイムスリップ');
    expect(restart(s, rng).cycle).toBe(s.cycle + 1);
  });

  it('金なら 24 歳へ戻る。ステータス・得意・苦手はそのまま、前兆・ミッション・確変・覚醒はなし。戻るまでは人生を終えられない', () => {
    const rng = slipRng(7, 0.8);
    const goal = toGoal(newGame(seededRng(1)), rng);
    expect(pendingTimeSlipOf(goal)).toBe('gold');
    expect(isFinished(goal)).toBe(false);
    expect(canSpin(goal)).toBe(false);
    expect(() => restart(goal, rng)).toThrow('ゴール');

    const slipped = applyTimeSlip(goal);
    expect(slipped.turn).toBe(12);
    expect(ageOf(slipped.turn)).toBe(24);
    expect(slipped.timeSlip).toBe('gold');
    expect(slipped.stats).toEqual(goal.stats);
    expect(slipped.strong).toBe(goal.strong);
    expect(slipped.weak).toBe(goal.weak);
    expect(slipped.cycle).toBe(goal.cycle);
    expect(slipped.lastSpin).toEqual(goal.lastSpin);
    expect([slipped.chance, slipped.mission, slipped.kakuhen, slipped.awakening]).toEqual([null, null, null, null]);
    expect(canSpin(slipped)).toBe(true);
    expect(pendingTimeSlipOf(slipped)).toBeNull();
  });

  it('タイムスリップは 1 人生に 1 回まで：戻ったあとに 30 歳へ届いたら必ず赤。2 周目のスピンは loop 1 で記録する', () => {
    // どのスピンも抽選の乱数は 0.99（虹）にしておく
    const rng = slipRng(8, 0.99);
    const slipped = applyTimeSlip(toGoal(newGame(seededRng(1)), rng));
    expect(slipped.turn).toBe(10);
    let s = slipped;
    let spins = 0;
    while (canSpin(s)) {
      s = spin(s, rng);
      spins++;
      expect(s.lastSpin?.loop).toBe(1);
    }
    expect(spins).toBe(5);
    expect(s.lastSpin?.timeSlip).toBe('red');
    expect(timeSlipOf(s, 0.99)).toBe('red');
    expect(isFinished(s)).toBe(true);
    expect(s.timeSlip).toBe('rainbow');
    // 次の人生では、またタイムスリップできる
    const next = restart(s, rng);
    expect(next.timeSlip).toBeNull();
    expect(next.awakening).toBeNull();
  });

  it('戻ったあと（2 周目）は特別ミッションが出ない（1 周目で 4 回とも済んでいる）', () => {
    const rng = slipRng(9, 0.99);
    let s = applyTimeSlip(toGoal(newGame(seededRng(1)), rng));
    while (canSpin(s)) {
      s = spin(s, rng);
      expect(s.mission).toBeNull();
      expect(s.lastSpin?.missionResult).toBeNull();
    }
  });

  it('1 万人生で 赤・金・虹 の割合が確率どおり', () => {
    const rng = seededRng(2026);
    const count = { red: 0, gold: 0, rainbow: 0 };
    for (let i = 0; i < 10_000; i++) {
      const s = toGoal(newGame(rng), rng);
      const g = s.lastSpin?.timeSlip;
      if (g) count[g]++;
    }
    expect(count.gold / 10_000).toBeGreaterThan(0.22);
    expect(count.gold / 10_000).toBeLessThan(0.26);
    expect(count.rainbow / 10_000).toBeGreaterThan(0.075);
    expect(count.rainbow / 10_000).toBeLessThan(0.105);
  }, 30_000);
});

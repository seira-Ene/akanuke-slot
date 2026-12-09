import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { CHANCE_LEVEL_TABLE, CHANCE_ODDS, CHANCE_RATE, rarityOddsOf, rollChance } from './chance';
import { newGame, spin, SPIN_DRAWS } from './game';
import { RARITY_ODDS } from './growth';
import { GOAL_TURN } from './life';
import type { ChanceLevel } from './types';

describe('前兆とチャンスゾーン', () => {
  it('オーラが強い（白 → 赤）ほど、レインボーもゴールドも出やすい。どれもふだんより出やすい', () => {
    const levels: ChanceLevel[] = [1, 2, 3, 4];
    let prev = RARITY_ODDS;
    for (const l of levels) {
      expect(CHANCE_ODDS[l].rainbow).toBeGreaterThan(prev.rainbow);
      expect(CHANCE_ODDS[l].gold).toBeGreaterThan(prev.gold);
      expect(CHANCE_ODDS[l].rainbow + CHANCE_ODDS[l].gold).toBeLessThan(1);
      prev = CHANCE_ODDS[l];
    }
    expect(rarityOddsOf(null)).toBe(RARITY_ODDS);
    expect(rarityOddsOf(4)).toBe(CHANCE_ODDS[4]);
    expect(CHANCE_LEVEL_TABLE.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1);
  });

  it('ふだんは 8%、次の回で節目（6 歳など）を迎えるときは 25% で前兆に入る', () => {
    // turn 1（2 歳）→ 次は 4 歳（節目ではない）
    expect(rollChance(1, CHANCE_RATE.normal - 0.001, 0)).toBe(1);
    expect(rollChance(1, CHANCE_RATE.normal, 0)).toBeNull();
    // turn 2（4 歳）→ 次は 6 歳（小学生）
    expect(rollChance(2, CHANCE_RATE.beforeMilestone - 0.001, 0)).toBe(1);
    expect(rollChance(2, CHANCE_RATE.beforeMilestone, 0)).toBeNull();
  });

  it('オーラの色は 白 40%・青 30%・緑 20%・赤 10% の表で決まる', () => {
    expect(rollChance(1, 0, 0)).toBe(1);
    expect(rollChance(1, 0, 0.45)).toBe(2);
    expect(rollChance(1, 0, 0.75)).toBe(3);
    expect(rollChance(1, 0, 0.95)).toBe(4);
  });

  it('30 歳のゴールと、次が最後の 1 回になるときは前兆に入らない', () => {
    expect(rollChance(GOAL_TURN - 1, 0, 0)).toBeNull();
    expect(rollChance(GOAL_TURN, 0, 0)).toBeNull();
    expect(rollChance(GOAL_TURN - 2, 0, 0)).toBe(1);
  });

  it('spin は前兆・PREMIUM・確変の抽選まで含めて、毎回 18 個の乱数を使う（覚醒ゾーン・タイムスリップの抽選も）', () => {
    let count = 0;
    const rng = () => {
      count++;
      return 0.5;
    };
    let s = newGame(seededRng(1));
    for (let i = 0; i < 3; i++) s = spin(s, rng);
    expect(count).toBe(3 * SPIN_DRAWS);
    expect(SPIN_DRAWS).toBe(18);
  });

  it('前兆に入ると保存される状態に残り、次の 1 回でゾーンを使い切る', () => {
    // 6 マスはノーマル（0.5）、前兆に入る（0）・白のオーラ（0）、PREMIUM なし（0.99）・確変の抽選（0.99）
    const draws = [...Array.from({ length: 12 }, () => 0.5), 0, 0, 0.99, 0.99];
    let i = 0;
    const first = spin(
      newGame(() => 0),
      () => draws[i++] ?? 0.5,
    );
    expect(first.chance).toBe(1);
    expect(first.lastSpin?.chance).toBeNull();
    const second = spin(first, () => 0.99);
    expect(second.lastSpin?.chance).toBe(1);
    expect(second.chance).toBeNull();
  });

  it('1 人生（15 回）でゾーンは平均 1〜3 回', () => {
    const rng = seededRng(5);
    let zones = 0;
    const lives = 2000;
    for (let n = 0; n < lives; n++) {
      let s = newGame(rng);
      while (s.turn < GOAL_TURN) {
        s = spin(s, rng);
        if (s.lastSpin?.chance != null) zones++;
      }
    }
    expect(zones / lives).toBeGreaterThanOrEqual(1);
    expect(zones / lives).toBeLessThanOrEqual(3);
  });
});

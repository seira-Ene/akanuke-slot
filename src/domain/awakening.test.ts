import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import {
  AWAKENING_LOGO,
  AWAKENING_MULTIPLIER,
  AWAKENING_ODDS,
  AWAKENING_SPINS,
  awakeningLogText,
  awakeningShown,
  awakeningStatusText,
  isAwakeningEntry,
  nextAwakening,
} from './awakening';
import { applySpin, canSpin, newGame, spin, SPIN_DRAWS } from './game';
import { RARITY_ODDS } from './growth';
import { GOAL_TURN } from './life';
import { mapStatIds, STAT_IDS, type GameState, type Rng, type SpinGains } from './types';

const gains = (delta: number): SpinGains => mapStatIds(() => ({ delta, rarity: 'normal' as const }));
const base: GameState = { ...newGame(seededRng(1)), turn: 3 };

/** シード付きの乱数のうち、スピンの 17 個目（覚醒ゾーンの突入の抽選）だけを決まった値にする */
function zoneRng(seed: number, entry: number): Rng {
  const r = seededRng(seed);
  let i = 0;
  return () => {
    const v = r();
    i++;
    return i % SPIN_DRAWS === SPIN_DRAWS - 1 ? entry : v;
  };
}

describe('覚醒ゾーンの突入と残りの回数', () => {
  it('突入は 3% の抽選（乱数が 0.97 以上で当たり、乱数 0 では当たらない）。突入すると 3 回', () => {
    const after = applySpin(base, gains(1));
    expect(nextAwakening(base, after, 0)).toBeNull();
    expect(nextAwakening(base, after, 0.969)).toBeNull();
    expect(nextAwakening(base, after, 0.97)).toBe(AWAKENING_SPINS);
    expect(AWAKENING_SPINS).toBe(3);
  });

  it('ゾーン中は 1 つずつ減って、3 回で終わる。確変中・30 歳のゴールでは突入しない', () => {
    const after = applySpin(base, gains(1));
    expect(nextAwakening({ ...base, awakening: 3 }, after, 0.99)).toBe(2);
    expect(nextAwakening({ ...base, awakening: 1 }, after, 0.99)).toBeNull();
    expect(nextAwakening(base, { ...after, kakuhen: { remaining: 2, set: 1, spins: 1, gain: 50 } }, 0.99)).toBeNull();
    expect(nextAwakening(base, { ...after, turn: GOAL_TURN }, 0.99)).toBeNull();
    expect(nextAwakening({ ...base, awakening: 2 }, { ...after, turn: GOAL_TURN }, 0.99)).toBeNull();
  });

  it('突入が決まった回は画面に出さず、次の「回す」で割れる。ゾーンの回を回したあとは出す', () => {
    const decided: GameState = { ...applySpin(base, gains(1)), awakening: 3 };
    expect(awakeningShown(decided)).toBe(false);
    expect(isAwakeningEntry(decided)).toBe(true);
    const rng = seededRng(11);
    const first = spin(decided, rng);
    expect(first.lastSpin?.awakening).toBe(true);
    expect(first.awakening).toBe(2);
    expect(awakeningShown(first)).toBe(true);
    expect(isAwakeningEntry(first)).toBe(false);
    const second = spin(first, rng);
    expect(second.awakening).toBe(1);
    const third = spin(second, rng);
    expect(third.lastSpin?.awakening).toBe(true);
    expect(third.awakening).toBeNull();
    expect(awakeningShown(third)).toBe(false);
  });

  it('ゾーン中は前兆（チャンスゾーン）に入らない', () => {
    const rng = seededRng(12);
    let s: GameState = { ...applySpin(base, gains(1)), awakening: 3 };
    for (let i = 0; i < 3 && canSpin(s); i++) {
      s = spin(s, rng);
      if (s.awakening !== null) expect(s.chance).toBeNull();
    }
  });

  it('ゾーンの回はゴールド・レインボーが大幅に出やすく BAD なし、プラスの伸びは ×1.2', () => {
    expect(AWAKENING_ODDS.bad).toBe(0);
    expect(AWAKENING_ODDS.rainbow).toBeGreaterThan(RARITY_ODDS.rainbow * 2);
    expect(AWAKENING_ODDS.gold).toBeGreaterThan(RARITY_ODDS.gold * 1.5);
    expect(AWAKENING_MULTIPLIER).toBe(1.2);
    const rng = seededRng(13);
    let rainbow = 0;
    let bad = 0;
    for (let i = 0; i < 2000; i++) {
      const s = spin({ ...base, awakening: 2 }, rng);
      for (const id of STAT_IDS) {
        if (s.lastSpin?.gains[id].rarity === 'rainbow') rainbow++;
        if (s.lastSpin?.gains[id].rarity === 'bad') bad++;
      }
    }
    expect(bad).toBe(0);
    expect(rainbow / (2000 * 6)).toBeGreaterThan(0.17);
  });

  it('乱数を固定すると、突入の抽選は spin の 17 個目（結果の乱数で決めて保存する）', () => {
    const hit = spin(base, zoneRng(14, 0.99));
    expect(hit.kakuhen).toBeNull();
    expect(hit.awakening).toBe(AWAKENING_SPINS);
    expect(spin(base, zoneRng(14, 0)).awakening).toBeNull();
  });

  it('1 万スピンで、画面が割れるのは 1.5〜3.5%', () => {
    const rng = seededRng(15);
    let s = newGame(rng);
    let entries = 0;
    const N = 10_000;
    for (let i = 0; i < N; i++) {
      if (!canSpin(s)) s = newGame(rng, s.cycle + 1);
      if (isAwakeningEntry(s)) entries++;
      s = spin(s, rng);
    }
    expect(entries / N).toBeGreaterThan(0.015);
    expect(entries / N).toBeLessThan(0.035);
  });
});

describe('覚醒ゾーンの文字', () => {
  it('ロゴ・帯・ログの文字', () => {
    expect(AWAKENING_LOGO).toEqual({ title: '⚡ 覚醒ゾーン突入!! ⚡', sub: 'AWAKENING ZONE' });
    expect(awakeningStatusText(2)).toBe('⚡ 覚醒ゾーン あと 2 回');
    expect(awakeningLogText({ awakening: true }, true)).toContain('覚醒ゾーン突入!!');
    expect(awakeningLogText({ awakening: true }, false)).toBeNull();
    expect(awakeningLogText({ awakening: false }, true)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { hotEventOf } from './autoplay';
import { newGame, spin } from './game';
import type { GameState, Rng } from './types';

/** 0 のまま、k 個目（0 始まり）だけ r にする（1 回のスピンの乱数 18 個：PREMIUM 14・確変 15・覚醒 16・タイムスリップ 17） */
const only = (k: number, r: number): Rng => {
  let i = 0;
  return () => (i++ === k ? r : 0);
};
const zero: Rng = () => 0;
const start = (): GameState => newGame(() => 0.5);

describe('オートプレイの熱い回', () => {
  it('PREMIUM・確変突入・覚醒ゾーン突入の回・タイムスリップに当たった回は熱い', () => {
    const s = start();
    expect(hotEventOf(s, spin(s, only(14, 0.99)))).toBe('premium');
    expect(hotEventOf(s, spin(s, only(15, 0.99)))).toBe('kakuhen');
    // 覚醒ゾーンは、突入が決まった次の回（画面が割れる回）が熱い
    const decided = spin(s, only(16, 0.99));
    expect(hotEventOf(s, decided)).toBeNull();
    expect(hotEventOf(decided, spin(decided, zero))).toBe('awakening');
  });

  it('30 歳でタイムスリップに当たった回は熱い。ならなかった回とふつうの回は熱くない', () => {
    let s = start();
    for (let i = 0; i < 14; i++) s = spin(s, () => 0.5);
    expect(hotEventOf(s, spin(s, only(17, 0.99)))).toBe('timeslip');
    expect(hotEventOf(s, spin(s, () => 0.5))).toBeNull();
  });
});

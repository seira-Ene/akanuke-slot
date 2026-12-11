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

describe('オートプレイの「🎬 演出で止める」回', () => {
  it('PREMIUM・確変突入・覚醒ゾーン突入の回・タイムスリップに当たった回で止める', () => {
    const s = start();
    expect(hotEventOf(s, spin(s, only(14, 0.99)))).toBe('premium');
    expect(hotEventOf(s, spin(s, only(15, 0.99)))).toBe('kakuhen');
    // 覚醒ゾーンは、突入が決まった次の回（画面が割れる回）。決まった回は全マス虹の大当たり
    const decided = spin(s, only(16, 0.99));
    expect(hotEventOf(s, decided)).toBe('jackpot');
    expect(hotEventOf(decided, spin(decided, zero))).toBe('awakening');
  });

  it('大当たり級の目（演出が出る回）で止める。演出の出ないふつうの回は止めない', () => {
    const s = start();
    // 乱数 0 は全マス虹（大当たりのカットイン）
    expect(hotEventOf(s, spin(s, zero))).toBe('jackpot');
    expect(hotEventOf(s, spin(s, () => 0.5))).toBeNull();
  });

  it('6 歳のデビューでモンスター娘ルートに分かれた回で止める', () => {
    let s = start();
    for (let i = 0; i < 2; i++) s = spin(s, () => 0.5);
    expect(hotEventOf(s, spin(s, only(17, 0.99)))).toBe('monster');
  });

  it('演出図鑑に新しい演出が入った回で止める（演出の出ないふつうの回でも）', () => {
    const s = start();
    expect(hotEventOf(s, spin(s, () => 0.5), ['bad'])).toBe('book');
    expect(hotEventOf(s, spin(s, () => 0.5), [])).toBeNull();
  });

  it('30 歳でタイムスリップに当たった回は熱い。ならなかった回とふつうの回は熱くない', () => {
    let s = start();
    for (let i = 0; i < 14; i++) s = spin(s, () => 0.5);
    expect(hotEventOf(s, spin(s, only(17, 0.99)))).toBe('timeslip');
    expect(hotEventOf(s, spin(s, () => 0.5))).toBeNull();
  });
});

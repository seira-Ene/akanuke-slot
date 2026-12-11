import { describe, expect, it } from 'vitest';
import { EFFECT_IDS } from './effectBook';
import {
  CHARACTERS,
  INITIAL_COLLECTION,
  newUnlocksOf,
  normalizeCollection,
  othersUnlocked,
  progressOf,
  selectCharacter,
  withUnlocked,
  type UnlockFacts,
} from './unlock';

const NONE: UnlockFacts = { goals: 0, shared: false, app: false, inquiries: 0, seenEffects: 0 };

describe('キャラ・テーマカラーの解放', () => {
  it('7 人：はじめの子・30 歳・シェア・アプリ・お問い合わせ・演出図鑑・シークレットの順。テーマカラーはそれぞれ違う', () => {
    expect(CHARACTERS.map((c) => [c.id, c.condition])).toEqual([
      ['brown', 'start'],
      ['violet', 'goal'],
      ['green', 'share'],
      ['silver', 'app'],
      ['pink', 'inquiry'],
      ['blonde', 'effects'],
      ['aurora', 'all'],
    ]);
    expect(new Set(CHARACTERS.map((c) => c.theme)).size).toBe(7);
    expect(INITIAL_COLLECTION).toEqual({ unlocked: ['brown'], selected: 'brown', seenEffects: [], shared: false });
  });

  it('条件を満たした子だけ、一覧の並びで解放する（すでに解放した子は数えない）', () => {
    expect(newUnlocksOf(['brown'], NONE)).toEqual([]);
    expect(newUnlocksOf(['brown'], { ...NONE, goals: 1, inquiries: 2 })).toEqual(['violet', 'pink']);
    expect(newUnlocksOf(['brown', 'violet'], { ...NONE, goals: 3, shared: true })).toEqual(['green']);
    expect(newUnlocksOf(['brown'], { ...NONE, app: true })).toEqual(['silver']);
    expect(newUnlocksOf(['brown'], { ...NONE, seenEffects: EFFECT_IDS.length - 1 })).toEqual([]);
    expect(newUnlocksOf(['brown'], { ...NONE, seenEffects: EFFECT_IDS.length })).toEqual(['blonde']);
  });

  it('シークレットはほかの 6 人がそろったときだけ、最後に解放する（同時にそろっても順番は最後）', () => {
    const all: UnlockFacts = { goals: 1, shared: true, app: true, inquiries: 1, seenEffects: EFFECT_IDS.length };
    expect(newUnlocksOf(['brown'], all)).toEqual(['violet', 'green', 'silver', 'pink', 'blonde', 'aurora']);
    expect(newUnlocksOf(['brown', 'violet', 'green', 'silver', 'pink'], { ...NONE, seenEffects: EFFECT_IDS.length })).toEqual([
      'blonde',
      'aurora',
    ]);
    expect(newUnlocksOf(['brown', 'violet', 'green', 'silver', 'pink', 'blonde', 'aurora'], all)).toEqual([]);
  });

  it('進み具合：演出は「演出 18/25」、シークレットは「キャラ 5/6」', () => {
    expect(progressOf('effects', { ...NONE, seenEffects: 18 }, 0)).toEqual({ done: 18, total: EFFECT_IDS.length, label: `演出 18/${EFFECT_IDS.length}` });
    expect(progressOf('all', NONE, othersUnlocked(['brown', 'violet', 'green', 'silver', 'pink']))).toEqual({ done: 5, total: 6, label: 'キャラ 5/6' });
    expect(progressOf('goal', { ...NONE, goals: 4 }, 0).label).toBe('30 歳のゴール 1/1');
    expect(progressOf('share', NONE, 0).label).toBe('未達成');
  });

  it('解放した子は一覧の並びで足し、解放していない子は着せ替えられない', () => {
    const c = withUnlocked(INITIAL_COLLECTION, ['pink', 'violet', 'pink']);
    expect(c.unlocked).toEqual(['brown', 'violet', 'pink']);
    expect(selectCharacter(c, 'pink').selected).toBe('pink');
    expect(() => selectCharacter(c, 'aurora')).toThrow('まだ解放していないキャラです');
  });

  it('読み込んだものの確認：知らない子・演出は捨て、はじめの子は必ず入れ、未解放の子を選んでいたら最初の子に戻す', () => {
    expect(
      normalizeCollection({ unlocked: ['violet', 'monster', 'zzz'], selected: 'aurora', seenEffects: ['glitch', 'nope', 'cutin'], shared: true }),
    ).toEqual({ unlocked: ['brown', 'violet'], selected: 'brown', seenEffects: ['cutin', 'glitch'], shared: true });
  });
});

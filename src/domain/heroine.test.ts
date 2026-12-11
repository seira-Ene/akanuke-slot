import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import { newGame, restart } from './game';
import {
  DEFAULT_HEROINE,
  HEROINE_DRAWS,
  HEROINE_IDS,
  heroineEmojiOf,
  isHeroineId,
  MONSTER_RATE,
  NORMAL_HEROINES,
  rollHeroine,
} from './heroine';

describe('ヒロインの抽選', () => {
  it('乱数を 2 個使い、1 個目が 1 − 7% 以上ならモンスター娘、そうでなければ 2 個目で 6 人から 1 人', () => {
    expect(rollHeroine(sequenceRng([0.93, 0]))).toBe('monster');
    expect(rollHeroine(sequenceRng([0.9299, 0]))).toBe('green');
    expect(rollHeroine(sequenceRng([0, 0]))).toBe('green');
    expect(rollHeroine(sequenceRng([0, 0.2]))).toBe('pink');
    expect(rollHeroine(sequenceRng([0, 0.999]))).toBe('brown');
    let used = 0;
    rollHeroine(() => {
      used++;
      return 0.99;
    });
    expect(used).toBe(HEROINE_DRAWS);
  });

  it('10 万回でモンスター娘は約 7%、6 人はそれぞれ約 15.5%（等しく）', () => {
    const rng = seededRng(8);
    const counts = new Map<string, number>();
    const n = 100_000;
    for (let i = 0; i < n; i++) {
      const h = rollHeroine(rng);
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    expect((counts.get('monster') ?? 0) / n).toBeCloseTo(MONSTER_RATE, 2);
    for (const h of NORMAL_HEROINES) expect((counts.get(h) ?? 0) / n).toBeCloseTo((1 - MONSTER_RATE) / 6, 2);
  });

  it('人生を始めるときに決まり（newGame の乱数 8 個のあとの 2 個）、次の人生ではまた選び直す', () => {
    const game = newGame(sequenceRng([0, 0, 0, 0, 0, 0, 0, 0, 0.95, 0]));
    expect(game.heroine).toBe('monster');
    expect(newGame(sequenceRng([0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5])).heroine).toBe('silver');
    const finished = { ...game, turn: 15 };
    expect(restart(finished, sequenceRng([0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7])).heroine).toBe('blonde');
  });

  it('ヒロインの ID は 8 つ（DB の制約と同じ。aurora はシークレットキャラ）。第 7 週までの人生は brown', () => {
    expect(HEROINE_IDS).toEqual(['green', 'pink', 'violet', 'silver', 'blonde', 'brown', 'aurora', 'monster']);
    expect(DEFAULT_HEROINE).toBe('brown');
    expect(isHeroineId('monster')).toBe(true);
    expect(isHeroineId('purple')).toBe(false);
  });

  it('画像がないときの絵文字：ふつうのヒロインは年代の絵文字、モンスター娘は進化する絵文字', () => {
    expect(heroineEmojiOf('pink', 3)).toBe('🎒');
    expect(heroineEmojiOf('monster', 3)).toBe('😈');
  });
});

describe('着せ替えで選んでいるキャラ', () => {
  it('選んでいる子で人生が始まる（7% のモンスター娘ルートは選んでいても入る）。乱数は 2 個使う', () => {
    let calls = 0;
    const counted = (r: number) => () => {
      calls++;
      return r;
    };
    expect(rollHeroine(counted(0), 'violet')).toBe('violet');
    expect(calls).toBe(2);
    expect(rollHeroine(() => 0.99, 'violet')).toBe('monster');
    expect(rollHeroine(() => 0.5, 'aurora')).toBe('aurora');
  });
});

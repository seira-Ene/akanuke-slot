import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import { newGame, restart, spin, SPIN_DRAWS } from './game';
import {
  branchedToMonster,
  DEFAULT_CHARACTER,
  DEFAULT_HEROINE,
  HEROINE_DRAWS,
  HEROINE_IDS,
  heroineEmojiOf,
  isHeroineId,
  MONSTER_BRANCH_TURN,
  MONSTER_RATE,
  monsterBranchOf,
  NORMAL_HEROINES,
  rollHeroine,
} from './heroine';

describe('ヒロインの抽選', () => {
  it('乱数を 2 個使い（1 個目は読み飛ばす）、2 個目で 6 人から 1 人。0 歳でモンスター娘にはならない', () => {
    expect(rollHeroine(sequenceRng([0.99, 0]))).toBe('green');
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

  it('10 万回でモンスター娘は 0 回、6 人はそれぞれ約 1/6（等しく）', () => {
    const rng = seededRng(8);
    const counts = new Map<string, number>();
    const n = 100_000;
    for (let i = 0; i < n; i++) {
      const h = rollHeroine(rng);
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    expect(counts.get('monster') ?? 0).toBe(0);
    for (const h of NORMAL_HEROINES) expect((counts.get(h) ?? 0) / n).toBeCloseTo(1 / 6, 2);
  });

  it('人生を始めるときに決まり（newGame の乱数 8 個のあとの 2 個）、次の人生ではまた選び直す', () => {
    const game = newGame(sequenceRng([0, 0, 0, 0, 0, 0, 0, 0, 0.95, 0]));
    expect(game.heroine).toBe('green');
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
  it('選んでいる子で人生が始まる（0 歳でモンスター娘にはならない）。乱数は 2 個使う', () => {
    let calls = 0;
    const counted = (r: number) => () => {
      calls++;
      return r;
    };
    expect(rollHeroine(counted(0), 'violet')).toBe('violet');
    expect(calls).toBe(2);
    expect(rollHeroine(() => 0.99, 'violet')).toBe('violet');
    expect(rollHeroine(() => 0.5, 'aurora')).toBe('aurora');
  });
});

describe('モンスター娘ルートは 6 歳のデビューで分かれる', () => {
  /** 0 歳から n 回、決まった乱数で回す（タイムスリップ／分かれ道の乱数は 18 個目） */
  const play = (state: ReturnType<typeof newGame>, n: number, branch: number) => {
    let s = state;
    for (let i = 0; i < n; i++) s = spin(s, sequenceRng(Array.from({ length: SPIN_DRAWS }, (_, k) => (k === SPIN_DRAWS - 1 ? branch : 0.5))));
    return s;
  };

  it('はじめのキャラは茶色の子', () => {
    expect(DEFAULT_CHARACTER).toBe('brown');
    expect(newGame(() => 0.99, 0, DEFAULT_CHARACTER).heroine).toBe('brown');
  });

  it('6 歳（turn 3）に届いた回の、1 − 7% 以上の乱数で分かれる。ほかの年齢・タイムスリップのあとは分かれない', () => {
    expect(MONSTER_BRANCH_TURN).toBe(3);
    const base = { heroine: 'brown' as const, timeSlip: null };
    expect(monsterBranchOf({ ...base, turn: 2 }, 0.93)).toBe(true);
    expect(monsterBranchOf({ ...base, turn: 2 }, 0.9299)).toBe(false);
    expect(monsterBranchOf({ ...base, turn: 0 }, 0.99)).toBe(false);
    expect(monsterBranchOf({ ...base, turn: 3 }, 0.99)).toBe(false);
    expect(monsterBranchOf({ ...base, turn: 2, timeSlip: 'gold' }, 0.99)).toBe(false);
    expect(monsterBranchOf({ turn: 2, heroine: 'monster', timeSlip: null }, 0.99)).toBe(false);
  });

  it('spin：4 → 6 歳の回で分かれたら、そこからモンスター娘ルート（0〜4 歳はふつうの子のまま）', () => {
    const start = newGame(() => 0.5, 0, 'pink');
    const four = play(start, 2, 0.99);
    expect(four.heroine).toBe('pink');
    const six = play(four, 1, 0.99);
    expect(six.heroine).toBe('monster');
    expect(branchedToMonster(four, six)).toBe(true);
    expect(play(four, 1, 0.5).heroine).toBe('pink');
    // 分かれたあとは、ずっとモンスター娘
    expect(play(six, 3, 0).heroine).toBe('monster');
  });

  it('2 万人の人生で、モンスター娘ルートは約 7%（すべて 6 歳から。4 歳まではふつうの子）', () => {
    const rng = seededRng(21);
    const n = 20_000;
    let monsters = 0;
    let early = 0;
    for (let i = 0; i < n; i++) {
      // 6 歳まで回すのに 3 回。乱数の 18 個目だけが分かれ道に効く
      let s = newGame(rng, 0, 'brown');
      for (let k = 0; k < 3; k++) {
        const before = s;
        s = spin(s, rng);
        if (k < 2 && s.heroine !== 'brown') early++;
        if (k === 2 && branchedToMonster(before, s)) monsters++;
      }
    }
    expect(early).toBe(0);
    expect(Math.abs(monsters / n - MONSTER_RATE)).toBeLessThan(0.006);
  });
});

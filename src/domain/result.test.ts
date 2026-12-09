import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { peerDistribution } from './ranking';
import {
  MONSTER_TITLES,
  MONSTER_VOICE_LINES,
  RESULT_TIERS,
  resultOf,
  STAR_SCALE,
  starsOf,
  STAT_FAMILY,
  stageOf,
  titleOf,
  VOICE_LINES,
} from './result';
import { mapStatIds, type GameState, type Stats } from './types';

const atGoal = (stats: Stats, strong: GameState['strong'] = 'skincare', weak: GameState['weak'] = 'hair'): GameState => ({
  cycle: 0,
  turn: 15,
  stats,
  strong,
  weak,
  lastSpin: {
    turn: 14,
    gains: mapStatIds(() => ({ delta: 15, rarity: 'normal' as const })),
    chance: null,
    bonus: 0,
    missionResult: null,
    kakuhen: false,
    premium: false,
    loop: 0,
    awakening: false,
    timeSlip: 'red',
  },
  chance: null,
  mission: null,
  kakuhen: null,
  heroine: 'brown',
  awakening: null,
  timeSlip: null,
});

/** 30 歳の同世代の平均（総合値）に近い 6 ステータス */
const { mean, sd } = peerDistribution(15);
const even = (total: number) => mapStatIds(() => Math.round(total / 6));

describe('resultOf（最終称号・★1〜★10）', () => {
  it.each([
    [2800, 10, '頂点に立つ伝説の垢抜け女神'],
    [2600, 9, '世紀の垢抜け女神'],
    [2200, 7, '光をまとうカリスマ美人'],
    [1800, 5, '街で噂の垢抜けヒロイン'],
    [1550, 3, '笑顔がまぶしいナチュラル美人'],
    [900, 1, 'これから咲くつぼみ美人'],
  ])('総合値 %i → ★%i「%s」', (total, stars, title) => {
    const r = resultOf(atGoal(even(total)), SAMPLE_CATEGORIES);
    expect(r.stars).toBe(stars);
    expect(r.title).toBe(title);
  });

  it('★は 10 段階で、称号はすべて別。しきい値は★が多いほど大きい', () => {
    expect(STAR_SCALE).toBe(10);
    expect(RESULT_TIERS.map((t) => t.stars)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(new Set(RESULT_TIERS.map((t) => t.title)).size).toBe(10);
    for (let i = 1; i < RESULT_TIERS.length; i++) {
      expect(RESULT_TIERS[i]?.minTotal).toBeLessThan(RESULT_TIERS[i - 1]?.minTotal ?? -Infinity);
    }
  });

  it('しきい値ちょうどでその★、1 つ下なら 1 つ下の★', () => {
    for (const t of RESULT_TIERS) {
      if (t.minTotal === 0) continue;
      expect(starsOf(t.minTotal)).toBe(t.stars);
      expect(starsOf(t.minTotal - 1)).toBe(t.stars - 1);
    }
  });
});

describe('resultOf（30 年の振り返り）', () => {
  it('得意がいちばん伸びたとき・苦手を B 以上まで克服したとき', () => {
    const r = resultOf(atGoal({ ...even(1800), skincare: 450, hair: 240 }), SAMPLE_CATEGORIES);
    expect(r.top).toEqual({ statId: 'skincare', rank: 'S' });
    expect(r.message).toEqual([
      '0歳で生まれてから30年。',
      '得意のスキンケアをとことん磨き上げ、Sランクまで輝かせた。',
      '苦手だったヘアもBランクまで克服！',
      `同世代100万人中${r.peerRank.toLocaleString('ja-JP')}位、あなただけの垢抜け人生でした。`,
    ]);
  });

  it('得意以外がいちばん伸びたとき・苦手が B 未満のとき', () => {
    const r = resultOf(atGoal({ ...even(1800), body: 460, hair: 150 }, 'makeup', 'hair'), SAMPLE_CATEGORIES);
    expect(r.message[1]).toBe('得意のメイクを武器に、いちばん輝いたのはボディ（Sランク）。');
    expect(r.message[2]).toBe('苦手だったヘアも、少しずつ自分のものにしてきた。');
    expect(r.countS).toBe(1);
  });
});

describe('resultOf（背景と決め台詞）', () => {
  it.each([
    [1, 'day'],
    [3, 'day'],
    [4, 'sunset'],
    [6, 'sunset'],
    [7, 'sunset'],
    [8, 'starry'],
    [9, 'rainbow'],
    [10, 'rainbow'],
  ] as const)('★%i の背景は %s', (stars, stage) => {
    expect(stageOf(stars)).toBe(stage);
  });

  it('決め台詞は背景 × 系統で 12 種類すべて別で、最後に次の人生への期待を言う', () => {
    const lines = Object.values(VOICE_LINES).flatMap((byFamily) => Object.values(byFamily));
    expect(lines).toHaveLength(12);
    expect(new Set(lines).size).toBe(12);
    for (const line of lines) expect(line).toMatch(/次の人生/);
  });

  it('6 つのステータスは 3 系統（美容・スタイル・内面）に 2 つずつ', () => {
    const families = Object.values(STAT_FAMILY);
    for (const f of ['beauty', 'style', 'inner'] as const) expect(families.filter((x) => x === f)).toHaveLength(2);
  });

  it('★と、いちばん高いステータスの系統で決まる（乱数は使わない）', () => {
    const top = resultOf(atGoal({ ...even(2400), fashion: 900 }), SAMPLE_CATEGORIES);
    expect(top.stars).toBe(10);
    expect(top.stage).toBe('rainbow');
    expect(top.voice).toBe(VOICE_LINES.rainbow.style);

    const low = resultOf(atGoal({ ...even(mean - sd), lifestyle: 300 }), SAMPLE_CATEGORIES);
    expect(low.stars).toBe(1);
    expect(low.stage).toBe('day');
    expect(low.voice).toBe(VOICE_LINES.day.inner);
  });
});

describe('モンスター娘ルートのリザルト', () => {
  it('称号は 10 段階の専用の称号（★10 は『伝説の美モンスター女神』）。★のしきい値は同じ', () => {
    expect(MONSTER_TITLES).toHaveLength(RESULT_TIERS.length);
    expect(new Set(MONSTER_TITLES).size).toBe(10);
    expect(titleOf(10, 'monster')).toBe('伝説の美モンスター女神');
    expect(titleOf(1, 'monster')).toBe('これから羽ばたく小悪魔のつぼみ');
    expect(titleOf(10, 'brown')).toBe(RESULT_TIERS[0].title);
  });

  it('resultOf はヒロインに合わせて称号・決め台詞・振り返りを変える（★と順位は同じ）', () => {
    const stats = mapStatIds(() => 420);
    const normal = resultOf(atGoal(stats), SAMPLE_CATEGORIES);
    const monster = resultOf({ ...atGoal(stats), heroine: 'monster' }, SAMPLE_CATEGORIES);
    expect(monster.stars).toBe(normal.stars);
    expect(monster.peerRank).toBe(normal.peerRank);
    expect(monster.title).toBe(titleOf(normal.stars, 'monster'));
    expect(monster.voice).toBe(MONSTER_VOICE_LINES[monster.stage][STAT_FAMILY[monster.top.statId]]);
    expect(monster.message[0]).toBe('魔界から人間界にやってきて30年。');
    expect(monster.heroine).toBe('monster');
    expect(normal.heroine).toBe('brown');
  });
});

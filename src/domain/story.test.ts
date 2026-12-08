import { describe, expect, it } from 'vitest';
import { GOAL_AGE, YEARS_PER_SPIN } from './life';
import {
  accidentStory,
  ACCIDENTS,
  lifeStory,
  MONSTER_ACCIDENTS,
  MONSTER_STORIES,
  STORIES,
  STORY_ERAS,
  storyEraOf,
  topGainStat,
} from './story';
import { mapStatIds, STAT_IDS, type SpinGains, type StatId } from './types';

const gainsWith = (deltas: Partial<Record<string, number>>): SpinGains =>
  mapStatIds((id) => ({ delta: deltas[id] ?? 10, rarity: 'normal' as const }));
const top = (id: StatId) => gainsWith({ [id]: 40 });

/** 2〜30 歳（スピンのあとの年齢） */
const AGES = Array.from({ length: GOAL_AGE / YEARS_PER_SPIN }, (_, i) => (i + 1) * YEARS_PER_SPIN);

describe('topGainStat', () => {
  it('いちばん伸びたステータスを返す', () => {
    expect(topGainStat(gainsWith({ fashion: 40, hair: 30 }), STAT_IDS)).toBe('fashion');
  });

  it('同点なら表示順で先のもの', () => {
    expect(topGainStat(gainsWith({ body: 30, makeup: 30 }), STAT_IDS)).toBe('makeup');
    expect(topGainStat(gainsWith({ body: 30, makeup: 30 }), ['body', 'makeup'])).toBe('body');
  });
});

describe('lifeStory', () => {
  it('年代と、いちばん伸びたステータスで文が決まる', () => {
    expect(lifeStory(top('fashion'), STAT_IDS, 6).text).toBe('6歳：お気に入りの服を自分で選んで、おしゃれの楽しさを知った！');
    expect(lifeStory(top('hair'), STAT_IDS, 16).text).toBe('16歳：ヘアアレンジや眉メイクを研究して、クラスの視線を集めた！');
    expect(lifeStory(top('lifestyle'), STAT_IDS, 24).text).toBe('24歳：仕事も自分磨きも充実し、洗練された大人の雰囲気に！');
    expect(lifeStory(top('body'), STAT_IDS, 2)).toEqual({
      statId: 'body',
      line: STORIES.baby.body[0],
      text: `2歳：${STORIES.baby.body[0]}`,
    });
  });

  it('年代の区切り：2〜4 歳は乳幼児、6〜10 歳は小学生、12〜16 歳は中高生、18〜20 歳は大学生、22 歳から社会人', () => {
    const eras = AGES.map((a) => storyEraOf(a).id);
    expect(eras).toEqual([
      'baby',
      'baby',
      'child',
      'child',
      'child',
      'teen',
      'teen',
      'teen',
      'college',
      'college',
      'adult',
      'adult',
      'adult',
      'adult',
      'adult',
    ]);
  });

  it('同じ年代の中で、同じステータスが続けて伸びても別の文になる', () => {
    for (const id of STAT_IDS) {
      for (const era of STORY_ERAS) {
        const ages = AGES.filter((a) => storyEraOf(a).id === era.id);
        const texts = ages.map((a) => lifeStory(top(id), STAT_IDS, a).text.replace(/^\d+歳：/, ''));
        for (let i = 1; i < texts.length; i++) expect(texts[i]).not.toBe(texts[i - 1]);
      }
    }
  });

  it('文はすべて別々で、年代ごとに少なくとも 2 通りある', () => {
    const all = STORY_ERAS.flatMap((e) => STAT_IDS.flatMap((id) => [...STORIES[e.id][id]]));
    expect(new Set(all).size).toBe(all.length);
    for (const e of STORY_ERAS) for (const id of STAT_IDS) expect(STORIES[e.id][id].length).toBeGreaterThanOrEqual(2);
  });

  it.each([0, 3, 32, 1.5])('年齢が範囲外・奇数（%s）ならエラー', (age) => {
    expect(() => lifeStory(top('hair'), STAT_IDS, age)).toThrow('age');
  });
});

describe('accidentStory（BAD のマスのアクシデント）', () => {
  const order = [...STAT_IDS];
  const gainsWith = (bad: Partial<Record<StatId, number>>): SpinGains =>
    mapStatIds((id) => {
      const d = bad[id];
      return d === undefined ? { delta: 12, rarity: 'normal' } : { delta: d, rarity: 'bad' };
    });

  it('BAD のマスがなければ null', () => {
    expect(accidentStory(gainsWith({}), order, 14)).toBeNull();
  });

  it('いちばん下がったマスの、年代に合った文（例：中高生 × 生活習慣は夜ふかし）', () => {
    const story = accidentStory(gainsWith({ hair: -6, lifestyle: -13 }), order, 14);
    expect(story?.statId).toBe('lifestyle');
    expect(story?.text).toBe('⚡ 夜ふかしで動画を見つづけ、寝不足の毎日に…');
  });

  it('同じ量なら表示順で先のマス', () => {
    expect(accidentStory(gainsWith({ makeup: -9, hair: -9 }), order, 24)?.statId).toBe('hair');
  });

  it('年代 × ステータスの文はすべてあり、すべて違う', () => {
    const lines = Object.values(ACCIDENTS).flatMap((byStat) => STAT_IDS.map((id) => byStat[id]));
    expect(lines).toHaveLength(30);
    expect(new Set(lines).size).toBe(30);
  });
});

describe('モンスター娘ルートのストーリー', () => {
  it('年代 × ステータスごとに 2 通りずつ（5 年代 × 6 ステータス × 2 = 60 文）、すべて別の文', () => {
    const all = STORY_ERAS.flatMap((era) => STAT_IDS.flatMap((id) => MONSTER_STORIES[era.id][id]));
    expect(all).toHaveLength(60);
    expect(new Set(all).size).toBe(60);
    for (const era of STORY_ERAS) for (const id of STAT_IDS) expect(MONSTER_STORIES[era.id][id]).toHaveLength(2);
  });

  it('モンスター娘の人生では専用の文、ふつうのヒロインは今までの文', () => {
    expect(lifeStory(top('fashion'), STAT_IDS, 6, 'monster').text).toBe('6歳：角に似合うリボンを見つけて、個性派ファッションに目覚めた！');
    expect(lifeStory(top('fashion'), STAT_IDS, 6, 'pink').text).toBe(`6歳：${STORIES.child.fashion[0] ?? ''}`);
    expect(lifeStory(top('fashion'), STAT_IDS, 6).text).toBe(`6歳：${STORIES.child.fashion[0] ?? ''}`);
  });

  it('同じ年代の 2 回目は 2 つ目の文', () => {
    expect(lifeStory(top('body'), STAT_IDS, 20, 'monster').line).toBe(MONSTER_STORIES.college.body[1]);
  });

  it('アクシデントもモンスター娘用（ステータスごとに 1 つ）', () => {
    const bad = mapStatIds((id) => (id === 'makeup' ? { delta: -9, rarity: 'bad' as const } : { delta: 10, rarity: 'normal' as const }));
    expect(accidentStory(bad, STAT_IDS, 14, 'monster')?.text).toBe(`⚡ ${MONSTER_ACCIDENTS.makeup}`);
    expect(accidentStory(bad, STAT_IDS, 14, 'violet')?.text).toBe(`⚡ ${ACCIDENTS.teen.makeup}`);
    expect(new Set(Object.values(MONSTER_ACCIDENTS)).size).toBe(6);
  });
});

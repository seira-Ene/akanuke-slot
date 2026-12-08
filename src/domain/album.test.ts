import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { albumOf, bestStatOf, lifeRecordOf, lifeTrack, type LifeRecord } from './album';
import { newGame, spin, totalOf } from './game';
import { GOAL_TURN } from './life';
import { resultOf } from './result';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { STAT_IDS, type GameState, type SpinRecord } from './types';

/** 0 歳から 30 歳まで回して、途中の状態とスピンの記録を残す */
function playLife(seed: number): { states: GameState[]; spins: SpinRecord[] } {
  const rng = seededRng(seed);
  const states: GameState[] = [newGame(rng)];
  const spins: SpinRecord[] = [];
  for (let i = 0; i < GOAL_TURN; i++) {
    const prev = states.at(-1);
    if (prev === undefined) throw new Error('状態がありません');
    const next = spin(prev, rng);
    if (next.lastSpin === null) throw new Error('スピンの記録がありません');
    spins.push(next.lastSpin);
    states.push(next);
  }
  return { states, spins };
}

const order = [...STAT_IDS];

describe('lifeTrack（30 歳から逆にたどって、各年齢の総合値を出す）', () => {
  it('15 回の記録がそろっていれば、0 歳から 30 歳までの総合値が実際に遊んだ値と一致する（ミッションのごほうびを含む）', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { states, spins } = playLife(seed);
      const last = states.at(-1);
      if (last === undefined) throw new Error('状態がありません');
      const track = lifeTrack(last.stats, spins, order);
      expect(track.startTotal).toBe(totalOf(states[0]?.stats ?? last.stats));
      expect(track.steps.map((s) => s.age)).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]);
      expect(track.steps.map((s) => s.total)).toEqual(states.slice(1).map((s) => totalOf(s.stats)));
    }
  });

  it('ごほうびのある回は、伸びに全ステータス ×6 のごほうびが入り、ストーリーも年代のもの', () => {
    const { states, spins } = playLife(1);
    const last = states.at(-1);
    if (last === undefined) throw new Error('状態がありません');
    const track = lifeTrack(last.stats, spins, order);
    for (const step of track.steps) {
      const sum = STAT_IDS.reduce((n, id) => n + step.gains[id].delta, 0);
      expect(step.gain).toBe(sum + step.bonus * 6);
      expect(step.story.length).toBeGreaterThan(0);
    }
  });

  it('途中の記録が欠けていたら、30 歳から切れ目なく続く分だけ出し、0 歳の値は出さない', () => {
    const { states, spins } = playLife(2);
    const last = states.at(-1);
    if (last === undefined) throw new Error('状態がありません');
    const track = lifeTrack(
      last.stats,
      spins.filter((s) => s.turn !== 9),
      order,
    );
    expect(track.startTotal).toBeNull();
    expect(track.steps.map((s) => s.age)).toEqual([22, 24, 26, 28, 30]);
    expect(lifeTrack(last.stats, [], order)).toEqual({ startTotal: null, steps: [] });
  });
});

describe('アルバムの記録', () => {
  it('ゴールした状態とリザルトから記録を作る（ゴール前は作れない）', () => {
    const { states } = playLife(3);
    const last = states.at(-1);
    if (last === undefined) throw new Error('状態がありません');
    const result = resultOf(last, SAMPLE_CATEGORIES);
    expect(lifeRecordOf(last, result, '2026-12-24T00:00:00.000Z')).toEqual({
      cycle: 0,
      stats: last.stats,
      strong: last.strong,
      weak: last.weak,
      title: result.title,
      stars: result.stars,
      starScale: 10,
      total: result.total,
      peerRank: result.peerRank,
      finishedAt: '2026-12-24T00:00:00.000Z',
      heroine: last.heroine,
    });
    expect(() => lifeRecordOf(states[3] ?? last, result, null)).toThrow('30 歳');
  });

  it('並びは新しい周が先。ゴールしたまま始め直していない今の人生がいちばん上（同じ周は二重に出さない）', () => {
    const life = (cycle: number): LifeRecord => ({
      cycle,
      stats: { skincare: 1, hair: 1, makeup: 1, fashion: 1, body: 1, lifestyle: 1 },
      strong: 'skincare',
      weak: 'hair',
      title: 't',
      stars: 3,
      starScale: 10,
      total: 6,
      peerRank: 1,
      finishedAt: null,
      heroine: 'brown',
    });
    expect(albumOf([life(0), life(2), life(1)], life(3)).map((l) => l.cycle)).toEqual([3, 2, 1, 0]);
    expect(albumOf([life(0), life(1)], life(1)).map((l) => l.cycle)).toEqual([1, 0]);
    expect(albumOf([], null)).toEqual([]);
  });

  it('いちばん高かったステータス', () => {
    expect(bestStatOf({ skincare: 10, hair: 30, makeup: 30, fashion: 5, body: 1, lifestyle: 2 })).toBe('hair');
  });
});

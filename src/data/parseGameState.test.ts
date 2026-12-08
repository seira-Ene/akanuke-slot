import { describe, expect, it } from 'vitest';
import { applySpin } from '../domain/game';
import { mapStatIds, type GameState } from '../domain/types';
import { spinRowToRecord } from './gameRepository';
import { parseGameState } from './parseGameState';

const fresh: GameState = {
  cycle: 0,
  turn: 0,
  stats: mapStatIds(() => 10),
  strong: 'skincare',
  weak: 'hair',
  lastSpin: null,
};
const spun = applySpin(fresh, mapStatIds(() => ({ delta: 60, rarity: 'gold' as const })));

describe('parseGameState', () => {
  it.each([
    ['未スピン', fresh],
    ['スピン済み', spun],
    ['2 周目', { ...spun, cycle: 1 }],
  ])('JSON にして戻すと同じ状態になる（%s）', (_label, state) => {
    expect(parseGameState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it.each([
    ['オブジェクトでない', 'x', 'state'],
    ['周がない（第 3 週までの形式）', { ...fresh, cycle: undefined }, 'state.cycle'],
    ['周が負', { ...fresh, cycle: -1 }, 'state.cycle'],
    ['ステータスが欠けている', { ...fresh, stats: { skincare: 1 } }, 'state.stats.hair'],
    ['ステータスが負', { ...fresh, stats: { ...fresh.stats, body: -1 } }, 'state.stats.body'],
    ['ステータスが小数', { ...fresh, stats: { ...fresh.stats, body: 1.5 } }, 'state.stats.body'],
    ['未知のカテゴリ', { ...fresh, strong: 'nail' }, 'state.strong'],
    ['得意と苦手が同じ', { ...fresh, weak: 'skincare' }, '同じ'],
    ['未スピンなのに turn が 0 でない', { ...fresh, turn: 3 }, 'turn'],
    [
      '未知のレアリティ',
      { ...spun, lastSpin: { ...spun.lastSpin, gains: { ...spun.lastSpin?.gains, hair: { delta: 3, rarity: 'super' } } } },
      'rarity',
    ],
    ['lastSpin.turn が turn - 1 でない', { ...spun, turn: 3 }, 'lastSpin.turn'],
    ['DB の年齢が turn と合わない', { ...spun, age: 4 }, 'state.age'],
    ['DB の年齢が整数でない', { ...spun, age: 'two' }, 'state.age'],
  ])('%s ならエラー', (_label, input, message) => {
    expect(() => parseGameState(input)).toThrow(message);
  });
});

describe('spinRowToRecord（Supabase の spins 行の変換）', () => {
  it('players の行（年齢つき）と組み合わせると GameState になる', () => {
    const player = { cycle: 0, turn: 1, age: 2, stats: spun.stats, strong: 'skincare', weak: 'hair' };
    expect(parseGameState({ ...player, lastSpin: spinRowToRecord({ turn: 0, gains: spun.lastSpin?.gains }) })).toEqual(spun);
  });

  it('第 3 週までの行（アクションの列つき）も読める', () => {
    const old = { turn: 0, age: 2, gains: spun.lastSpin?.gains, boosted: true, action_item_id: 7, action_status: 'done' };
    expect(spinRowToRecord(old)).toEqual({ turn: 0, gains: spun.lastSpin?.gains });
  });

  it('行がなければ null', () => {
    expect(spinRowToRecord(null)).toBeNull();
  });
});

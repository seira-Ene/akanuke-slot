import { describe, expect, it } from 'vitest';
import { applySpin, resolveAction } from '../domain/game';
import { mapStatIds, type GameState } from '../domain/types';
import { spinRowToRecord } from './gameRepository';
import { parseGameState } from './parseGameState';

const fresh: GameState = {
  turn: 0,
  stats: mapStatIds(() => 10),
  strong: 'skincare',
  weak: 'hair',
  boost: false,
  lastSpin: null,
};
const spun = resolveAction(
  applySpin(fresh, mapStatIds(() => ({ delta: 3, rarity: 'gold' as const })), {
    itemId: 7,
    statId: 'makeup',
    title: '眉毛を整える',
    status: 'pending',
  }),
  'done',
);

describe('parseGameState', () => {
  it.each([
    ['未スピン', fresh],
    ['スピン済み', spun],
  ])('JSON にして戻すと同じ状態になる（%s）', (_label, state) => {
    expect(parseGameState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it.each([
    ['オブジェクトでない', 'x', 'state'],
    ['ステータスが欠けている', { ...fresh, stats: { skincare: 1 } }, 'state.stats.hair'],
    ['ステータスが負', { ...fresh, stats: { ...fresh.stats, body: -1 } }, 'state.stats.body'],
    ['ステータスが小数', { ...fresh, stats: { ...fresh.stats, body: 1.5 } }, 'state.stats.body'],
    ['未知のカテゴリ', { ...fresh, strong: 'nail' }, 'state.strong'],
    ['得意と苦手が同じ', { ...fresh, weak: 'skincare' }, '同じ'],
    ['boost が真偽値でない', { ...fresh, boost: 'yes' }, 'state.boost'],
    ['未スピンなのに turn が 0 でない', { ...fresh, turn: 3 }, 'turn'],
    [
      '未知のレアリティ',
      { ...spun, lastSpin: { ...spun.lastSpin, gains: { ...spun.lastSpin?.gains, hair: { delta: 3, rarity: 'super' } } } },
      'rarity',
    ],
    ['未知のアクション状態', { ...spun, lastSpin: { ...spun.lastSpin, action: { ...spun.lastSpin?.action, status: 'x' } } }, 'status'],
    ['lastSpin.turn が turn - 1 でない', { ...spun, turn: 5 }, 'lastSpin.turn'],
  ])('%s ならエラー', (_label, input, message) => {
    expect(() => parseGameState(input)).toThrow(message);
  });
});

describe('spinRowToRecord（Supabase の spins 行の変換）', () => {
  const row = {
    turn: 0,
    gains: spun.lastSpin?.gains,
    boosted: false,
    action_item_id: '7',
    action_status: 'done',
    items: { title: '眉毛を整える', category_id: 'makeup' },
  };

  it('players の行と組み合わせると GameState になる', () => {
    const player = { turn: 1, stats: spun.stats, strong: 'skincare', weak: 'hair', boost: true };
    expect(parseGameState({ ...player, lastSpin: spinRowToRecord(row) })).toEqual(spun);
  });

  it('items が配列で返ってきても扱える', () => {
    const player = { turn: 1, stats: spun.stats, strong: 'skincare', weak: 'hair', boost: true };
    const arrayRow = { ...row, items: [row.items] };
    expect(parseGameState({ ...player, lastSpin: spinRowToRecord(arrayRow) })).toEqual(spun);
  });

  it('行がなければ null', () => {
    expect(spinRowToRecord(null)).toBeNull();
  });
});

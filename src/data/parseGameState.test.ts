import { describe, expect, it } from 'vitest';
import { applySpin } from '../domain/game';
import { applyTimeSlip } from '../domain/timeslip';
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
  chance: null,
  mission: null,
  kakuhen: null,
  heroine: 'brown',
  awakening: null,
  timeSlip: null,
};
const spun = applySpin(
  fresh,
  mapStatIds(() => ({ delta: 60, rarity: 'gold' as const })),
);
const badSpun = applySpin(
  fresh,
  mapStatIds((id) => (id === 'hair' ? { delta: -15, rarity: 'bad' as const } : { delta: 12, rarity: 'normal' as const })),
);
/** 30 歳に届いて金のタイムスリップが出た状態（turn 15）と、24 歳へ戻ったあと（turn 12） */
const goldGoal: GameState = { ...spun, turn: 15, lastSpin: spun.lastSpin && { ...spun.lastSpin, turn: 14, timeSlip: 'gold' } };
const slipped = applyTimeSlip(goldGoal);
const withHair = (g: unknown) => ({ ...spun, lastSpin: { ...spun.lastSpin, gains: { ...spun.lastSpin?.gains, hair: g } } });

describe('parseGameState', () => {
  it.each([
    ['未スピン', fresh],
    ['スピン済み', spun],
    ['2 周目', { ...spun, cycle: 1 }],
    [
      '前兆・ミッションつき',
      { ...spun, chance: 4, mission: { kind: 'totalGain', issuedTurn: 1, deadlineTurn: 3, base: 300, progress: 0 } },
    ],
    ['BAD のマス（負の数）つき', badSpun],
    ['覚醒ゾーン中', { ...spun, awakening: 2, lastSpin: spun.lastSpin && { ...spun.lastSpin, awakening: true } }],
    ['30 歳で金のタイムスリップが出た（戻る前）', goldGoal],
    ['タイムスリップで 24 歳へ戻った直後（lastSpin は 30 歳に届いた回のまま）', slipped],
    [
      'タイムスリップのあとに回した（2 周目の 26 歳）',
      { ...slipped, turn: 13, lastSpin: spun.lastSpin && { ...spun.lastSpin, turn: 12, loop: 1 } },
    ],
    [
      '確変中（PREMIUM の回のあと）',
      {
        ...spun,
        lastSpin: spun.lastSpin && { ...spun.lastSpin, premium: true },
        kakuhen: { remaining: 3, set: 1, spins: 0, gain: 0 },
      },
    ],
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
    ['BAD が −15 より大きく下がる', withHair({ delta: -16, rarity: 'bad' }), 'hair.delta'],
    ['BAD なのに正の数', withHair({ delta: 5, rarity: 'bad' }), 'hair.delta'],
    ['BAD でないのに負の数', withHair({ delta: -5, rarity: 'normal' }), 'hair.delta'],
    ['確変の残りが 0', { ...spun, kakuhen: { remaining: 0, set: 1, spins: 0, gain: 0 } }, 'kakuhen.remaining'],
    ['確変の残りが 4', { ...spun, kakuhen: { remaining: 4, set: 1, spins: 0, gain: 0 } }, 'kakuhen.remaining'],
    ['確変中に前兆', { ...spun, chance: 1, kakuhen: { remaining: 2, set: 1, spins: 1, gain: 100 } }, '確変中に前兆'],
    ['確変の回かが true / false でない', { ...spun, lastSpin: { ...spun.lastSpin, kakuhen: 'yes' } }, 'lastSpin.kakuhen'],
    ['未知のヒロイン', { ...spun, heroine: 'purple' }, 'state.heroine'],
    ['DB の年齢が turn と合わない', { ...spun, age: 4 }, 'state.age'],
    ['DB の年齢が整数でない', { ...spun, age: 'two' }, 'state.age'],
    ['前兆のオーラが範囲外', { ...spun, chance: 5 }, 'state.chance'],
    [
      'ミッションの種類が未知',
      { ...spun, mission: { kind: 'fly', issuedTurn: 1, deadlineTurn: 3, base: 0, progress: 0 } },
      'state.mission.kind',
    ],
    [
      'ミッションの期限が過ぎている',
      { ...spun, mission: { kind: 'newS', issuedTurn: 0, deadlineTurn: 1, base: 0, progress: 0 } },
      'state.mission',
    ],
    ['ミッションの結果が未知', { ...spun, lastSpin: { ...spun.lastSpin, missionResult: 'maybe' } }, 'missionResult'],
    ['覚醒ゾーンの残りが 4', { ...spun, awakening: 4 }, 'state.awakening'],
    ['覚醒ゾーン中に前兆', { ...spun, awakening: 2, chance: 1 }, '覚醒ゾーン中に前兆'],
    ['30 歳なのに覚醒ゾーン', { ...goldGoal, awakening: 1 }, '30 歳なのに覚醒ゾーン'],
    ['未知のタイムスリップ', { ...slipped, timeSlip: 'silver' }, 'state.timeSlip'],
    ['タイムスリップの抽選が未知', { ...spun, lastSpin: { ...spun.lastSpin, timeSlip: 'blue' } }, 'lastSpin.timeSlip'],
    ['周回（loop）が 2', { ...spun, lastSpin: { ...spun.lastSpin, loop: 2 } }, 'lastSpin.loop'],
    ['タイムスリップしていないのに 2 周目のスピン', { ...spun, lastSpin: { ...spun.lastSpin, loop: 1 } }, 'loop'],
    ['戻った先の年齢が抽選と合わない', { ...slipped, turn: 10 }, 'lastSpin.turn'],
  ])('%s ならエラー', (_label, input, message) => {
    expect(() => parseGameState(input)).toThrow(message);
  });
});

describe('spinRowToRecord（Supabase の spins 行の変換）', () => {
  it('players の行（年齢つき）と組み合わせると GameState になる', () => {
    const player = { cycle: 0, turn: 1, age: 2, stats: spun.stats, strong: 'skincare', weak: 'hair' };
    expect(parseGameState({ ...player, lastSpin: spinRowToRecord({ turn: 0, gains: spun.lastSpin?.gains }) })).toEqual(spun);
  });

  it('ヒロインを読む。列のない前の版の保存データは今の女の子（brown）', () => {
    expect(parseGameState({ ...spun, heroine: 'monster' }).heroine).toBe('monster');
    expect(parseGameState({ ...spun, heroine: undefined }).heroine).toBe('brown');
    expect(parseGameState({ ...spun, heroine: null }).heroine).toBe('brown');
  });

  it('第 3 週までの行（アクションの列つき）も読める', () => {
    const old = { turn: 0, age: 2, gains: spun.lastSpin?.gains, boosted: true, action_item_id: 7, action_status: 'done' };
    expect(spinRowToRecord(old)).toEqual({
      turn: 0,
      gains: spun.lastSpin?.gains,
      chance: undefined,
      bonus: undefined,
      missionResult: undefined,
      kakuhen: undefined,
      premium: undefined,
      loop: undefined,
      awakening: undefined,
      timeSlip: undefined,
    });
  });

  it('確変の回・PREMIUM の回の列（kakuhen・premium）を読む。前の版の行（列なし）は false', () => {
    const row = { turn: 0, gains: spun.lastSpin?.gains, chance: null, bonus: 0, mission_result: null, kakuhen: true, premium: true };
    const player = { cycle: 0, turn: 1, age: 2, stats: spun.stats, strong: 'skincare', weak: 'hair' };
    expect(parseGameState({ ...player, lastSpin: spinRowToRecord(row) }).lastSpin).toMatchObject({ kakuhen: true, premium: true });
    expect(parseGameState({ ...player, lastSpin: spinRowToRecord({ turn: 0, gains: spun.lastSpin?.gains }) }).lastSpin).toMatchObject({
      kakuhen: false,
      premium: false,
    });
  });

  it('覚醒ゾーン・タイムスリップの列（lap・awakening・time_slip）を読む。前の版の行（列なし）は 1 周目・ゾーンなし・抽選なし', () => {
    const player = { cycle: 0, turn: 1, age: 2, stats: spun.stats, strong: 'skincare', weak: 'hair', awakening: 2 };
    const row = { turn: 0, gains: spun.lastSpin?.gains, lap: 0, awakening: true, time_slip: null };
    const state = parseGameState({ ...player, lastSpin: spinRowToRecord(row) });
    expect(state.awakening).toBe(2);
    expect(state.lastSpin).toMatchObject({ loop: 0, awakening: true, timeSlip: null });
    const old = parseGameState({ ...player, awakening: undefined, lastSpin: spinRowToRecord({ turn: 0, gains: spun.lastSpin?.gains }) });
    expect(old.awakening).toBeNull();
    expect(old.timeSlip).toBeNull();
    expect(old.lastSpin).toMatchObject({ loop: 0, awakening: false, timeSlip: null });
  });

  it('前兆・ミッションの列がない前の版の行（players・spins）も読め、「ゾーンなし・ミッションなし・ボーナスなし」になる', () => {
    const player = { cycle: 0, turn: 1, age: 2, stats: spun.stats, strong: 'skincare', weak: 'hair' };
    const state = parseGameState({ ...player, lastSpin: spinRowToRecord({ turn: 0, gains: spun.lastSpin?.gains }) });
    expect(state.chance).toBeNull();
    expect(state.mission).toBeNull();
    expect(state.lastSpin).toMatchObject({ chance: null, bonus: 0, missionResult: null, kakuhen: false, premium: false });
  });

  it('前兆・ミッション・ボーナスつきの行を読める', () => {
    const mission = { kind: 'rainbows', issuedTurn: 1, deadlineTurn: 3, base: 0, progress: 1 };
    const player = { cycle: 0, turn: 1, age: 2, stats: spun.stats, strong: 'skincare', weak: 'hair', chance: 3, mission };
    const row = { turn: 0, gains: spun.lastSpin?.gains, chance: 2, bonus: 15, mission_result: 'success' };
    const state = parseGameState({ ...player, lastSpin: spinRowToRecord(row) });
    expect(state.chance).toBe(3);
    expect(state.mission).toEqual(mission);
    expect(state.lastSpin).toMatchObject({ chance: 2, bonus: 15, missionResult: 'success' });
  });

  it('行がなければ null', () => {
    expect(spinRowToRecord(null)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { applySpin, newGame, spin, totalOf } from './game';
import {
  isKakuhenJudge,
  KAKUHEN_ODDS,
  KAKUHEN_SET,
  kakuhenEventOf,
  kakuhenStatusText,
  kakuhenTriggerOf,
  nextKakuhen,
  restoreKakuhen,
  spinGainOf,
} from './kakuhen';
import { GOAL_TURN } from './life';
import { mapStatIds, STAT_IDS, type GameState, type Kakuhen, type Rarity, type SpinRecord } from './types';

const N: Rarity = 'normal';
const R: Rarity = 'rainbow';

const base = (turn = 3, kakuhen: Kakuhen | null = null): GameState => ({
  ...newGame(() => 0),
  turn,
  stats: mapStatIds(() => 100),
  lastSpin: turn === 0 ? null : record(turn - 1),
  kakuhen,
});

function record(turn: number, over: Partial<SpinRecord> = {}): SpinRecord {
  return {
    turn,
    gains: mapStatIds(() => ({ delta: 10, rarity: N })),
    chance: null,
    bonus: 0,
    missionResult: null,
    kakuhen: false,
    premium: false,
    loop: 0,
    awakening: false,
    timeSlip: null,
    ...over,
  };
}

/** before から、指定のレアリティで回した直後（PREMIUM・ミッションの結果は over で） */
function after(before: GameState, rarities: readonly Rarity[] = [], over: Partial<SpinRecord> = {}): GameState {
  const s = applySpin(
    before,
    mapStatIds((id) => ({ delta: 20, rarity: rarities[STAT_IDS.indexOf(id)] ?? N })),
  );
  return s.lastSpin === null ? s : { ...s, lastSpin: { ...s.lastSpin, ...over } };
}

const k = (remaining: number, set = 1, spins = 0, gain = 0): Kakuhen => ({ remaining, set, spins, gain });

describe('確変の突入', () => {
  it('PREMIUM は必ず、レインボー 3 マス以上は 2 回に 1 回、ミッション達成は 6 回に 1 回（乱数が 1 − 確率 以上なら当たり）', () => {
    expect(kakuhenTriggerOf(record(0, { premium: true }), 0)).toBe('premium');
    const r3 = record(0, { gains: mapStatIds((id) => ({ delta: 30, rarity: STAT_IDS.indexOf(id) < 3 ? R : N })) });
    expect(kakuhenTriggerOf(r3, 0.5)).toBe('rainbow');
    expect(kakuhenTriggerOf(r3, 0.49)).toBeNull();
    const r2 = record(0, { gains: mapStatIds((id) => ({ delta: 30, rarity: STAT_IDS.indexOf(id) < 2 ? R : N })) });
    expect(kakuhenTriggerOf(r2, 0.99)).toBeNull();
    expect(kakuhenTriggerOf(record(0, { missionResult: 'success' }), 0.84)).toBe('mission');
    expect(kakuhenTriggerOf(record(0, { missionResult: 'success' }), 0.83)).toBeNull();
    expect(kakuhenTriggerOf(record(0, { missionResult: 'failure' }), 0.99)).toBeNull();
  });

  it('突入すると次の回から 1 セット 3 回。出来事は「突入」', () => {
    const before = base();
    const a = after(before, [R, R, R]);
    expect(nextKakuhen(before, a, 0)).toBeNull();
    const next = nextKakuhen(before, a, 0.99);
    expect(next).toEqual(k(KAKUHEN_SET));
    expect(kakuhenEventOf(before, { ...a, kakuhen: next })).toEqual({ kind: 'enter', trigger: 'rainbow' });
  });

  it('30 歳のゴールの回は突入しない', () => {
    const before = base(GOAL_TURN - 1);
    expect(nextKakuhen(before, after(before, [], { premium: true }), 0.99)).toBeNull();
  });
});

describe('確変中', () => {
  it('セットの途中は残りの回数が減り、回数と伸び（6 マス＋ごほうび×6）を数える', () => {
    const before = base(3, k(3));
    const a = after(before);
    expect(spinGainOf(a.lastSpin ?? record(0))).toBe(120);
    expect(nextKakuhen(before, a, 0)).toEqual(k(2, 1, 1, 120));
    expect(kakuhenEventOf(before, { ...a, kakuhen: k(2, 1, 1, 120) })).toBeNull();
    expect(isKakuhenJudge(before, a)).toBe(false);
  });

  it('セットの最後は継続の抽選（50%）：当たればもう 3 回（2 セット目）、外れたら終了（回数と伸び）', () => {
    const before = base(5, k(1, 1, 2, 300));
    const a = after(before);
    expect(isKakuhenJudge(before, a)).toBe(true);
    const cont = nextKakuhen(before, a, 0.5);
    expect(cont).toEqual(k(3, 2, 3, 420));
    expect(kakuhenEventOf(before, { ...a, kakuhen: cont })).toEqual({ kind: 'continue', set: 2 });
    expect(nextKakuhen(before, a, 0.49)).toBeNull();
    expect(kakuhenEventOf(before, { ...a, kakuhen: null })).toEqual({ kind: 'end', spins: 3, gain: 420, judged: true });
  });

  it('確変中は突入のきっかけを数えない（PREMIUM・虹 3 マスでもセットは増えない）', () => {
    const before = base(3, k(2));
    expect(nextKakuhen(before, after(before, [R, R, R], { premium: true }), 0.99)).toEqual(k(1, 1, 1, 120));
  });

  it('30 歳のゴールで終わる（継続の抽選はしない）', () => {
    const before = base(GOAL_TURN - 1, k(2, 1, 1, 100));
    const a = after(before);
    expect(nextKakuhen(before, a, 0.99)).toBeNull();
    expect(isKakuhenJudge(before, a)).toBe(false);
    expect(kakuhenEventOf(before, { ...a, kakuhen: null })).toEqual({ kind: 'end', spins: 2, gain: 220, judged: false });
  });

  it('帯の文字', () => {
    expect(kakuhenStatusText(k(2))).toBe('🔥 確変中 あと 2 回');
    expect(kakuhenStatusText(k(3, 2))).toBe('🔥 確変中 あと 3 回（2 セット目）');
  });
});

describe('spin（結果の乱数で決める）', () => {
  it('確変中はゴールドとレインボーが出やすく、BAD は出ない。確変が続く間は前兆に入らない', () => {
    const rng = seededRng(7);
    let counts = { bad: 0, normal: 0, gold: 0, rainbow: 0 };
    let state: GameState = base(1, k(3));
    let spins = 0;
    for (let i = 0; i < 4000; i++) {
      if (state.kakuhen === null || state.turn >= GOAL_TURN) state = base(1, k(3));
      const next = spin(state, rng);
      const last = next.lastSpin;
      expect(last?.kakuhen).toBe(true);
      // 確変が続いている間は前兆に入らない（終わった回からは入れる）
      if (next.kakuhen !== null) expect(next.chance).toBeNull();
      for (const id of STAT_IDS) {
        const r = last?.gains[id].rarity ?? 'normal';
        counts = { ...counts, [r]: counts[r] + 1 };
      }
      spins++;
      state = next;
    }
    const cells = spins * STAT_IDS.length;
    expect(counts.bad).toBe(0);
    // マスのレアリティは最後の値で決まる（得意のゴールドは虹に、苦手のゴールドはノーマルに）ので、抽選の確率から少しずれる。
    // ふだん（虹 5%・ゴールド以上 30%）よりずっと出やすい
    expect(counts.rainbow / cells).toBeGreaterThan(KAKUHEN_ODDS.rainbow - 0.03);
    expect(counts.rainbow / cells).toBeLessThan(KAKUHEN_ODDS.rainbow + 0.08);
    expect((counts.gold + counts.rainbow) / cells).toBeGreaterThan(KAKUHEN_ODDS.gold + KAKUHEN_ODDS.rainbow - 0.08);
  });

  it('PREMIUM の回は必ず確変に突入する', () => {
    const rng = seededRng(11);
    let premiums = 0;
    for (let life = 0; life < 3000; life++) {
      let state = newGame(rng);
      while (state.turn < GOAL_TURN) {
        const before = state;
        state = spin(state, rng);
        if (state.lastSpin?.premium) {
          premiums++;
          expect(before.kakuhen).toBeNull();
          if (state.turn < GOAL_TURN) expect(state.kakuhen).toEqual(k(KAKUHEN_SET));
        }
      }
    }
    expect(premiums).toBeGreaterThan(0);
  });

  it('総合値の伸びは確変の gain と一致する', () => {
    const rng = seededRng(3);
    for (let life = 0; life < 300; life++) {
      let state = newGame(rng);
      let sum = 0;
      while (state.turn < GOAL_TURN) {
        const before = state;
        state = spin(state, rng);
        if (before.kakuhen !== null) sum += totalOf(state.stats) - totalOf(before.stats);
        if (state.kakuhen !== null) expect(state.kakuhen.gain).toBe(sum);
        else sum = 0;
      }
    }
  });
});

describe('読み込むときに組み立て直す（保存は残りの回数だけ）', () => {
  it('最後から続く確変の回から、何セット目か・回した回数・伸びを求める', () => {
    const spins = [
      record(0),
      record(1, { premium: true }),
      record(2, { kakuhen: true }),
      record(3, { kakuhen: true }),
      record(4, { kakuhen: true }),
      record(5, { kakuhen: true, bonus: 15 }),
    ];
    // 2 セット目の 1 回目を回したあと（残り 2 回）
    expect(restoreKakuhen(2, spins)).toEqual(k(2, 2, 4, 4 * 60 + 90));
    expect(restoreKakuhen(3, spins.slice(0, 2))).toEqual(k(3, 1, 0, 0));
    expect(restoreKakuhen(null, spins)).toBeNull();
  });
});

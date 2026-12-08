import { describe, expect, it } from 'vitest';
import { applySpin, newGame } from './game';
import { STAT_MAX } from './growth';
import { missionFor, missionProgressText, missionText, MISSION_RULES, settleMission } from './mission';
import { mapStatIds, STAT_IDS, totalOf, type GameState, type Mission, type Rarity, type SpinGains } from './types';

/** 全ステータス value、得意 = スキンケア、苦手 = ヘアの状態（turn 指定） */
function stateAt(turn: number, value = 50, mission: Mission | null = null): GameState {
  return { ...newGame(() => 0), turn, stats: mapStatIds(() => value), mission };
}
const gains = (delta: number, rarity: Rarity = 'normal'): SpinGains => mapStatIds(() => ({ delta, rarity }));
/** state から 1 回回して（成長 gains）、ミッションを進める */
const step = (state: GameState, g: SpinGains) => settleMission(applySpin(state, g), state.turn);

describe('ミッションの発生', () => {
  it.each([
    [2, 3, 'weakRankUp'],
    [5, 6, 'rainbows'],
    [8, 9, 'totalGain'],
    [10, 11, 'newA'],
  ] as const)('turn %i → %i（節目）で %s が発生し、2 回後が期限', (from, to, kind) => {
    const m = step(stateAt(from), gains(1)).issued;
    expect(m?.kind).toBe(kind);
    expect(m?.issuedTurn).toBe(to);
    expect(m?.deadlineTurn).toBe(to + MISSION_RULES.window);
  });

  it('16 歳（高校生）と、節目でない回では発生しない', () => {
    expect(step(stateAt(7), gains(1)).issued).toBeNull();
    expect(step(stateAt(0), gains(1)).issued).toBeNull();
    expect(step(stateAt(3), gains(1)).issued).toBeNull();
  });

  it('期間はどれも重ならない（次の節目のミッションが出る前に終わる）', () => {
    const turns = [3, 6, 9, 11];
    for (let i = 1; i < turns.length; i++) {
      expect((turns[i - 1] ?? 0) + MISSION_RULES.window).toBeLessThanOrEqual(turns[i] ?? 0);
    }
  });

  it('発生時の基準を覚える（苦手のランク・総合値・A 以上の数）', () => {
    const s = { ...stateAt(3, 100), stats: { ...stateAt(3, 100).stats, hair: 80, skincare: 450 } };
    expect(missionFor(s, 2)?.base).toBe(2); // ヘア 80 = E（G・F・E の 3 番目 → 2）
    const nine = stateAt(9, 100);
    expect(missionFor(nine, 8)?.base).toBe(totalOf(nine.stats));
    // A 以上：スキンケア 450（S）とヘア 300（A）の 2 つ
    expect(missionFor({ ...nine, turn: 11, stats: { ...nine.stats, skincare: 450, hair: 300 } }, 10)?.base).toBe(2);
  });
});

describe('ミッションの判定', () => {
  const weak = (base: number, turn = 3): Mission => ({ kind: 'weakRankUp', issuedTurn: turn, deadlineTurn: turn + 2, base, progress: 0 });

  it('達成すると全ステータス +15（上限 999）。記録に bonus と success が残り、ミッションは終わる', () => {
    // ヘア 70（F）→ +10 で 80（E）
    const s = { ...stateAt(3, 70, weak(1)) };
    const r = step(s, gains(10));
    expect(r.result).toBe('success');
    expect(r.bonus).toBe(MISSION_RULES.bonus);
    expect(r.state.stats.hair).toBe(80 + MISSION_RULES.bonus);
    expect(r.state.mission).toBeNull();
    expect(r.state.lastSpin).toMatchObject({ bonus: 15, missionResult: 'success' });

    const top = step({ ...stateAt(3, STAT_MAX - 5, weak(0)) }, gains(1));
    for (const id of STAT_IDS) expect(top.state.stats[id]).toBe(STAT_MAX);
  });

  it('期限の回までに達成しなければ失敗（ペナルティなし）。それまでは続く', () => {
    const s = stateAt(3, 40, weak(1));
    const first = step(s, gains(1));
    expect(first.result).toBeNull();
    expect(first.state.mission).toEqual(weak(1));
    const second = step(first.state, gains(1));
    expect(second.result).toBe('failure');
    expect(second.bonus).toBe(0);
    expect(second.state.mission).toBeNull();
    expect(second.state.stats.skincare).toBe(42);
  });

  it('レインボー：2 回の合計で 2 マス以上（途中経過を覚える）', () => {
    const m: Mission = { kind: 'rainbows', issuedTurn: 6, deadlineTurn: 8, base: 0, progress: 0 };
    const oneRainbow: SpinGains = mapStatIds((id) => ({ delta: 1, rarity: id === 'body' ? 'rainbow' : 'normal' }));
    const first = step(stateAt(6, 50, m), oneRainbow);
    expect(first.result).toBeNull();
    expect(first.state.mission?.progress).toBe(1);
    expect(missionProgressText(first.state.mission ?? m, first.state)).toBe('レインボー 1／2');
    expect(step(first.state, oneRainbow).result).toBe('success');
  });

  it('総合値：発生時から +210 以上で達成', () => {
    const base = totalOf(stateAt(9).stats);
    const m: Mission = { kind: 'totalGain', issuedTurn: 9, deadlineTurn: 11, base, progress: 0 };
    // 6 マス × 34 = 204 → まだ／次で達成
    const first = step(stateAt(9, 50, m), gains(34));
    expect(first.result).toBeNull();
    expect(missionProgressText(m, first.state)).toBe('+204／+210');
    expect(step(first.state, gains(1)).result).toBe('success');
  });

  it('A 以上を 1 つ増やす：A 以上の数が発生時より増えたら達成（A → S は増えたことにならない）', () => {
    const m: Mission = { kind: 'newA', issuedTurn: 11, deadlineTurn: 13, base: 1, progress: 0 };
    const s = { ...stateAt(11, 50, m), stats: { ...stateAt(11).stats, skincare: 390, hair: 290 } };
    // +9：スキンケア 399（A のまま）、ヘア 299 → A 以上は 1 のまま／+10：ヘア 300（A）で 2
    expect(step(s, gains(9)).result).toBeNull();
    expect(step(s, gains(10)).result).toBe('success');
    // スキンケアが A → S になっても、A 以上の数は増えない
    expect(step({ ...s, stats: { ...s.stats, hair: 100 } }, gains(10)).result).toBeNull();
  });

  it('S を 1 つ増やす（前の版で発生して保存されているもの）：S の数が発生時より増えたら達成', () => {
    const m: Mission = { kind: 'newS', issuedTurn: 11, deadlineTurn: 13, base: 0, progress: 0 };
    const s = { ...stateAt(11, 50, m), stats: { ...stateAt(11).stats, skincare: 390 } };
    expect(step(s, gains(5)).result).toBeNull();
    expect(step(s, gains(10)).result).toBe('success');
  });

  it('達成と同じ回に節目が来たら、新しいミッションが出る（22 歳）', () => {
    const m: Mission = { kind: 'totalGain', issuedTurn: 9, deadlineTurn: 11, base: 0, progress: 0 };
    const r = step(stateAt(10, 100, m), gains(1));
    expect(r.result).toBe('success');
    expect(r.issued?.kind).toBe('newA');
    expect(r.state.mission?.kind).toBe('newA');
  });
});

describe('ミッションの文', () => {
  it('種類ごとの説明', () => {
    const m = (kind: Mission['kind']): Mission => ({ kind, issuedTurn: 3, deadlineTurn: 5, base: 0, progress: 0 });
    expect(missionText(m('weakRankUp'), 'ヘア')).toBe('次の2回以内に、苦手のヘアをランクアップさせよ！');
    expect(missionText(m('rainbows'), 'ヘア')).toBe('次の2回で、レインボーを合計2マス以上出せ！');
    expect(missionText(m('totalGain'), 'ヘア')).toBe('次の2回で、総合垢抜け値を+210以上伸ばせ！');
    expect(missionText(m('newA'), 'ヘア')).toBe('次の2回以内に、Aランク以上のステータスを1つ増やせ！');
    expect(missionText(m('newS'), 'ヘア')).toBe('次の2回以内に、Sランクのステータスを1つ増やせ！');
  });
});

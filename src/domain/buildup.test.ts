import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import {
  BUILDUP_DRAWS,
  BUILDUP_TABLE,
  buildupOf,
  heatInputOf,
  heatOf,
  isFullScreenBuildup,
  KAKUHEN_REVEAL,
  KORE_TEXTS,
  type Buildup,
  type HeatInput,
} from './buildup';
import { GOAL_TURN } from './life';
import { newGame, spin } from './game';
import { presentationOf } from './presentation';
import { fullScreenOf } from './stage';
import { kakuhenEventOf } from './kakuhen';

const COLD: HeatInput = { premium: false, goal: false, kakuhenEnter: false, jackpot: false, small: false };

describe('溜めの抽選表', () => {
  it('どの熱さも、確率の合計が 1 を超えない', () => {
    for (const table of Object.values(BUILDUP_TABLE)) {
      const sum = Object.values(table).reduce((a, b) => a + b, 0);
      expect(sum).toBeLessThanOrEqual(1);
    }
  });

  it('熱さは PREMIUM ＞ ゴール ＞ 確変突入 ＞ 大当たり ＞ 小当たり の順に強い', () => {
    expect(heatOf({ premium: true, goal: true, kakuhenEnter: true, jackpot: true, small: true })).toBe('premium');
    expect(heatOf({ ...COLD, goal: true, kakuhenEnter: true, jackpot: true })).toBe('goal');
    expect(heatOf({ ...COLD, kakuhenEnter: true, jackpot: true })).toBe('kakuhen');
    expect(heatOf({ ...COLD, jackpot: true, small: true })).toBe('jackpot');
    expect(heatOf({ ...COLD, small: true })).toBe('small');
    expect(heatOf(COLD)).toBe('cold');
  });

  it('乱数を必ず 2 個使う（溜めがない回も）', () => {
    let used = 0;
    const rng = () => {
      used++;
      return 0;
    };
    buildupOf(COLD, rng);
    expect(used).toBe(BUILDUP_DRAWS);
    used = 0;
    buildupOf({ ...COLD, premium: true }, rng);
    expect(used).toBe(BUILDUP_DRAWS);
  });

  it('乱数 0 では、確率 100% のもの（PREMIUM の暗転・ゴールのカーテン）だけが出る', () => {
    const zero = () => 0;
    expect(buildupOf(COLD, zero)).toBeNull();
    expect(buildupOf({ ...COLD, small: true }, zero)).toBeNull();
    expect(buildupOf({ ...COLD, jackpot: true }, zero)).toBeNull();
    expect(buildupOf({ ...COLD, premium: true }, zero)).toEqual({ kind: 'blackout', text: '……', reveal: null });
    expect(buildupOf({ ...COLD, goal: true }, zero)).toEqual({ kind: 'curtain', text: '30年の集大成が…！', reveal: { logo: 'goal' } });
  });

  it('確変突入はカーテンで「SUPER KAKUHEN」が浮かぶか、「これは…？」', () => {
    expect(buildupOf({ ...COLD, kakuhenEnter: true }, sequenceRng([0.5, 0]))).toEqual({
      kind: 'curtain',
      text: 'なにかが始まる…！？',
      reveal: KAKUHEN_REVEAL,
    });
    expect(buildupOf({ ...COLD, kakuhenEnter: true }, sequenceRng([0.1, 0.9]))).toEqual({
      kind: 'kore',
      text: 'まさか…！？',
      reveal: null,
    });
  });

  it('大当たりの暗転は JACKPOT のロゴが光って出る', () => {
    expect(buildupOf({ ...COLD, jackpot: true }, sequenceRng([0.9, 0]))).toEqual({
      kind: 'blackout',
      text: '……',
      reveal: { logo: 'jackpot' },
    });
  });

  it('ガセ（何もない回）の暗転は、何も浮かばずに明ける', () => {
    expect(buildupOf(COLD, sequenceRng([0.995, 0]))).toEqual({ kind: 'blackout', text: '……', reveal: null });
  });

  it('「これは…？」の文字は 3 種類から選ぶ', () => {
    expect(buildupOf(COLD, sequenceRng([0.98, 0]))?.text).toBe(KORE_TEXTS[0]);
    expect(buildupOf(COLD, sequenceRng([0.98, 0.7]))?.text).toBe(KORE_TEXTS[1]);
    expect(buildupOf(COLD, sequenceRng([0.98, 0.99]))?.text).toBe(KORE_TEXTS[2]);
  });

  it('画面全体を覆うのは暗転とカーテンだけ', () => {
    expect(isFullScreenBuildup(null)).toBe(false);
    expect(isFullScreenBuildup({ kind: 'kore', text: 'これは…？', reveal: null })).toBe(false);
    expect(isFullScreenBuildup({ kind: 'blackout', text: '……', reveal: null })).toBe(true);
    expect(isFullScreenBuildup({ kind: 'curtain', text: '…', reveal: null })).toBe(true);
  });
});

describe('溜め：10 万回の抽選で、うそをつかない', () => {
  const game = seededRng(20261208);
  const effect = seededRng(31);
  const violations: string[] = [];
  const kinds: Record<Buildup['kind'] | 'none', number> = { kore: 0, blackout: 0, curtain: 0, none: 0 };
  let gase = 0;
  let fullBefore = 0;
  let fullNow = 0;
  const N = 100_000;
  let state = newGame(game);
  for (let i = 0; i < N; i++) {
    if (state.turn >= GOAL_TURN) state = newGame(game, state.cycle + 1);
    const before = state;
    const after = spin(before, game);
    const p = presentationOf(before, after, effect);
    const h = heatInputOf(before, after);
    const heat = heatOf(h);
    const b = buildupOf(h, effect);
    kinds[b?.kind ?? 'none']++;
    if (b !== null && heat === 'cold') gase++;
    const r = b?.reveal ?? null;
    if (r !== null && 'logo' in r && r.logo === 'jackpot' && heat !== 'jackpot') violations.push(`${i}: 大当たりでないのに JACKPOT`);
    if (r !== null && 'logo' in r && r.logo === 'goal' && !h.goal) violations.push(`${i}: ゴールでないのに GOAL`);
    if (r !== null && 'title' in r && kakuhenEventOf(before, after)?.kind !== 'enter')
      violations.push(`${i}: 突入でないのに SUPER KAKUHEN`);
    if (h.premium !== p.premium) violations.push(`${i}: PREMIUM の判定が演出とずれている`);
    if (p.premium && b?.kind !== 'blackout') violations.push(`${i}: PREMIUM なのに暗転がない`);
    if (h.goal && !p.premium && b?.kind !== 'curtain') violations.push(`${i}: ゴールなのにカーテンがない`);
    // 30 歳のゴールの回は、もともとリザルトの全画面になるので数えない
    if (!h.goal) {
      const full = fullScreenOf(before.chance, p, kakuhenEventOf(before, after));
      if (full) fullBefore++;
      if (full || isFullScreenBuildup(b)) fullNow++;
    }
    state = after;
  }

  it('本当の結果のときだけロゴ・文字が浮かぶ', () => {
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('どの溜めも出て、ガセもまれに混ざる（溜めは全スピンの 12〜25%、ガセは 1〜3%）', () => {
    expect(kinds.kore).toBeGreaterThan(0);
    expect(kinds.blackout).toBeGreaterThan(0);
    expect(kinds.curtain).toBeGreaterThan(0);
    const any = (N - kinds.none) / N;
    expect(any).toBeGreaterThan(0.12);
    expect(any).toBeLessThan(0.25);
    expect(gase / N).toBeGreaterThan(0.01);
    expect(gase / N).toBeLessThan(0.03);
  });

  it('画面全体を覆う演出は、溜めを足しても 3 ポイント以内しか増えない（ゴールの回を除く）', () => {
    expect(fullNow).toBeGreaterThanOrEqual(fullBefore);
    expect((fullNow - fullBefore) / N).toBeLessThan(0.03);
  });
});

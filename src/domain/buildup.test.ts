import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import {
  BUILDUP_DRAWS,
  BUILDUP_TABLE,
  buildupOf,
  COMEBACK_TEXT,
  heatInputOf,
  heatOf,
  isFullScreenBuildup,
  isLeadBuildup,
  KAKUHEN_REVEAL,
  KORE_TEXTS,
  STEP_TABLE,
  type Buildup,
  type HeatInput,
} from './buildup';
import { GOAL_TURN } from './life';
import { newGame, spin } from './game';
import { hasPromotion, presentationOf } from './presentation';
import { developOf, fullScreenOf } from './stage';
import { kakuhenEventOf } from './kakuhen';

const COLD: HeatInput = { premium: false, goal: false, kakuhenEnter: false, jackpot: false, small: false };
const KAKUHEN: HeatInput = { ...COLD, kakuhenEnter: true };
const JACKPOT: HeatInput = { ...COLD, jackpot: true };

describe('溜めの抽選表', () => {
  it('どの熱さも、確率の合計が 1 を超えない（ステップアップの段階は合計 1）', () => {
    for (const table of Object.values(BUILDUP_TABLE)) {
      const sum = Object.values(table).reduce((a, b) => a + b, 0);
      expect(sum).toBeLessThanOrEqual(1 + 1e-9);
    }
    for (const table of Object.values(STEP_TABLE)) {
      expect(Object.values(table).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    }
  });

  it('確定のしるしは熱い回の表にしかない（フリーズは PREMIUM だけ、虹のオーラは PREMIUM・確変突入だけ）', () => {
    for (const [heat, table] of Object.entries(BUILDUP_TABLE)) {
      if (heat !== 'premium') expect(table.freeze ?? 0).toBe(0);
      if (heat !== 'kakuhen' && heat !== 'jackpot') {
        expect(table.push ?? 0).toBe(0);
        expect(table.comeback ?? 0).toBe(0);
      }
    }
    for (const heat of ['jackpot', 'small', 'cold'] as const) expect(STEP_TABLE[heat][4]).toBe(0);
  });

  it('熱さは PREMIUM ＞ ゴール ＞ 確変突入 ＞ 大当たり ＞ 小当たり の順に強い', () => {
    expect(heatOf({ premium: true, goal: true, kakuhenEnter: true, jackpot: true, small: true })).toBe('premium');
    expect(heatOf({ ...COLD, goal: true, kakuhenEnter: true, jackpot: true })).toBe('goal');
    expect(heatOf({ ...COLD, kakuhenEnter: true, jackpot: true })).toBe('kakuhen');
    expect(heatOf({ ...COLD, jackpot: true, small: true })).toBe('jackpot');
    expect(heatOf({ ...COLD, small: true })).toBe('small');
    expect(heatOf(COLD)).toBe('cold');
  });

  it('乱数を必ず 3 個使う（溜めがない回も）', () => {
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
    expect(buildupOf(JACKPOT, zero)).toBeNull();
    expect(buildupOf({ ...COLD, premium: true }, zero)).toEqual({ kind: 'blackout', text: '……', reveal: null, level: 0 });
    expect(buildupOf({ ...COLD, goal: true }, zero)).toEqual({
      kind: 'curtain',
      text: '30年の集大成が…！',
      reveal: { logo: 'goal' },
      level: 0,
    });
  });

  it('PREMIUM の一部はフリーズ（完全硬直のあと SUPER PREMIUM）', () => {
    expect(buildupOf({ ...COLD, premium: true }, sequenceRng([0.8, 0, 0]))).toEqual({ kind: 'freeze', text: '', reveal: null, level: 0 });
  });

  it('確変突入：カーテン「SUPER KAKUHEN」・PUSH（虹まで）・逆転復活・ステップアップ・「これは…？」', () => {
    expect(buildupOf(KAKUHEN, sequenceRng([0.9, 0, 0]))).toEqual({
      kind: 'curtain',
      text: 'なにかが始まる…！？',
      reveal: KAKUHEN_REVEAL,
      level: 0,
    });
    expect(buildupOf(KAKUHEN, sequenceRng([0.55, 0, 0]))).toEqual({ kind: 'push', text: 'PUSH!!', reveal: KAKUHEN_REVEAL, level: 4 });
    expect(buildupOf(KAKUHEN, sequenceRng([0.42, 0, 0]))).toEqual({ kind: 'comeback', text: COMEBACK_TEXT, reveal: null, level: 0 });
    expect(buildupOf(KAKUHEN, sequenceRng([0.2, 0, 0.9]))).toEqual({ kind: 'stepup', text: '', reveal: null, level: 4 });
    expect(buildupOf(KAKUHEN, sequenceRng([0.05, 0.9, 0]))).toEqual({ kind: 'kore', text: 'まさか…！？', reveal: null, level: 0 });
  });

  it('大当たり：暗転で JACKPOT のロゴ・PUSH（赤まで）・逆転復活・ステップアップ（虹にはならない）', () => {
    expect(buildupOf(JACKPOT, sequenceRng([0.95, 0, 0]))).toEqual({ kind: 'blackout', text: '……', reveal: { logo: 'jackpot' }, level: 0 });
    expect(buildupOf(JACKPOT, sequenceRng([0.88, 0, 0]))).toEqual({ kind: 'push', text: 'PUSH!!', reveal: { logo: 'jackpot' }, level: 3 });
    expect(buildupOf(JACKPOT, sequenceRng([0.8, 0, 0]))?.kind).toBe('comeback');
    expect(buildupOf(JACKPOT, sequenceRng([0.7, 0, 0.99]))).toMatchObject({ kind: 'stepup', level: 3 });
    expect(buildupOf(JACKPOT, sequenceRng([0.7, 0, 0.3]))).toMatchObject({ kind: 'stepup', level: 2 });
    expect(buildupOf(JACKPOT, sequenceRng([0.7, 0, 0]))).toMatchObject({ kind: 'stepup', level: 1 });
  });

  it('逆転復活を使えない回（発展ビュー・後告知）は「これは…？」にする', () => {
    expect(buildupOf(JACKPOT, sequenceRng([0.8, 0, 0]), false)?.kind).toBe('kore');
  });

  it('ガセ（何もない回）の暗転は、何も浮かばずに明ける', () => {
    expect(buildupOf(COLD, sequenceRng([0.995, 0, 0]))).toEqual({ kind: 'blackout', text: '……', reveal: null, level: 0 });
  });

  it('「これは…？」の文字は 3 種類から選ぶ', () => {
    expect(buildupOf(COLD, sequenceRng([0.95, 0, 0]))?.text).toBe(KORE_TEXTS[0]);
    expect(buildupOf(COLD, sequenceRng([0.95, 0.7, 0]))?.text).toBe(KORE_TEXTS[1]);
    expect(buildupOf(COLD, sequenceRng([0.95, 0.99, 0]))?.text).toBe(KORE_TEXTS[2]);
  });

  it('画面全体を覆うのは暗転・カーテン・PUSH・フリーズ・逆転復活。逆転復活は止まったあと', () => {
    const b = (kind: Buildup['kind']): Buildup => ({ kind, text: '', reveal: null, level: 0 });
    expect(isFullScreenBuildup(null)).toBe(false);
    expect(isFullScreenBuildup(b('kore'))).toBe(false);
    expect(isFullScreenBuildup(b('stepup'))).toBe(false);
    for (const kind of ['blackout', 'curtain', 'push', 'freeze', 'comeback'] as const) expect(isFullScreenBuildup(b(kind))).toBe(true);
    expect(isLeadBuildup(b('comeback'))).toBe(false);
    expect(isLeadBuildup(b('push'))).toBe(true);
  });
});

describe('溜め：10 万回の抽選で、うそをつかない', () => {
  const game = seededRng(20261208);
  const effect = seededRng(31);
  const violations: string[] = [];
  const kinds: Record<Buildup['kind'] | 'none', number> = {
    kore: 0,
    blackout: 0,
    curtain: 0,
    stepup: 0,
    push: 0,
    freeze: 0,
    comeback: 0,
    none: 0,
  };
  let gase = 0;
  let redOrMore = 0;
  let redHot = 0;
  let fullBefore = 0;
  let fullNow = 0;
  const N = 100_000;
  let state = newGame(game);
  for (let i = 0; i < N; i++) {
    if (state.turn >= GOAL_TURN) state = newGame(game, state.cycle + 1);
    const before = state;
    const after = spin(before, game);
    const p = presentationOf(before, after, effect);
    const comebackOk = developOf(p) === null && !hasPromotion(p);
    const h = heatInputOf(before, after);
    const heat = heatOf(h);
    const b = buildupOf(h, effect, comebackOk);
    kinds[b?.kind ?? 'none']++;
    if (b !== null && heat === 'cold') gase++;
    const hot = heat === 'premium' || heat === 'goal' || heat === 'kakuhen' || heat === 'jackpot';
    const r = b?.reveal ?? null;
    if (r !== null && 'logo' in r && r.logo === 'jackpot' && heat !== 'jackpot') violations.push(`${i}: 大当たりでないのに JACKPOT`);
    if (r !== null && 'logo' in r && r.logo === 'goal' && !h.goal) violations.push(`${i}: ゴールでないのに GOAL`);
    if (r !== null && 'title' in r && kakuhenEventOf(before, after)?.kind !== 'enter')
      violations.push(`${i}: 突入でないのに SUPER KAKUHEN`);
    if (h.premium !== p.premium) violations.push(`${i}: PREMIUM の判定が演出とずれている`);
    if (p.premium && b?.kind !== 'blackout' && b?.kind !== 'freeze') violations.push(`${i}: PREMIUM なのに暗転・フリーズがない`);
    if (b?.kind === 'freeze' && !p.premium) violations.push(`${i}: PREMIUM でないのにフリーズ`);
    if (h.goal && !p.premium && b?.kind !== 'curtain') violations.push(`${i}: ゴールなのにカーテンがない`);
    if (b?.kind === 'stepup' && b.level === 4 && !(h.premium || h.kakuhenEnter)) violations.push(`${i}: 確定でないのに虹のオーラ`);
    if (b?.kind === 'push' && !hot) violations.push(`${i}: 大当たりでないのに PUSH`);
    if (b?.kind === 'push' && b.level === 4 && !h.kakuhenEnter) violations.push(`${i}: 確変でないのに虹の枠`);
    if (b?.kind === 'comeback' && !hot) violations.push(`${i}: 大当たりでないのに逆転復活`);
    if (b?.kind === 'comeback' && !comebackOk) violations.push(`${i}: 発展ビュー・後告知の回に逆転復活`);
    if (b?.kind === 'stepup' && b.level >= 3) {
      redOrMore++;
      if (hot) redHot++;
    }
    // 30 歳のゴールの回は、もともとリザルトの全画面になるので数えない
    if (!h.goal) {
      const full = fullScreenOf(before.chance, p, kakuhenEventOf(before, after));
      if (full) fullBefore++;
      if (full || isFullScreenBuildup(b)) fullNow++;
    }
    state = after;
  }

  it('本当の結果のときだけロゴ・文字・確定のしるしが出る', () => {
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('どの溜めも出て、ガセもまれに混ざる（溜めは全スピンの 15〜28%、ガセは 1〜4%）', () => {
    for (const kind of ['kore', 'blackout', 'curtain', 'stepup', 'push', 'freeze', 'comeback'] as const)
      expect(kinds[kind]).toBeGreaterThan(0);
    const any = (N - kinds.none) / N;
    expect(any).toBeGreaterThan(0.15);
    expect(any).toBeLessThan(0.28);
    expect(gase / N).toBeGreaterThan(0.01);
    expect(gase / N).toBeLessThan(0.04);
  });

  it('赤オーラ（激熱!!）以上は 8 割以上が大当たり・確変', () => {
    expect(redOrMore).toBeGreaterThan(0);
    expect(redHot / redOrMore).toBeGreaterThan(0.8);
  });

  it('画面全体を覆う演出は、溜めを足しても 4 ポイント以内しか増えない（ゴールの回を除く）', () => {
    expect(fullNow).toBeGreaterThanOrEqual(fullBefore);
    expect((fullNow - fullBefore) / N).toBeLessThan(0.04);
  });
});

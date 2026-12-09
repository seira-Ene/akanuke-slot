import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import {
  BUILDUP_DRAWS,
  BUILDUP_TABLE,
  buildupOf,
  COMEBACK_TEXT,
  GLITCH_TEXT,
  heatInputOf,
  heatOf,
  isFullScreenBuildup,
  isLeadBuildup,
  BATTLE_LINES,
  BATTLE_RESULT,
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

  it('乱数 0 では、確率 100% のもの（PREMIUM の暗転）だけが出る。30 歳のゴールは押した時には溜めず、止まってからタイムスリップ抽選', () => {
    const zero = () => 0;
    expect(buildupOf(COLD, zero)).toBeNull();
    expect(buildupOf({ ...COLD, small: true }, zero)).toBeNull();
    expect(buildupOf(JACKPOT, zero)).toBeNull();
    expect(buildupOf({ ...COLD, premium: true }, zero)).toEqual({ kind: 'blackout', text: '……', reveal: null, level: 0 });
    expect(buildupOf({ ...COLD, goal: true }, zero)).toBeNull();
    expect(buildupOf({ ...COLD, goal: true }, () => 0.99)).toBeNull();
  });

  it('システムバグは大当たり・確変突入だけで、出たら必ずロゴ（抽選の順の最後なので、ほかの溜めの範囲は変わらない）', () => {
    // 大当たり：対決 [0.6, 0.648) の下の [0.57, 0.6) がシステムバグ
    expect(buildupOf(JACKPOT, sequenceRng([0.58, 0, 0]))).toEqual({
      kind: 'glitch',
      text: GLITCH_TEXT,
      reveal: { logo: 'jackpot' },
      level: 0,
    });
    // 確変突入：対決 [0.2, 0.28) の下の [0.12, 0.2) がシステムバグ
    expect(buildupOf(KAKUHEN, sequenceRng([0.15, 0, 0]))).toEqual({ kind: 'glitch', text: GLITCH_TEXT, reveal: KAKUHEN_REVEAL, level: 0 });
    // 小当たり・何もない回・PREMIUM には出ない
    for (let k = 0; k < 1000; k++) {
      const r = k / 1000;
      expect(buildupOf({ ...COLD, small: true }, sequenceRng([r, 0, 0]))?.kind).not.toBe('glitch');
      expect(buildupOf(COLD, sequenceRng([r, 0, 0]))?.kind).not.toBe('glitch');
      expect(buildupOf({ ...COLD, premium: true }, sequenceRng([r, 0, 0]))?.kind).not.toBe('glitch');
    }
    expect(isFullScreenBuildup({ kind: 'glitch', text: GLITCH_TEXT, reveal: { logo: 'jackpot' }, level: 0 })).toBe(true);
  });

  it('PREMIUM の一部はフリーズ（完全硬直のあと SUPER PREMIUM）', () => {
    expect(buildupOf({ ...COLD, premium: true }, sequenceRng([0.6, 0, 0]))).toEqual({ kind: 'freeze', text: '', reveal: null, level: 0 });
  });

  it('確変突入：カーテン「SUPER KAKUHEN」・PUSH（虹まで）・逆転復活・ステップアップ・「これは…？」', () => {
    expect(buildupOf(KAKUHEN, sequenceRng([0.9, 0, 0]))).toEqual({
      kind: 'curtain',
      text: 'なにかが始まる…！？',
      reveal: KAKUHEN_REVEAL,
      level: 0,
      curtain: { grades: ['gold'], fake: false },
    });
    expect(buildupOf(KAKUHEN, sequenceRng([0.74, 0, 0]))).toEqual({ kind: 'push', text: 'PUSH!!', reveal: KAKUHEN_REVEAL, level: 4 });
    expect(buildupOf(KAKUHEN, sequenceRng([0.64, 0, 0]))).toEqual({ kind: 'comeback', text: COMEBACK_TEXT, reveal: null, level: 0 });
    expect(buildupOf(KAKUHEN, sequenceRng([0.5, 0, 0.9]))).toEqual({ kind: 'stepup', text: '', reveal: null, level: 4 });
    expect(buildupOf(KAKUHEN, sequenceRng([0.33, 0.9, 0]))).toEqual({ kind: 'kore', text: 'まさか…！？', reveal: null, level: 0 });
  });

  it('大当たり：暗転で JACKPOT のロゴ・PUSH（赤まで）・逆転復活・ステップアップ（虹にはならない）', () => {
    expect(buildupOf(JACKPOT, sequenceRng([0.95, 0, 0]))).toEqual({ kind: 'blackout', text: '……', reveal: { logo: 'jackpot' }, level: 0 });
    expect(buildupOf(JACKPOT, sequenceRng([0.9, 0, 0]))).toEqual({ kind: 'push', text: 'PUSH!!', reveal: { logo: 'jackpot' }, level: 3 });
    expect(buildupOf(JACKPOT, sequenceRng([0.86, 0, 0]))?.kind).toBe('comeback');
    expect(buildupOf(JACKPOT, sequenceRng([0.8, 0, 0.99]))).toMatchObject({ kind: 'stepup', level: 3 });
    expect(buildupOf(JACKPOT, sequenceRng([0.8, 0, 0.3]))).toMatchObject({ kind: 'stepup', level: 2 });
    expect(buildupOf(JACKPOT, sequenceRng([0.8, 0, 0]))).toMatchObject({ kind: 'stepup', level: 1 });
  });

  it('誘惑 VS 垢抜け：大当たり・確変は勝ってロゴ、小当たりは引き分け、何もない回は負け。誘惑と決意は年代に合わせる', () => {
    expect(buildupOf({ ...JACKPOT, age: 16 }, sequenceRng([0.62, 0, 0]))).toEqual({
      kind: 'battle',
      text: 'なにかが始まる…！？',
      reveal: { logo: 'jackpot' },
      level: 0,
      battle: { outcome: 'win', ...BATTLE_LINES.teen[0] },
      curtain: { grades: ['red'], fake: false },
    });
    expect(buildupOf({ ...KAKUHEN, age: 24 }, sequenceRng([0.24, 0.99, 0]))).toMatchObject({
      kind: 'battle',
      reveal: KAKUHEN_REVEAL,
      battle: { outcome: 'win', ...BATTLE_LINES.adult[2] },
    });
    expect(buildupOf({ ...COLD, small: true, age: 8 }, sequenceRng([0.945, 0, 0]))).toMatchObject({
      kind: 'battle',
      reveal: null,
      battle: { outcome: 'draw', ...BATTLE_LINES.child[0] },
    });
    expect(buildupOf({ ...COLD, age: 2 }, sequenceRng([0.963, 0.5, 0]))).toMatchObject({
      kind: 'battle',
      reveal: null,
      battle: { outcome: 'lose', ...BATTLE_LINES.baby[1] },
    });
    expect(BATTLE_RESULT.win.title).toBe('誘惑に打ち勝った！！');
  });

  it('誘惑と垢抜けの対抗アクションは 1 対 1 の組：どの年代・どの乱数でも、出る 2 つは同じ組のもの', () => {
    for (const age of [0, 2, 6, 8, 12, 16, 18, 20, 22, 26, 30]) {
      for (let k = 0; k < 20; k++) {
        const b = buildupOf({ ...JACKPOT, age }, sequenceRng([0.62, k / 20, 0]))?.battle;
        expect(b).toBeDefined();
        const pairs = Object.values(BATTLE_LINES).flat();
        expect(pairs).toContainEqual({ temptation: b?.temptation, resolve: b?.resolve });
      }
    }
    // 組はすべて別の誘惑・別の対抗アクション
    const all = Object.values(BATTLE_LINES).flat();
    expect(new Set(all.map((l) => l.temptation)).size).toBe(all.length);
    expect(new Set(all.map((l) => l.resolve)).size).toBe(all.length);
  });

  it('逆転復活を使えない回（発展ビュー・後告知）は「これは…？」にする', () => {
    expect(buildupOf(JACKPOT, sequenceRng([0.86, 0, 0]), false)?.kind).toBe('kore');
  });

  it('ガセ（何もない回）の暗転は、何も浮かばずに明ける', () => {
    expect(buildupOf(COLD, sequenceRng([0.997, 0, 0]))).toEqual({ kind: 'blackout', text: '……', reveal: null, level: 0 });
  });

  it('「これは…？」の文字は 3 種類から選ぶ', () => {
    expect(buildupOf(COLD, sequenceRng([0.97, 0, 0]))?.text).toBe(KORE_TEXTS[0]);
    expect(buildupOf(COLD, sequenceRng([0.97, 0.7, 0]))?.text).toBe(KORE_TEXTS[1]);
    expect(buildupOf(COLD, sequenceRng([0.97, 0.99, 0]))?.text).toBe(KORE_TEXTS[2]);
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
    battle: 0,
    glitch: 0,
    none: 0,
  };
  const outcomes = { win: 0, draw: 0, lose: 0 };
  let gase = 0;
  let redOrMore = 0;
  let redHot = 0;
  let fullBefore = 0;
  const curtains = { red: 0, gold: 0, rainbow: 0, fake: 0, promoted: 0 };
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
    if (p.premium && b?.kind !== 'blackout' && b?.kind !== 'freeze' && b?.kind !== 'curtain')
      violations.push(`${i}: PREMIUM なのに暗転・フリーズ・カーテンがない`);
    // カーテンの幕はうそをつかない：金が出たら大当たり以上、虹が出たら PREMIUM・確変突入。ガセは小当たり・何もない回だけ。
    // 色が昇格するのは誘惑 VS 垢抜けの前のカーテンだけ（タイムスリップ抽選は 30 歳で止まったあとの別の演出）
    if (b?.curtain) {
      curtains[b.curtain.fake ? 'fake' : (b.curtain.grades.at(-1) ?? 'red')]++;
      if (b.curtain.grades.length > 1) curtains.promoted++;
      if (b.kind === 'curtain' && b.curtain.grades.length > 1) violations.push(`${i}: ふつうのカーテンが昇格する`);
      if (b.curtain.grades.includes('gold') && !hot) violations.push(`${i}: 大当たりでないのに金カーテン`);
      if (b.curtain.grades.includes('rainbow') && !(h.premium || h.kakuhenEnter))
        violations.push(`${i}: 確定でないのに虹カーテン`);
      if (b.curtain.fake && hot) violations.push(`${i}: 大当たりなのにガセのカーテン`);
      if (!b.curtain.fake && b.kind === 'curtain' && !hot) violations.push(`${i}: 大当たりでないのにカーテンが閉まりきる`);
      if (b.kind === 'battle' && b.curtain.grades.some((g) => g !== 'red') && b.battle?.outcome !== 'win')
        violations.push(`${i}: 勝たないのに金・虹の対決カーテン`);
    }
    if ((b?.kind === 'curtain' || b?.kind === 'battle') && b.curtain === undefined) violations.push(`${i}: カーテンの段階がない`);
    if (b?.kind === 'freeze' && !p.premium) violations.push(`${i}: PREMIUM でないのにフリーズ`);
    if (h.goal && !p.premium && b !== null) violations.push(`${i}: ゴールの回に押した時の溜めがある`);
    if (b?.kind === 'stepup' && b.level === 4 && !(h.premium || h.kakuhenEnter)) violations.push(`${i}: 確定でないのに虹のオーラ`);
    if (b?.kind === 'push' && !hot) violations.push(`${i}: 大当たりでないのに PUSH`);
    if (b?.kind === 'push' && b.level === 4 && !h.kakuhenEnter) violations.push(`${i}: 確変でないのに虹の枠`);
    if (b?.kind === 'comeback' && !hot) violations.push(`${i}: 大当たりでないのに逆転復活`);
    // システムバグは出たら当たり確定（大当たり・確変突入だけ。ガセはなく、必ずロゴ・文字が出る）
    if (b?.kind === 'glitch' && heat !== 'jackpot' && heat !== 'kakuhen') violations.push(`${i}: 大当たりでないのにシステムバグ`);
    if (b?.kind === 'glitch' && b.reveal === null) violations.push(`${i}: システムバグなのにロゴがない`);
    if (b?.kind === 'comeback' && !comebackOk) violations.push(`${i}: 発展ビュー・後告知の回に逆転復活`);
    if (b?.battle) {
      outcomes[b.battle.outcome]++;
      if (b.battle.outcome === 'win' && heat !== 'jackpot' && heat !== 'kakuhen') violations.push(`${i}: 大当たりでないのに対決に勝つ`);
      if (b.battle.outcome !== 'win' && b.reveal !== null) violations.push(`${i}: 負け・引き分けなのにロゴ`);
      if (b.battle.outcome === 'win' && b.reveal === null) violations.push(`${i}: 勝ったのにロゴがない`);
    }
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

  it('どの溜めも出て、ガセもまれに混ざる（溜めは全スピンの 8〜18%、ガセは 0.7〜3%）', () => {
    for (const kind of ['kore', 'blackout', 'curtain', 'battle', 'stepup', 'push', 'freeze', 'comeback', 'glitch'] as const) {
      expect(kinds[kind]).toBeGreaterThan(0);
    }
    const any = (N - kinds.none) / N;
    expect(any).toBeGreaterThan(0.08);
    expect(any).toBeLessThan(0.18);
    expect(gase / N).toBeGreaterThan(0.007);
    expect(gase / N).toBeLessThan(0.03);
  });

  it('カーテンは赤・金・虹の幕と（対決の前の）昇格、半分で開き直すガセがどれも出る', () => {
    expect(curtains.red).toBeGreaterThan(0);
    expect(curtains.gold).toBeGreaterThan(0);
    expect(curtains.rainbow).toBeGreaterThan(0);
    expect(curtains.fake).toBeGreaterThan(0);
    expect(curtains.promoted).toBeGreaterThan(0);
  });

  it('誘惑 VS 垢抜けは、勝ち・引き分け・負けがどれも出て、勝ちがいちばん多い', () => {
    expect(outcomes.draw).toBeGreaterThan(0);
    expect(outcomes.lose).toBeGreaterThan(0);
    expect(outcomes.win).toBeGreaterThan(outcomes.draw);
    expect(outcomes.win).toBeGreaterThan(outcomes.lose);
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

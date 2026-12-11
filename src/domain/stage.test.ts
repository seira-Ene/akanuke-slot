import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { debutOf, GOAL_TURN } from './life';
import { newGame, spin } from './game';
import { isKakuhenJudge, kakuhenEventOf } from './kakuhen';
import { hasPromotion, NO_PRESENTATION, presentationOf, type Presentation } from './presentation';
import {
  debutStageOf,
  developFinish,
  developOf,
  fullScreenOf,
  kakuhenScreenOf,
  lifeStageIdOf,
  stageLabel,
  stageOf,
  shutterOf,
  STAGES,
  withDevelop,
  type DevelopKind,
  type StageId,
} from './stage';
import { isJackpotSpin } from './jackpot';
import { mapStatIds, STAT_IDS, type Rarity, type SpinGains } from './types';

const turnOfAge = (age: number) => age / 2;

describe('ステージ', () => {
  it.each([
    [0, 'cradle'],
    [4, 'cradle'],
    [6, 'school'],
    [10, 'school'],
    [12, 'afterschool'],
    [14, 'afterschool'],
    [16, 'youth'],
    [18, 'campus'],
    [20, 'campus'],
    [22, 'city'],
    [30, 'city'],
  ] as const)('%i 歳は %s', (age, id) => {
    expect(lifeStageIdOf(turnOfAge(age))).toBe(id);
  });

  it('チャンスゾーンで回している間は特別ステージ、それ以外は年代のステージ。確変の間は炎のステージ（いちばん優先）', () => {
    expect(stageOf(3, true)).toBe('chance');
    expect(stageOf(3, false)).toBe('school');
    expect(stageOf(3, true, true)).toBe('kakuhen');
    expect(stageOf(3, false, true)).toBe('kakuhen');
    expect(stageLabel('kakuhen')).toBe('🔥 SUPER KAKUHEN 🔥');
  });

  it('確変の全画面は、突入と継続が決まった回だけ（終わる回は出さない：ガセなし）。30 歳のゴールで終わる回とセットの途中も出さない', () => {
    expect(kakuhenScreenOf({ kind: 'enter', trigger: 'premium' })).toBe('enter');
    expect(kakuhenScreenOf({ kind: 'continue', set: 2 })).toBe('judge');
    expect(kakuhenScreenOf({ kind: 'end', spins: 3, gain: 300, judged: true })).toBeNull();
    expect(kakuhenScreenOf({ kind: 'end', spins: 2, gain: 200, judged: false })).toBeNull();
    expect(kakuhenScreenOf(null)).toBeNull();
  });

  it('札の文字（チャンスは両側にきらめき）', () => {
    expect(stageLabel('school')).toBe('🎒 ランドセルステージ');
    expect(stageLabel('chance')).toBe('✨ 垢抜けチャンスステージ ✨');
  });

  it('ステージの名前は 9 つともちがう（年代 6・チャンス・確変・覚醒ゾーン）', () => {
    const names = Object.values(STAGES).map((s) => s.name);
    expect(new Set(names).size).toBe(9);
  });

  it('デビュー帯は年代の節目（6・12・16・18・22 歳）を迎えた回だけ。30 歳のゴールでは出さない', () => {
    const curtains: [number, StageId][] = [];
    for (let t = 1; t <= GOAL_TURN; t++) {
      const to = debutStageOf(t - 1, t);
      if (to !== null) curtains.push([t * 2, to]);
    }
    expect(curtains).toEqual([
      [6, 'school'],
      [12, 'afterschool'],
      [16, 'youth'],
      [18, 'campus'],
      [22, 'city'],
    ]);
  });

  it('シャッターは赤オーラ（いちばん強い前兆）のチャンスゾーンの大当たり級の回だけ。PREMIUM の回は出さない', () => {
    expect(shutterOf(4, false, true)).toBe(true);
    expect(shutterOf(4, false, false)).toBe(false);
    expect(shutterOf(4, true, true)).toBe(false);
    for (const level of [1, 2, 3] as const) expect(shutterOf(level, false, true)).toBe(false);
    expect(shutterOf(null, false, true)).toBe(false);
  });
});

const gainsOf = (rarities: readonly Rarity[]): SpinGains =>
  mapStatIds((id) => ({ delta: 15, rarity: rarities[STAT_IDS.indexOf(id)] ?? 'normal' }));

describe('発展ビュー', () => {
  const premium: Presentation = { ...NO_PRESENTATION, premium: true };
  const x3: Presentation = { ...NO_PRESENTATION, pseudo: 3 };
  const x2: Presentation = { ...NO_PRESENTATION, pseudo: 2 };

  it('優先順位は 確定ステージ ＞ 激アツ発展。それ以外（ミッションの決着を含む）は発展ビューにしない', () => {
    expect(developOf({ ...premium, pseudo: 3 })).toBe('premium');
    expect(developOf(x3)).toBe('hot');
    expect(developOf(x2)).toBeNull();
    expect(developOf(NO_PRESENTATION)).toBeNull();
  });

  it('発展ビューの回は後告知（化けるマス）を使わない。ビューのない回はそのまま', () => {
    const disguised: Presentation = { ...x3, disguise: { ...NO_PRESENTATION.disguise, skincare: 'gold' } };
    expect(hasPromotion(withDevelop(disguised, 'hot'))).toBe(false);
    expect(withDevelop(disguised, null)).toBe(disguised);
  });

  it('決めの文字：確定!!／虹の数／ゴールドの数', () => {
    expect(developFinish('premium', gainsOf([]))).toBe('確定!!');
    expect(developFinish('hot', gainsOf(['rainbow', 'gold', 'rainbow', 'rainbow']))).toBe('虹×3!!');
    expect(developFinish('hot', gainsOf(['gold', 'gold', 'normal', 'gold']))).toBe('GOLD×3 ラッシュ!');
  });

  describe('10 万回の抽選で、発展ビューは条件どおりにしか出ない（うそをつかない）', () => {
    const game = seededRng(20261224);
    const effect = seededRng(7);
    const counts: Record<DevelopKind | 'none', number> = { premium: 0, hot: 0, none: 0 };
    const violations: string[] = [];
    let hotWithoutWin = 0;
    // 画面全体が切り替わる回：第 7 週（ゾーンのシャッター・節目のカーテン・ミッション決着のビューも）と、今
    let fullBefore = 0;
    let fullNow = 0;
    let state = newGame(game);
    for (let i = 0; i < 100_000; i++) {
      if (state.turn >= GOAL_TURN) state = newGame(game, state.cycle + 1);
      const before = state;
      const after = spin(before, game);
      const last = after.lastSpin;
      if (last === null) throw new Error('スピンの記録がありません');
      const raw = presentationOf(before, after, effect);
      const kind = developOf(raw);
      counts[kind ?? 'none']++;
      const p = withDevelop(raw, kind);
      if (kind === 'premium' && !raw.premium) violations.push(`${i}: PREMIUM でないのに確定ステージ`);
      if (raw.premium && kind !== 'premium') violations.push(`${i}: PREMIUM なのに確定ステージがない`);
      if (kind === 'hot' && raw.pseudo !== 3) violations.push(`${i}: ×3 でないのに激アツ発展`);
      if (raw.pseudo === 3 && kind !== 'hot') violations.push(`${i}: ×3 なのに激アツ発展がない`);
      const kakuhen = kakuhenEventOf(before, after);
      if (
        fullScreenOf(before.chance, raw, kakuhen, isJackpotSpin(before, after)) &&
        kind === null &&
        !shutterOf(before.chance, raw.premium, isJackpotSpin(before, after)) &&
        kakuhenScreenOf(kakuhen) === null
      ) {
        violations.push(`${i}: 熱い回でないのに全画面`);
      }
      if (shutterOf(before.chance, raw.premium, isJackpotSpin(before, after)) && before.chance !== 4) violations.push(`${i}: 赤オーラでないのにシャッター`);
      const oldFull =
        (before.chance !== null && !raw.premium) ||
        debutOf(before.turn, after.turn) !== null ||
        raw.premium ||
        raw.pseudo === 3 ||
        last.missionResult !== null;
      if (oldFull) fullBefore++;
      if (fullScreenOf(before.chance, raw, kakuhen, isJackpotSpin(before, after))) fullNow++;
      // 確変の全画面は、本当に突入した回と、継続の抽選をした回だけ
      const ks = kakuhenScreenOf(kakuhen);
      if (ks === 'enter' && !(before.kakuhen === null && after.kakuhen !== null)) violations.push(`${i}: 突入していないのに確変突入`);
      if (ks === 'judge' && !isKakuhenJudge(before, after)) violations.push(`${i}: 継続の抽選でないのに確変ジャッジ`);
      if (raw.premium && after.turn < GOAL_TURN && after.kakuhen === null) violations.push(`${i}: PREMIUM なのに確変に入らない`);
      if (kind !== null && hasPromotion(p)) violations.push(`${i}: 発展ビューの回に後告知`);
      const wins = STAT_IDS.filter((id) => last.gains[id].rarity === 'rainbow').length;
      const golds = STAT_IDS.filter((id) => last.gains[id].rarity === 'gold').length;
      if (kind === 'hot' && wins === 0 && golds === 0) hotWithoutWin++;
      state = after;
    }

    it('条件に合わない発展ビューは 1 回もない', () => {
      expect(violations.slice(0, 5)).toEqual([]);
    });

    it('どの種類も出る（確定ステージは 1% 未満、激アツ発展は 2〜8%）', () => {
      expect(counts.premium).toBeGreaterThan(0);
      expect(counts.premium / 100_000).toBeLessThan(0.01);
      expect(counts.hot / 100_000).toBeGreaterThan(0.02);
      expect(counts.hot / 100_000).toBeLessThan(0.08);
    });

    it('画面全体が切り替わる回は、第 7 週の半分以下で、全スピンの 2 割以下', () => {
      expect(fullNow).toBeGreaterThan(0);
      expect(fullNow).toBeLessThanOrEqual(fullBefore / 2);
      expect(fullNow / 100_000).toBeLessThanOrEqual(0.2);
    });

    it('激アツ発展の回は、虹かゴールドが必ずある（決めの文字が「チャンス!」にならない）', () => {
      expect(hotWithoutWin).toBe(0);
    });
  });
});

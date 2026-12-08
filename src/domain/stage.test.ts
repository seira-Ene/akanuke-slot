import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { GOAL_TURN } from './life';
import { newGame, spin } from './game';
import { hasPromotion, NO_PRESENTATION, presentationOf, type Presentation } from './presentation';
import {
  curtainOf,
  developFinish,
  developOf,
  lifeStageIdOf,
  stageLabel,
  stageOf,
  STAGES,
  withDevelop,
  type DevelopKind,
  type StageId,
} from './stage';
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

  it('チャンスゾーンで回している間は特別ステージ、それ以外は年代のステージ', () => {
    expect(stageOf(3, true)).toBe('chance');
    expect(stageOf(3, false)).toBe('school');
  });

  it('札の文字（チャンスは両側にきらめき）', () => {
    expect(stageLabel('school')).toBe('🎒 ランドセルステージ');
    expect(stageLabel('chance')).toBe('✨ 垢抜けチャンスステージ ✨');
  });

  it('ステージの名前は 7 つともちがう', () => {
    const names = Object.values(STAGES).map((s) => s.name);
    expect(new Set(names).size).toBe(7);
  });

  it('光のカーテンは年代の節目（6・12・16・18・22 歳）を迎えた回だけ。30 歳のゴールでは出さない', () => {
    const curtains: [number, StageId][] = [];
    for (let t = 1; t <= GOAL_TURN; t++) {
      const to = curtainOf(t - 1, t);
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
});

const gainsOf = (rarities: readonly Rarity[]): SpinGains =>
  mapStatIds((id) => ({ delta: 15, rarity: rarities[STAT_IDS.indexOf(id)] ?? 'normal' }));

describe('発展ビュー', () => {
  const premium: Presentation = { ...NO_PRESENTATION, premium: true };
  const x3: Presentation = { ...NO_PRESENTATION, pseudo: 3 };
  const x2: Presentation = { ...NO_PRESENTATION, pseudo: 2 };

  it('優先順位は 確定ステージ ＞ 激アツ発展 ＞ ミッション決着', () => {
    expect(developOf(premium, 'success')).toBe('premium');
    expect(developOf(x3, 'failure')).toBe('hot');
    expect(developOf(x2, 'success')).toBe('mission');
    expect(developOf(x2, null)).toBeNull();
    expect(developOf(NO_PRESENTATION, null)).toBeNull();
  });

  it('発展ビューの回は後告知（化けるマス）を使わない。ビューのない回はそのまま', () => {
    const disguised: Presentation = { ...x3, disguise: { ...NO_PRESENTATION.disguise, skincare: 'gold' } };
    expect(hasPromotion(withDevelop(disguised, 'hot'))).toBe(false);
    expect(withDevelop(disguised, null)).toBe(disguised);
  });

  it('決めの文字：確定!!／虹の数／ゴールドの数／ミッションの成否', () => {
    expect(developFinish('premium', gainsOf([]), null, 0)).toBe('確定!!');
    expect(developFinish('hot', gainsOf(['rainbow', 'gold', 'rainbow', 'rainbow']), null, 0)).toBe('虹×3!!');
    expect(developFinish('hot', gainsOf(['gold', 'gold', 'normal', 'gold']), null, 0)).toBe('GOLD×3 ラッシュ!');
    expect(developFinish('mission', gainsOf([]), 'success', 15)).toBe('🎉 達成!! 全ステータス +15');
    expect(developFinish('mission', gainsOf([]), 'failure', 0)).toBe('ミッション失敗…');
  });

  describe('10 万回の抽選で、発展ビューは条件どおりにしか出ない（うそをつかない）', () => {
    const game = seededRng(20261224);
    const effect = seededRng(7);
    const counts: Record<DevelopKind | 'none', number> = { premium: 0, hot: 0, mission: 0, none: 0 };
    const violations: string[] = [];
    let hotWithoutWin = 0;
    let state = newGame(game);
    for (let i = 0; i < 100_000; i++) {
      if (state.turn >= GOAL_TURN) state = newGame(game, state.cycle + 1);
      const before = state;
      const after = spin(before, game);
      const last = after.lastSpin;
      if (last === null) throw new Error('スピンの記録がありません');
      const raw = presentationOf(before, after, effect);
      const kind = developOf(raw, last.missionResult);
      counts[kind ?? 'none']++;
      const p = withDevelop(raw, kind);
      if (kind === 'premium' && !raw.premium) violations.push(`${i}: PREMIUM でないのに確定ステージ`);
      if (raw.premium && kind !== 'premium') violations.push(`${i}: PREMIUM なのに確定ステージがない`);
      if (kind === 'hot' && raw.pseudo !== 3) violations.push(`${i}: ×3 でないのに激アツ発展`);
      if (raw.pseudo === 3 && kind !== 'hot') violations.push(`${i}: ×3 なのに激アツ発展がない`);
      if (kind === 'mission' && last.missionResult === null) violations.push(`${i}: 成否が決まっていないのにミッション決着`);
      if (kind !== null && hasPromotion(p)) violations.push(`${i}: 発展ビューの回に後告知`);
      const wins = STAT_IDS.filter((id) => last.gains[id].rarity === 'rainbow').length;
      const golds = STAT_IDS.filter((id) => last.gains[id].rarity === 'gold').length;
      if (kind === 'hot' && wins === 0 && golds === 0) hotWithoutWin++;
      state = after;
    }

    it('条件に合わない発展ビューは 1 回もない', () => {
      expect(violations.slice(0, 5)).toEqual([]);
    });

    it('どの種類も出る（確定ステージは 1% 未満、激アツ発展は 2〜8%、ミッション決着は 1 周で 4 回の決着なので 20〜30%）', () => {
      expect(counts.premium).toBeGreaterThan(0);
      expect(counts.premium / 100_000).toBeLessThan(0.01);
      expect(counts.hot / 100_000).toBeGreaterThan(0.02);
      expect(counts.hot / 100_000).toBeLessThan(0.08);
      expect(counts.mission / 100_000).toBeGreaterThan(0.2);
      expect(counts.mission / 100_000).toBeLessThan(0.3);
    });

    it('激アツ発展の回は、虹かゴールドが必ずある（決めの文字が「チャンス!」にならない）', () => {
      expect(hotWithoutWin).toBe(0);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { buildupOf, heatInputOf, type Buildup } from '../domain/buildup';
import { spin } from '../domain/game';
import { branchedToMonster } from '../domain/heroine';
import { isJackpotSpin } from '../domain/jackpot';
import { kakuhenEventOf } from '../domain/kakuhen';
import { ageOf } from '../domain/life';
import { hasPromotion, presentationOf, type Presentation } from '../domain/presentation';
import { developOf, shutterOf } from '../domain/stage';
import { isAwakeningEntry } from '../domain/awakening';
import { cutInKindOf } from '../domain/effects';
import { EFFECT_BOOK, effectsOfGame, effectsOfSpin } from '../domain/effectBook';
import { STAT_IDS, type GameState } from '../domain/types';
import { DEMO_SCENARIOS, demoGameDraws, demoStartOf, EFFECT_DRAWS, LIFE_DRAWS, scriptedRng, type DemoScenario } from './scenarios';

interface Outcome {
  readonly before: GameState;
  readonly after: GameState;
  readonly p: Presentation;
  readonly b: Buildup | null;
}

/** 画面と同じ順に乱数を使って、見せるスピンの結果と演出を出す */
function outcomeOf(s: DemoScenario): Outcome {
  const prepared = demoStartOf(s);
  const game = scriptedRng(demoGameDraws(s), () => 0.5);
  const before = prepared.steps.at(-1) ?? prepared.start;
  const after = spin(before, game);
  const effect = scriptedRng(s.effect, () => 0.5);
  const p = presentationOf(before, after, effect);
  const b = buildupOf(heatInputOf(before, after), effect, developOf(p) === null && !hasPromotion(p));
  return { before, after, p, b };
}

const rainbows = (o: Outcome) => STAT_IDS.filter((id) => o.after.lastSpin?.gains[id].rarity === 'rainbow').length;

/** シナリオごとに、出るはずの演出 */
const EXPECT: Readonly<Record<string, (o: Outcome) => boolean>> = {
  flash: (o) => o.p.flash === 'red' && STAT_IDS.some((id) => o.p.navi[id] === 'hot'),
  pseudo: (o) => o.p.pseudo === 3 && developOf(o.p) === 'hot',
  lamp: (o) => o.p.lamp,
  promote: (o) => hasPromotion(o.p),
  cutin: (o) => cutInKindOf(o.before, o.after)?.kind === 'rainbow' && o.b === null,
  kore: (o) => o.b?.kind === 'kore',
  blackout: (o) => o.b?.kind === 'blackout' && o.b.reveal !== null,
  curtain: (o) => o.b?.kind === 'curtain' && o.b.reveal !== null,
  push: (o) => o.b?.kind === 'push',
  comeback: (o) => o.b?.kind === 'comeback',
  battle: (o) => o.b?.kind === 'battle' && o.b.battle?.outcome === 'win',
  glitch: (o) => o.b?.kind === 'glitch',
  stepup: (o) => o.b?.kind === 'stepup' && o.b.level === 4 && kakuhenEventOf(o.before, o.after)?.kind === 'enter',
  kakuhen: (o) => o.b?.kind === 'curtain' && kakuhenEventOf(o.before, o.after)?.kind === 'enter',
  'kakuhen-continue': (o) => kakuhenEventOf(o.before, o.after)?.kind === 'continue',
  premium: (o) => o.p.premium && o.b?.kind === 'blackout',
  freeze: (o) => o.p.premium && o.b?.kind === 'freeze',
  shutter: (o) => shutterOf(o.before.chance, o.p.premium, isJackpotSpin(o.before, o.after)),
  mission: (o) => ageOf(o.after.turn) === 6 && o.after.mission !== null,
  awakening: (o) => isAwakeningEntry(o.before),
  bad: (o) => STAT_IDS.filter((id) => o.after.lastSpin?.gains[id].rarity === 'bad').length >= 2 && rainbows(o) === 0,
  'slip-gold': (o) => o.after.lastSpin?.timeSlip === 'gold',
  'slip-rainbow': (o) => o.after.lastSpin?.timeSlip === 'rainbow',
  goal: (o) => ageOf(o.after.turn) === 30 && o.after.lastSpin?.timeSlip === 'red',
  monster: (o) => branchedToMonster(o.before, o.after) && ageOf(o.after.turn) === 6,
};

describe('演出ギャラリーのシナリオ', () => {
  it('どのシナリオにも、確かめる演出がある（id は重ならない）', () => {
    const ids = DEMO_SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(Object.keys(EXPECT).sort());
  });

  it('乱数の数がそろっている（人生 10 個・スピン 18 個・演出 26 個）', () => {
    for (const s of DEMO_SCENARIOS) {
      expect(s.life).toHaveLength(LIFE_DRAWS);
      expect(s.spin).toHaveLength(18);
      expect(s.effect).toHaveLength(EFFECT_DRAWS);
      for (const w of s.warmups) expect(w).toHaveLength(18);
    }
  });

  it.each(DEMO_SCENARIOS.map((s) => [s.label, s] as const))('%s：その並びで本当にその演出が出る', (_label, s) => {
    const check = EXPECT[s.id];
    expect(check?.(outcomeOf(s))).toBe(true);
  });

  it('演出図鑑（アルバム）は演出ギャラリーと同じ 25 種・同じ順・同じ名前', () => {
    expect(EFFECT_BOOK.map((e) => [e.id, e.emoji, e.label])).toEqual(DEMO_SCENARIOS.map((s) => [s.id, s.emoji, s.label]));
  });

  it.each(DEMO_SCENARIOS.map((s) => [s.label, s] as const))('%s：その回を遊ぶと、演出図鑑にその演出が入る', (_label, s) => {
    const o = outcomeOf(s);
    const seen = [...effectsOfSpin({ before: o.before, after: o.after, presentation: o.p, buildup: o.b }), ...effectsOfGame(o.after)];
    expect(seen).toContain(s.id);
  });

  it('下準備のスピンでは、見せたい演出の前に確変・覚醒ゾーン・タイムスリップに入らない（そのシナリオのものを除く）', () => {
    for (const s of DEMO_SCENARIOS) {
      const prepared = demoStartOf(s);
      for (const state of prepared.steps.slice(0, -1)) {
        if (s.id !== 'kakuhen-continue') expect(state.kakuhen).toBeNull();
        expect(state.awakening).toBeNull();
        expect(state.timeSlip).toBeNull();
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { STOP_INTERVAL, STOP_LEAD, stopTime } from '../audio/schedule';
import { CONFETTI_COLORS, confettiPieces } from './confetti';
import {
  CELEBRATE_LEAD,
  CONFETTI_DURATION,
  CUT_IN_DURATION,
  PREMIUM_DURATION,
  PROMOTE_DARK,
  PROMOTE_LEAD,
  PROMOTE_SHOW,
  PSEUDO_STEP,
  MISSION_DURATION,
  MISSION_LEAD,
  revealTimeline,
  SHAKE_DURATION,
} from './timeline';

describe('revealTimeline（演出の時間割り）', () => {
  it('full：停止音と同じ時刻に左から 1 マスずつ止まり、最後のマスのあとにお祝い', () => {
    const t = revealTimeline(6, 0.3, 'full');
    expect(t.stops).toEqual([0, 1, 2, 3, 4, 5].map((i) => stopTime(i, 0.3)));
    expect((t.stops[1] ?? 0) - (t.stops[0] ?? 0)).toBeCloseTo(STOP_INTERVAL);
    expect(t.celebrate).toBeCloseTo(stopTime(5, 0.3) + CELEBRATE_LEAD);
  });

  it('instant：待たずにすぐ止まってお祝い。終わりの時刻は同じ長さ', () => {
    const t = revealTimeline(6, 0.3, 'instant');
    expect(t.stops).toEqual([0, 0, 0, 0, 0, 0]);
    expect(t.celebrate).toBe(0);
    expect(t.shakeEnd).toBe(SHAKE_DURATION);
    expect(t.cutInEnd).toBe(CUT_IN_DURATION);
    expect(t.confettiEnd).toBe(CONFETTI_DURATION);
  });

  it('擬似連：1 段ごとに帯を出して、止まり始めが PSEUDO_STEP ずつ遅れる', () => {
    const plain = revealTimeline(6, 0.3, 'full');
    const x3 = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 3, promote: false });
    expect(plain.pseudoSteps).toEqual([]);
    expect(x3.pseudoSteps).toEqual([0.3, 0.3 + PSEUDO_STEP]);
    expect((x3.stops[0] ?? 0) - (plain.stops[0] ?? 0)).toBeCloseTo(2 * PSEUDO_STEP);
    expect(x3.celebrate - plain.celebrate).toBeCloseTo(2 * PSEUDO_STEP);
  });

  it('後告知：最後のマスのあとに暗転 → 昇格 → 「昇格!!」が終わってからお祝い', () => {
    const t = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 1, promote: true });
    const last = t.stops[5] ?? 0;
    expect(t.promote?.start).toBeCloseTo(last + PROMOTE_LEAD);
    expect(t.promote?.promoted).toBeCloseTo(last + PROMOTE_LEAD + PROMOTE_DARK);
    expect(t.promote?.end).toBeCloseTo(last + PROMOTE_LEAD + PROMOTE_DARK + PROMOTE_SHOW);
    expect(t.celebrate).toBeCloseTo(t.promote?.end ?? 0);
  });

  it('プレミアム：止まり始める直前（delay − STOP_LEAD）まで出す', () => {
    const t = revealTimeline(6, 1.2, 'full', { premium: true, pseudo: 1, promote: false });
    expect(t.premiumEnd).toBeCloseTo(1.2 - STOP_LEAD);
    expect(revealTimeline(6, 1.2, 'full').premiumEnd).toBe(0);
  });

  it('instant：擬似連の帯は出さず、プレミアム・昇格は時刻 0 から決まった長さだけ出す', () => {
    const t = revealTimeline(6, 0.3, 'instant', { premium: true, pseudo: 3, promote: true });
    expect(t.pseudoSteps).toEqual([]);
    expect(t.stops.every((s) => s === 0)).toBe(true);
    expect(t.premiumEnd).toBe(PREMIUM_DURATION);
    expect(t.promote).toEqual({ start: 0, promoted: 0, end: PROMOTE_SHOW });
    expect(t.celebrate).toBe(0);
  });

  it('ミッションの帯：お祝いのあと（カットインがあれば消えてから）に出す。instant はすぐ', () => {
    const plain = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 1, promote: false, mission: true });
    expect(plain.mission?.start).toBeCloseTo(plain.celebrate + MISSION_LEAD);
    const withCutIn = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 1, promote: false, mission: true, cutIn: true });
    expect(withCutIn.mission?.start).toBeCloseTo(withCutIn.cutInEnd + MISSION_LEAD);
    expect(withCutIn.mission?.end).toBeCloseTo(withCutIn.cutInEnd + MISSION_LEAD + MISSION_DURATION);
    expect(revealTimeline(6, 0.3, 'full').mission).toBeNull();
    expect(revealTimeline(6, 0.3, 'instant', { premium: false, pseudo: 1, promote: false, mission: true }).mission).toEqual({ start: 0, end: MISSION_DURATION });
  });

  it('カットインは約 1.2 秒、シェイクはそれより短く、紙吹雪はそれより長い', () => {
    expect(CUT_IN_DURATION).toBeCloseTo(1.2);
    expect(SHAKE_DURATION).toBeLessThan(CUT_IN_DURATION);
    expect(CONFETTI_DURATION).toBeGreaterThan(CUT_IN_DURATION);
  });
});

describe('confettiPieces（紙吹雪の配置）', () => {
  it('同じシードなら同じ配置、違うシードなら違う配置', () => {
    expect(confettiPieces(7, 30)).toEqual(confettiPieces(7, 30));
    expect(confettiPieces(7, 30)).not.toEqual(confettiPieces(8, 30));
  });

  it('枚数どおりで、位置・時間・色が範囲内', () => {
    const pieces = confettiPieces(123, 60);
    expect(pieces).toHaveLength(60);
    for (const p of pieces) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(p.delay + p.duration).toBeLessThanOrEqual(CONFETTI_DURATION + 0.5);
      expect(CONFETTI_COLORS).toContain(p.color);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { STOP_INTERVAL, stopTime } from '../audio/schedule';
import { CONFETTI_COLORS, confettiPieces } from './confetti';
import { CELEBRATE_LEAD, CONFETTI_DURATION, CUT_IN_DURATION, revealTimeline, SHAKE_DURATION } from './timeline';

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

import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { applySpin } from './game';
import { CUT_IN_RULES, cutInKindOf, cutInOf, RAINBOW_LINES } from './effects';
import { mapStatIds, type GameState, type Rarity, type StatId } from './types';

const base = (stats: number, turn = 0): GameState => ({
  cycle: 0,
  turn,
  stats: mapStatIds(() => stats),
  strong: 'skincare',
  weak: 'hair',
  lastSpin:
    turn === 0
      ? null
      : {
          turn: turn - 1,
          gains: mapStatIds(() => ({ delta: 1, rarity: 'normal' as const })),
          chance: null,
          bonus: 0,
          missionResult: null,
          kakuhen: false,
          premium: false,
          loop: 0,
          awakening: false,
          timeSlip: null,
        },
  chance: null,
  mission: null,
  kakuhen: null,
  heroine: 'brown',
  awakening: null,
  timeSlip: null,
});

/** rarities のマスは指定のレアリティ、残りはノーマル。成長値は delta */
const gainsOf = (delta: number, rarities: Partial<Record<StatId, Rarity>> = {}) =>
  mapStatIds((id) => ({ delta, rarity: rarities[id] ?? ('normal' as const) }));

describe('cutInKindOf（カットインの条件と優先順位）', () => {
  it('ふつうの回はカットインなし', () => {
    const before = base(100, 3);
    expect(cutInKindOf(before, applySpin(before, gainsOf(15, { hair: 'rainbow' })))).toBeNull();
  });

  it(`レインボーが ${CUT_IN_RULES.minRainbows} マス以上なら虹の覚醒`, () => {
    const before = base(100, 3);
    const after = applySpin(before, gainsOf(15, { hair: 'rainbow', body: 'rainbow' }));
    expect(cutInKindOf(before, after)).toEqual({ kind: 'rainbow', statId: null });
  });

  it(`成長値の合計が ${CUT_IN_RULES.minTotalGain} 以上なら大爆発（${CUT_IN_RULES.minTotalGain - 1} ではなし）`, () => {
    const before = base(100, 3);
    // 6 マス × 27 = 162
    expect(cutInKindOf(before, applySpin(before, gainsOf(27)))?.kind).toBe('bigGain');
    const almost = applySpin(before, { ...gainsOf(26), body: { delta: 29, rarity: 'normal' } }); // 26×5 + 29 = 159
    expect(cutInKindOf(before, almost)).toBeNull();
  });

  it('初めて S になったステータスがあれば S 到達（虹より優先）。すでに S なら出ない', () => {
    const before = { ...base(100, 3), stats: { ...base(100).stats, makeup: 390 } };
    const after = applySpin(before, gainsOf(15, { hair: 'rainbow', body: 'rainbow' }));
    expect(cutInKindOf(before, after)).toEqual({ kind: 'rankS', statId: 'makeup' });
    const already = { ...before, stats: { ...before.stats, makeup: 450 } };
    expect(cutInKindOf(already, applySpin(already, gainsOf(15)))).toBeNull();
  });

  it('30 歳のゴールがいちばん優先', () => {
    const before = { ...base(390, 14) };
    expect(cutInKindOf(before, applySpin(before, gainsOf(30, { hair: 'rainbow', body: 'rainbow' })))?.kind).toBe('goal');
  });

  it('連続していないスピンには反応しない', () => {
    const before = base(100, 3);
    const after = applySpin(applySpin(before, gainsOf(30)), gainsOf(30));
    expect(cutInKindOf(before, after)).toBeNull();
  });
});

describe('cutInOf（台詞）', () => {
  it('虹の覚醒は年代ごとの一言（12 歳になった回は中高生）', () => {
    const before = base(100, 5);
    const cut = cutInOf(before, applySpin(before, gainsOf(15, { hair: 'rainbow', body: 'rainbow' })), SAMPLE_CATEGORIES);
    expect(cut).toEqual({ kind: 'rainbow', title: '✨ 奇跡の垢抜け覚醒!! ✨', line: RAINBOW_LINES.teen });
  });

  it('S 到達はカテゴリ名、大爆発は合計値、ゴールは完成の一言', () => {
    const s = { ...base(100, 3), stats: { ...base(100).stats, fashion: 395 } };
    expect(cutInOf(s, applySpin(s, gainsOf(15)), SAMPLE_CATEGORIES)?.line).toBe('ファッションを極めた！');
    const b = base(100, 3);
    expect(cutInOf(b, applySpin(b, gainsOf(27)), SAMPLE_CATEGORIES)?.line).toBe('合計 +162 の大成長！');
    const g = base(100, 14);
    expect(cutInOf(g, applySpin(g, gainsOf(15)), SAMPLE_CATEGORIES)?.title).toBe('🎉 30歳、ゴール!! 🎉');
  });
});

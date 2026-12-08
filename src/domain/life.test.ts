import { describe, expect, it } from 'vitest';
import { ageOf, debutOf, GOAL_AGE, GOAL_TURN, lifeStageOf, toPeriod } from './life';

describe('年齢の進み方（1 回で 2 歳）', () => {
  it('15 回で 0 歳から 30 歳になる', () => {
    expect(GOAL_TURN).toBe(15);
    expect(GOAL_AGE).toBe(30);
    expect([0, 1, 2, 7, 14, 15].map(ageOf)).toEqual([0, 2, 4, 14, 28, 30]);
    expect(ageOf(20)).toBe(30);
  });

  it.each([
    [0, '0歳（乳幼児）', false],
    [2, '4歳（乳幼児）', false],
    [3, '6歳（小学生）', false],
    [6, '12歳（中学生）', false],
    [8, '16歳（高校生）', false],
    [9, '18歳（大学生）', false],
    [11, '22歳（社会人）', false],
    [14, '28歳（社会人）', false],
    [15, '30歳（ゴール！）', true],
  ])('turn %i → %s', (turn, label, goal) => {
    const p = toPeriod(turn);
    expect(p.label).toBe(label);
    expect(p.goal).toBe(goal);
  });

  it('ライフステージの境目（15 歳から高校生）', () => {
    expect(lifeStageOf(14).name).toBe('中学生');
    expect(lifeStageOf(15).name).toBe('高校生');
    expect(lifeStageOf(17).name).toBe('高校生');
    expect(lifeStageOf(21).name).toBe('大学生');
  });

  it('進み具合は 1 回ごとに 1/15 ずつ進み、1 で頭打ち', () => {
    expect(toPeriod(0).progress).toBe(0);
    expect(toPeriod(3).progress).toBeCloseTo(0.2);
    expect(toPeriod(15).progress).toBe(1);
    expect(toPeriod(30).progress).toBe(1);
  });

  it.each([-1, 1.5, Number.NaN])('不正な turn（%s）はエラー', (turn) => {
    expect(() => toPeriod(turn)).toThrow('turn');
  });
});

describe('debutOf（デビューイベント）', () => {
  it.each([
    [2, 3, '小学生', '🎒 小学校デビュー！'],
    [5, 6, '中学生', '📚 中学デビュー大成功！'],
    [7, 8, '高校生', '🏫 高校デビュー大成功！'],
    [8, 9, '大学生', '🎓 大学デビュー＆成人！'],
    [10, 11, '社会人', '💼 社会人デビュー！'],
  ])('turn %i → %i（新しいライフステージ：%s）でデビュー', (before, after, stage, title) => {
    expect(debutOf(before, after)).toMatchObject({ stage, title });
  });

  it('同じライフステージの中・0 歳→2 歳・30 歳のゴールではデビューなし', () => {
    expect(debutOf(0, 1)).toBeNull();
    expect(debutOf(3, 4)).toBeNull();
    expect(debutOf(12, 13)).toBeNull();
    expect(debutOf(14, 15)).toBeNull();
  });

  it('15 回の人生で、デビューはちょうど 5 回', () => {
    const debuts = Array.from({ length: 15 }, (_, i) => debutOf(i, i + 1)).filter((d) => d !== null);
    expect(debuts.map((d) => d.stage)).toEqual(['小学生', '中学生', '高校生', '大学生', '社会人']);
  });
});

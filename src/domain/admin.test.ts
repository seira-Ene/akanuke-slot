import { describe, expect, it } from 'vitest';
import { ADMIN_TAP_WINDOW, ADMIN_TAPS, countAdminTap } from './admin';

describe('隠しコマンド（「データ：」を 5 回タップ）', () => {
  it('2 秒以内に 5 回タップすると入力画面を出し、数え直す', () => {
    let taps: number[] = [];
    for (let i = 0; i < ADMIN_TAPS - 1; i++) {
      const r = countAdminTap(taps, 1000 + i * 300);
      expect(r.open).toBe(false);
      taps = r.taps;
    }
    const fifth = countAdminTap(taps, 1000 + (ADMIN_TAPS - 1) * 300);
    expect(fifth).toEqual({ taps: [], open: true });
  });

  it('間があいたタップは数えない', () => {
    let taps: number[] = [];
    for (let i = 0; i < ADMIN_TAPS; i++) {
      const r = countAdminTap(taps, i * (ADMIN_TAP_WINDOW / 2 + 1));
      expect(r.open).toBe(false);
      taps = r.taps;
    }
  });
});

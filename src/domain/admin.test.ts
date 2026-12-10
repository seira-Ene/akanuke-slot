import { describe, expect, it } from 'vitest';
import { ADMIN_CODE_HASH, ADMIN_TAP_WINDOW, ADMIN_TAPS, countAdminTap, isAdminCode, sha256Hex } from './admin';

describe('SHA-256', () => {
  it('よく知られた値と一致する（空・abc・長い文・日本語）', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    // 56 バイト（詰め物でブロックが 2 つになる境目）
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    // 日本語は UTF-8 のバイト列で計算する
    expect(sha256Hex('垢抜け')).toBe('9077f51bd9f9cc2d11adfa1b6a53842aca496baa0b82f7e2fbfc9809f1592dd4');
  });
});

describe('管理者コード', () => {
  const testHash = sha256Hex('test-1234');

  it('ハッシュが一致するコードだけ通す（前後の空白は無視、空は通さない）', () => {
    expect(isAdminCode('test-1234', testHash)).toBe(true);
    expect(isAdminCode('  test-1234 ', testHash)).toBe(true);
    expect(isAdminCode('test-1235', testHash)).toBe(false);
    expect(isAdminCode('', sha256Hex(''))).toBe(false);
  });

  it('本番のコードはソースに書かず、ハッシュ（64 文字の 16 進）だけを置く', () => {
    expect(ADMIN_CODE_HASH).toMatch(/^[0-9a-f]{64}$/);
    expect(isAdminCode('test-1234')).toBe(false);
  });

  it('「データ：」を 2 秒以内に 5 回タップすると入力画面を出し、数え直す', () => {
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

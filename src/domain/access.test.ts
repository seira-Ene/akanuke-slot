import { describe, expect, it } from 'vitest';
import { deviceOf, formatAccessDay, referrerHostOf, referrerLabel, totalsOf, type AccessStats } from './access';

describe('アクセスログ', () => {
  it('端末の種類：PC は desktop、iPhone・Android などは mobile', () => {
    expect(deviceOf('desktop')).toBe('desktop');
    expect(deviceOf('ios')).toBe('mobile');
    expect(deviceOf('android')).toBe('mobile');
  });

  it('どこから来たかはドメインだけ（www. は外す）。空・同じサイト・読めないものは null', () => {
    expect(referrerHostOf('https://t.co/abc?x=1', 'akanuke-slot.vercel.app')).toBe('t.co');
    expect(referrerHostOf('https://www.Google.com/search?q=秘密', 'akanuke-slot.vercel.app')).toBe('google.com');
    expect(referrerHostOf('', 'akanuke-slot.vercel.app')).toBeNull();
    expect(referrerHostOf('https://akanuke-slot.vercel.app/?a', 'akanuke-slot.vercel.app')).toBeNull();
    expect(referrerHostOf('not a url', 'akanuke-slot.vercel.app')).toBeNull();
    expect(referrerHostOf('android-app://com.example/', 'akanuke-slot.vercel.app')).toBe('com.example');
  });

  it('期間の合計：日ごとを足す。訪問した人はサーバーが重ならないように数えた数', () => {
    const stats: AccessStats = {
      days: [
        { date: '2026-12-10', visits: 3, visitors: 2, newPlayers: 1, spins: 20, lives: 0 },
        { date: '2026-12-11', visits: 4, visitors: 2, newPlayers: 0, spins: 15, lives: 1 },
      ],
      visitors: 3,
      devices: { mobile: 5, desktop: 2, app: 0 },
      referrers: [],
    };
    expect(totalsOf(stats)).toEqual({ visits: 7, visitors: 3, newPlayers: 1, spins: 35, lives: 1 });
  });

  it('表示：どこから来たかの名前と日付', () => {
    expect(referrerLabel(null)).toBe('直接（ブックマーク・アプリなど）');
    expect(referrerLabel('t.co')).toBe('X（Twitter）');
    expect(referrerLabel('example.com')).toBe('example.com');
    expect(formatAccessDay('2026-01-05')).toBe('1/5');
  });
});

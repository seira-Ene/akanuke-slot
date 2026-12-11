import { describe, expect, it } from 'vitest';
import { INSTALL_GUIDE, installActionOf, platformOf } from './install';

describe('アプリとして保存（ホーム画面・デスクトップに追加）', () => {
  it('端末を見分ける（タッチできる Mac は iPad）', () => {
    expect(platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', 5)).toBe('ios');
    expect(platformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', 5)).toBe('ios');
    expect(platformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', 0)).toBe('desktop');
    expect(platformOf('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', 5)).toBe('android');
    expect(platformOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 0)).toBe('desktop');
  });

  it('ブラウザの仕組みが使えればすぐ追加、使えなければ手順、もう追加済み・アプリで開いているならボタンを出さない', () => {
    expect(installActionOf({ standalone: false, installed: false, canPrompt: true })).toBe('prompt');
    expect(installActionOf({ standalone: false, installed: false, canPrompt: false })).toBe('guide');
    expect(installActionOf({ standalone: true, installed: false, canPrompt: true })).toBe('hidden');
    expect(installActionOf({ standalone: false, installed: true, canPrompt: false })).toBe('hidden');
  });

  it('どの端末にも、追加の手順がある', () => {
    for (const g of Object.values(INSTALL_GUIDE)) expect(g.steps.length).toBeGreaterThan(0);
    expect(INSTALL_GUIDE.ios.steps.join('')).toContain('ホーム画面に追加');
  });
});

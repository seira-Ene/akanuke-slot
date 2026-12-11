import { describe, expect, it, vi } from 'vitest';
import { createBrowserInstaller, noopInstaller, type InstallWindow } from './installer';

/** window の代わり（イベント・display-mode・端末の名乗り） */
function fakeWindow(opts: { standalone?: boolean; userAgent?: string } = {}) {
  const target = new EventTarget();
  const win: InstallWindow & { dispatchEvent: (e: Event) => boolean } = {
    addEventListener: (type, listener) => target.addEventListener(type, listener),
    dispatchEvent: (e) => target.dispatchEvent(e),
    matchMedia: () => ({ matches: opts.standalone === true }),
    navigator: { userAgent: opts.userAgent ?? 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile', maxTouchPoints: 5 },
  };
  return win;
}

/** Chrome の beforeinstallprompt の代わり */
function promptEvent(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(() => Promise.resolve());
  return { event: Object.assign(e, { prompt, userChoice: Promise.resolve({ outcome }) }), prompt };
}

describe('ブラウザのインストールの仕組み', () => {
  it('beforeinstallprompt を受け取ると、ブラウザの案内を止めて「📲」から出せるようになる。追加したら installed', async () => {
    const win = fakeWindow();
    const installer = createBrowserInstaller(win);
    expect(installer.state()).toEqual({ standalone: false, installed: false, canPrompt: false, platform: 'android' });
    const listener = vi.fn();
    installer.subscribe(listener);
    const { event, prompt } = promptEvent('accepted');
    win.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(installer.state().canPrompt).toBe(true);
    expect(listener).toHaveBeenCalled();

    expect(await installer.prompt()).toBe('accepted');
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(installer.state()).toEqual(expect.objectContaining({ canPrompt: false, installed: true }));
    // 1 回しか使えない
    expect(await installer.prompt()).toBe('unavailable');
  });

  it('断られたら installed にはならない。appinstalled でも installed になる。アプリで開いていれば standalone', async () => {
    const win = fakeWindow();
    const installer = createBrowserInstaller(win);
    win.dispatchEvent(promptEvent('dismissed').event);
    expect(await installer.prompt()).toBe('dismissed');
    expect(installer.state().installed).toBe(false);
    win.dispatchEvent(new Event('appinstalled'));
    expect(installer.state().installed).toBe(true);
    expect(createBrowserInstaller(fakeWindow({ standalone: true })).state().standalone).toBe(true);
  });

  it('テストの既定（noopInstaller）はボタンを出さない状態', async () => {
    expect(noopInstaller.state().standalone).toBe(true);
    expect(await noopInstaller.prompt()).toBe('unavailable');
  });
});

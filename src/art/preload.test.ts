import { describe, expect, it } from 'vitest';
import { preloadUrlsOf, type ArtLibrary } from '../domain/art';
import { createBrowserPreloader, type PreloadWindow } from './preload';

describe('画像の先読み', () => {
  it('その人生のヒロインの絵とロゴを、出るのが急な順（ロゴ → 胸から上・カットイン → 立ち絵）に並べる。ほかの子の絵は読まない', () => {
    const library: ArtLibrary = {
      heroines: {
        pink: { 'chara-1-baby': '/p/c1', 'bust-1-child': '/p/b1', 'cutin-jackpot': '/p/cj' },
        green: { 'chara-1-baby': '/g/c1' },
      },
      logos: { 'logo-jackpot': '/logo-j', 'logo-kakuhen': '/logo-k' },
    };
    expect(preloadUrlsOf(library, 'pink')).toEqual(['/logo-j', '/logo-k', '/p/b1', '/p/cj', '/p/c1']);
    expect(preloadUrlsOf(library, 'violet')).toEqual(['/logo-j', '/logo-k']);
  });

  it('すきま時間に読み込んで decode する。同じ画像は 1 回だけ', async () => {
    const loaded: string[] = [];
    const idle: (() => void)[] = [];
    class FakeImage {
      decoding = '';
      src = '';
      decode() {
        loaded.push(this.src);
        return Promise.resolve();
      }
    }
    const win: PreloadWindow = {
      setTimeout: () => 0,
      requestIdleCallback: (fn) => idle.push(fn),
      Image: FakeImage,
    };
    const preloader = createBrowserPreloader(win);
    preloader.preload(['/a', '/b']);
    preloader.preload(['/a', '/b', '/c']);
    expect(loaded).toEqual([]);
    for (const fn of idle) fn();
    await Promise.resolve();
    expect(loaded).toEqual(['/a', '/b', '/c']);
  });
});

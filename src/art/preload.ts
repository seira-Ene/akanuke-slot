/**
 * 画像の先読み。演出（カットイン・全画面のロゴ）が出た瞬間に絵が出るよう、その人生のヒロインの絵とロゴを、
 * 画面の邪魔をしないすきま時間に読み込んで表示できる形にしておく（decode）。同じ画像は 1 回だけ。
 * ブラウザの画像の読み込みを触るのはここだけ（テストでは偽物に差し替える）
 */
export interface ArtPreloader {
  preload(urls: readonly string[]): void;
}

/** ブラウザ版が使う window の部分 */
export interface PreloadWindow {
  setTimeout(handler: () => void, ms: number): unknown;
  requestIdleCallback?: (handler: () => void, options?: { timeout: number }) => unknown;
  readonly Image: new () => { decoding: string; src: string; decode(): Promise<void> };
}

export function createBrowserPreloader(win: PreloadWindow): ArtPreloader {
  const started = new Set<string>();
  /** 読み込んだ画像を持っておく（捨てられないように） */
  const keep: { src: string }[] = [];
  const whenIdle = (fn: () => void) => {
    if (win.requestIdleCallback) win.requestIdleCallback(fn, { timeout: 1500 });
    else win.setTimeout(fn, 200);
  };
  return {
    preload(urls) {
      const todo = urls.filter((u) => !started.has(u));
      for (const u of todo) started.add(u);
      if (todo.length === 0) return;
      whenIdle(() => {
        for (const url of todo) {
          const img = new win.Image();
          img.decoding = 'async';
          img.src = url;
          keep.push(img);
          // 読めなくても、画面に出すときに読み直す（壊れていれば絵文字になる）
          img.decode().catch(() => {});
        }
      });
    },
  };
}

/** 何もしない（テスト・既定） */
export const noopPreloader: ArtPreloader = { preload: () => {} };

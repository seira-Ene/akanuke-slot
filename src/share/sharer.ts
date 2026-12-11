/**
 * 結果のシェアに使うブラウザの機能（新しいタブ・OS の共有シート・クリップボード）。
 * 画面はこのインターフェースにだけ依存する（効果音の SoundPlayer と同じ形。テストでは偽物に差し替える）
 */
export interface Sharer {
  /** URL を新しいタブで開く（𝕏 の投稿画面・LINE で送る画面） */
  open(url: string): void;
  /** OS の共有シートが使えるか（主にスマホ） */
  canShare(): boolean;
  /** 共有シートを開く。利用者が閉じたら 'cancelled' */
  share(text: string): Promise<'shared' | 'cancelled'>;
  /** クリップボードにコピーする。できなければ例外 */
  copy(text: string): Promise<void>;
}

/** ブラウザ版 */
export function createBrowserSharer(): Sharer {
  return {
    open(url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    },
    canShare() {
      return typeof navigator.share === 'function';
    },
    async share(text) {
      try {
        await navigator.share({ text });
        return 'shared';
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
        throw e;
      }
    },
    async copy(text) {
      if (!navigator.clipboard) throw new Error('クリップボードが使えません');
      await navigator.clipboard.writeText(text);
    },
  };
}

/** 何もしない版（省略時・テスト用） */
export const noopSharer: Sharer = {
  open() {},
  canShare: () => false,
  share: () => Promise.resolve('cancelled'),
  copy: () => Promise.resolve(),
};

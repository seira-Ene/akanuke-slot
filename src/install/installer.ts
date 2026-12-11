import { platformOf, type InstallPlatform } from '../domain/install';

/** ブラウザの「インストールしますか？」の結果（unavailable：今は出せない） */
export type PromptOutcome = 'accepted' | 'dismissed' | 'unavailable';

/** いまの状態（useSyncExternalStore で読むので、変わったときだけ新しいオブジェクトにする） */
export interface InstallState {
  /** すでにアプリとして開いている（ホーム画面・デスクトップから開いた） */
  readonly standalone: boolean;
  /** この画面でインストールした */
  readonly installed: boolean;
  /** ブラウザのインストールの仕組み（beforeinstallprompt）が使える */
  readonly canPrompt: boolean;
  readonly platform: InstallPlatform;
}

/**
 * ホーム画面・デスクトップへの追加（PWA のインストール）。ブラウザの仕組みを触るのはここだけ（テストでは偽物に差し替える）。
 * prompt() はクリックの処理の中で、await より前に呼ぶ（ブラウザがユーザーの操作の中でしか出さないため）
 */
export interface Installer {
  state(): InstallState;
  prompt(): Promise<PromptOutcome>;
  subscribe(listener: () => void): () => void;
}

/** Chrome・Edge の beforeinstallprompt（標準の型にないので、使うところだけ） */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

function isPromptEvent(e: Event): e is BeforeInstallPromptEvent {
  return 'prompt' in e && typeof e.prompt === 'function' && 'userChoice' in e;
}

/** ブラウザ版が使う window の部分（テストでは偽物を渡す） */
export interface InstallWindow {
  addEventListener(type: string, listener: (e: Event) => void): void;
  matchMedia(query: string): { readonly matches: boolean };
  readonly navigator: { readonly userAgent: string; readonly maxTouchPoints: number; readonly standalone?: unknown };
}

/** ブラウザ版。早めに作って beforeinstallprompt を受け取っておく（main.tsx） */
export function createBrowserInstaller(win: InstallWindow): Installer {
  let deferred: BeforeInstallPromptEvent | null = null;
  let installed = false;
  const listeners = new Set<() => void>();
  const standalone = () =>
    win.matchMedia('(display-mode: standalone)').matches || win.navigator.standalone === true;
  const compute = (): InstallState => ({
    standalone: standalone(),
    installed,
    canPrompt: deferred !== null,
    platform: platformOf(win.navigator.userAgent, win.navigator.maxTouchPoints),
  });
  let snapshot = compute();
  const notify = () => {
    snapshot = compute();
    for (const l of listeners) l();
  };
  win.addEventListener('beforeinstallprompt', (e) => {
    if (!isPromptEvent(e)) return;
    // ブラウザが自分で出す案内は止めて、「📲」のボタンから出す
    e.preventDefault();
    deferred = e;
    notify();
  });
  win.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
  return {
    state: () => snapshot,
    async prompt() {
      const e = deferred;
      if (e === null) return 'unavailable';
      // 1 回しか使えないので、すぐ手放す
      deferred = null;
      const shown = e.prompt();
      notify();
      await shown;
      const choice = await e.userChoice;
      if (choice.outcome === 'accepted') installed = true;
      notify();
      return choice.outcome;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** 本番だけ、何も覚えないサービスワーカー（public/sw.js）を登録する（追加できる条件のため） */
export function registerServiceWorker(win: Window): void {
  if (!('serviceWorker' in win.navigator)) return;
  win.navigator.serviceWorker.register('/sw.js').catch((e: unknown) => console.warn('サービスワーカーを登録できませんでした', e));
}

/** ボタンを出さない（テスト・ギャラリーの中の画面の既定） */
export const noopInstaller: Installer = {
  state: () => NOOP_STATE,
  prompt: () => Promise.resolve('unavailable'),
  subscribe: () => () => {},
};
const NOOP_STATE: InstallState = { standalone: true, installed: false, canPrompt: false, platform: 'desktop' };

/**
 * 「📲 アプリとして保存」（ホーム画面・デスクトップに追加。PWA）。
 * Android の Chrome・PC の Chrome / Edge は、ブラウザのインストールの仕組み（beforeinstallprompt）でボタンからすぐ追加できる。
 * iPhone・iPad は外から追加する仕組みがないので「共有 → ホーム画面に追加」の手順を出す。そのほかのブラウザも追加のしかたを案内する。
 * すでにアプリとして開いているとき（standalone）はボタンを出さない
 */
export type InstallPlatform = 'ios' | 'android' | 'desktop';

/**
 * どの端末か。iPadOS の Safari は Mac と同じ名乗りをするので、タッチできる Mac は iPad とみなす
 */
export function platformOf(userAgent: string, maxTouchPoints: number): InstallPlatform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'desktop';
}

/** ボタンを押したとき：prompt＝ブラウザの「インストールしますか？」／guide＝手順を出す／hidden＝ボタンを出さない */
export type InstallAction = 'prompt' | 'guide' | 'hidden';

export function installActionOf(state: { readonly standalone: boolean; readonly installed: boolean; readonly canPrompt: boolean }): InstallAction {
  if (state.standalone || state.installed) return 'hidden';
  return state.canPrompt ? 'prompt' : 'guide';
}

/** 追加のしかたの案内（端末ごと） */
export const INSTALL_GUIDE: Readonly<Record<InstallPlatform, { readonly title: string; readonly steps: readonly string[]; readonly note: string }>> = {
  ios: {
    title: 'ホーム画面に追加する',
    steps: [
      '画面の下（iPad は上）の共有ボタン（□ から ↑ が出ている形）を押す',
      'メニューを下へ送って「ホーム画面に追加」を押す',
      '右上の「追加」を押すと、ホーム画面に垢抜けスロットのアイコンができる',
    ],
    note: 'Safari で開いているときにできます（ほかのブラウザでは、共有のメニューにないことがあります）。',
  },
  android: {
    title: 'ホーム画面に追加する',
    steps: ['右上のメニュー（⋮）を押す', '「アプリをインストール」か「ホーム画面に追加」を押す', '「インストール」（「追加」）を押す'],
    note: 'Chrome なら、このボタンからすぐ追加できることがあります。出ないときは、メニューから追加してください。',
  },
  desktop: {
    title: 'デスクトップに追加する',
    steps: [
      'Chrome・Edge：アドレスバーの右にあるインストールのボタン（画面に ↓ の形）を押す',
      'または、右上のメニュー（⋮ や …）から「アプリをインストール」（「アプリ」→「このサイトをアプリとしてインストール」）を押す',
      'Mac の Safari：メニューの「ファイル」→「Dock に追加」',
    ],
    note: 'Firefox は追加できないので、Chrome か Edge で開いてください。',
  },
};

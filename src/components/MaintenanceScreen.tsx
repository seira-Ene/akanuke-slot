interface Props {
  /** 管理者が設定した文 */
  message: string;
  /** もう一度確かめる（メンテナンスが終わっていればゲームへ） */
  onRecheck: () => void;
  /** いちばん下の文字のタップ（隠しコマンド：5 回で管理者ログイン。見た目はただの文字） */
  onSecretTap: () => void;
}

/** メンテナンス中の画面（ゲームの代わりに出す） */
export function MaintenanceScreen({ message, onRecheck, onSecretTap }: Props) {
  return (
    <main data-testid="maintenance-screen" className="flex min-h-dvh flex-col items-center bg-night-950 px-6 text-center text-ink">
      <div className="flex flex-1 flex-col items-center justify-center py-10">
        <p aria-hidden="true" className="text-6xl">
          🛠️
        </p>
        <h1 className="mt-4 text-xl font-extrabold">メンテナンス中</h1>
        <p data-testid="maintenance-message" className="mt-3 max-w-sm text-sm leading-relaxed whitespace-pre-wrap text-ink-soft">
          {message}
        </p>
        <button
          type="button"
          onClick={onRecheck}
          className="mt-6 rounded-full bg-night-800 px-5 py-2 text-sm font-bold text-ink ring-1 ring-white/15"
        >
          もう一度確かめる
        </button>
      </div>
      <footer className="pb-4 text-[10px] text-zinc-500">
        <button type="button" className="cursor-default" onClick={onSecretTap}>
          垢抜けスロット
        </button>
      </footer>
    </main>
  );
}

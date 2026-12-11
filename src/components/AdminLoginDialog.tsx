/** 入力画面の状態。busy：照合中／wrong：違う／locked：失敗が多すぎて一時ロック／unavailable：データベースにつながっていない／error：通信の失敗など */
export type AdminLoginState = 'idle' | 'busy' | 'wrong' | 'locked' | 'unavailable' | 'error';

const MESSAGE: Readonly<Partial<Record<AdminLoginState, string>>> = {
  wrong: 'パスワードが違います',
  locked: '失敗が続いたので、しばらく時間をおいてから試してください',
  unavailable: 'データベースにつながっていないため、ログインできません',
  error: 'ログインできませんでした。通信の状態を確かめて、もう一度試してください',
};

interface Props {
  state: AdminLoginState;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

/** 管理者パスワードの入力画面（隠しコマンドで出る）。照合はサーバーで行い、パスワードは端末に保存しない */
export function AdminLoginDialog({ state, onSubmit, onCancel }: Props) {
  const message = MESSAGE[state];
  const busy = state === 'busy';
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 px-4" role="presentation">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
        className="w-full max-w-xs rounded-2xl bg-night-900 p-5 text-ink shadow-xl ring-1 ring-white/15"
        onSubmit={(e) => {
          e.preventDefault();
          const value = new FormData(e.currentTarget).get('password');
          onSubmit(typeof value === 'string' ? value : '');
        }}
      >
        <h2 id="admin-login-title" className="text-center text-base font-extrabold">
          🔧 管理者ログイン
        </h2>
        <p className="mt-1 text-center text-[11px] text-ink-soft">管理画面を開くパスワードを入れてください</p>
        <label className="mt-4 block text-xs font-bold text-ink-soft" htmlFor="admin-password">
          管理者パスワード
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          disabled={busy}
          className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-center text-lg text-ink ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-pink-300"
        />
        {message !== undefined && (
          <p role="alert" className="mt-2 text-center text-xs font-bold text-rose-300">
            {message}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full bg-night-800 py-2 text-sm font-bold text-ink-soft ring-1 ring-white/15"
          >
            キャンセル
          </button>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-full bg-pink-400 py-2 text-sm font-extrabold text-night-950 disabled:opacity-60"
          >
            {busy ? '確認中…' : 'ログイン'}
          </button>
        </div>
      </form>
    </div>
  );
}

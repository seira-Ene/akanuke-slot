interface Props {
  /** 直前に入れたコードが違ったか */
  wrong: boolean;
  onSubmit: (code: string) => void;
  onCancel: () => void;
}

/** 管理者コードの入力画面（画面下の「データ：」を 5 回タップすると出る） */
export function AdminCodeDialog({ wrong, onSubmit, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 px-4" role="presentation">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-code-title"
        className="w-full max-w-xs rounded-2xl bg-night-900 p-5 text-ink shadow-xl ring-1 ring-white/15"
        onSubmit={(e) => {
          e.preventDefault();
          const value = new FormData(e.currentTarget).get('code');
          onSubmit(typeof value === 'string' ? value : '');
        }}
      >
        <h2 id="admin-code-title" className="text-center text-base font-extrabold">
          🔧 管理者コード
        </h2>
        <p className="mt-1 text-center text-[11px] text-ink-soft">メンテナンスを開くコードを入れてください</p>
        <label className="mt-4 block text-xs font-bold text-ink-soft" htmlFor="admin-code">
          コード
        </label>
        <input
          id="admin-code"
          name="code"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-center text-lg tracking-[0.3em] text-ink ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-pink-300"
        />
        {wrong && (
          <p role="alert" className="mt-2 text-center text-xs font-bold text-rose-300">
            コードが違います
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
          <button type="submit" className="flex-1 rounded-full bg-pink-400 py-2 text-sm font-extrabold text-night-950">
            開く
          </button>
        </div>
      </form>
    </div>
  );
}

interface Props {
  total: number;
  peerRank: number;
  /** A 以上のステータスの数 */
  countA: number;
  busy: boolean;
  onRestart: () => void;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 30 歳でゴールしたときのカード（くわしいリザルト画面は第 7 週） */
export function GoalCard({ total, peerRank, countA, busy, onRestart }: Props) {
  return (
    <section
      aria-label="ゴール"
      className="animate-pop rounded-2xl bg-gradient-to-br from-pink-100 via-white to-violet-100 p-4 text-center shadow-[0_6px_18px_rgba(181,140,255,0.25)]"
    >
      <p aria-hidden="true" className="text-3xl">
        🎉
      </p>
      <h2 className="text-lg font-extrabold text-plum-900">30歳、おめでとう！</h2>
      <p className="text-xs font-bold text-plum-500">垢抜け人生、ひとつの区切りを迎えました</p>
      <p data-testid="goal-summary" className="mt-1 text-xs font-bold text-plum-500">
        <span className="whitespace-nowrap">総合垢抜け値 {fmt(total)}</span> ／{' '}
        <span className="whitespace-nowrap">同世代 {fmt(peerRank)}位</span> ／{' '}
        <span className="whitespace-nowrap">A 以上 {countA} 個</span>
      </p>
      <button
        type="button"
        onClick={onRestart}
        disabled={busy}
        className="mt-3 rounded-full bg-pink-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#be185d] active:translate-y-0.5 disabled:opacity-50"
      >
        👶 もう一度人生を始める
      </button>
    </section>
  );
}

import type { LifeResult } from '../domain/result';
import type { Category } from '../domain/types';

interface Props {
  result: LifeResult;
  categories: readonly Category[];
  busy: boolean;
  onRestart: () => void;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 30 歳のゴール時の金枠リザルト（最終称号・★の評価・30 年の振り返り） */
export function ResultCard({ result, categories, busy, onRestart }: Props) {
  const top = categories.find((c) => c.id === result.top.statId);
  return (
    <section aria-label="リザルト" className="gold-frame animate-pop rounded-3xl p-[3px] shadow-[0_10px_30px_rgba(201,146,28,0.35)]">
      <div className="relative overflow-hidden rounded-[21px] border border-amber-200 bg-[radial-gradient(circle_at_50%_0%,#fff7dc,#ffffff_65%)] px-4 pt-4 pb-5 text-center">
        <span aria-hidden="true" className="absolute top-2 left-3 text-amber-400">
          ✦
        </span>
        <span aria-hidden="true" className="absolute top-2 right-3 text-amber-400">
          ✦
        </span>
        <p className="text-[10px] font-extrabold tracking-[0.3em] text-amber-600">RESULT</p>
        <p className="mt-1 text-xs font-extrabold text-plum-500">30歳の最終称号</p>
        <h2 data-testid="final-title" className="gold-text mt-1 text-[26px] leading-tight font-extrabold">
          『{result.title}』
        </h2>
        <p data-testid="stars" aria-label={`評価 ★${result.stars}`} className="mt-1 text-xl tracking-wider">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} aria-hidden="true" className={i <= result.stars ? 'text-amber-400' : 'text-zinc-200'}>
              ★
            </span>
          ))}
        </p>

        <div data-testid="life-message" className="mt-3 space-y-0.5 text-[13px] leading-relaxed font-bold text-plum-900">
          {result.message.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        <dl data-testid="result-summary" className="mt-3 grid grid-cols-3 gap-1.5 text-[11px] font-extrabold">
          <div className="rounded-xl bg-amber-50 px-1 py-1.5">
            <dt className="text-plum-500">総合垢抜け値</dt>
            <dd className="text-base text-plum-900 tabular-nums">{fmt(result.total)}</dd>
          </div>
          <div className="rounded-xl bg-amber-50 px-1 py-1.5">
            <dt className="text-plum-500">同世代順位</dt>
            <dd className="text-base text-plum-900 tabular-nums">{fmt(result.peerRank)}位</dd>
          </div>
          <div className="rounded-xl bg-amber-50 px-1 py-1.5">
            <dt className="text-plum-500">S ／ A 以上</dt>
            <dd className="text-base text-plum-900 tabular-nums">
              {result.countS} ／ {result.countA}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-xs font-bold text-plum-500">
          いちばん輝いたのは {top ? `${top.emoji} ${top.name}` : ''}（{result.top.rank}ランク）
        </p>

        <button
          type="button"
          onClick={onRestart}
          disabled={busy}
          className="mt-4 rounded-full bg-pink-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#be185d] active:translate-y-0.5 disabled:opacity-50"
        >
          👶 もう一度人生を始める
        </button>
      </div>
    </section>
  );
}

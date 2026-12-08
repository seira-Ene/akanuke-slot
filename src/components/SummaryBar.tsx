import { PEER_LABEL } from '../domain/ranking';

interface Props {
  total: number;
  peerRank: number;
  /** 直前のスピン前の値（この画面を開いてから回したときだけ。なければ差分を出さない） */
  previous: { total: number; peerRank: number } | null;
  /**
   * 演出のあとで値をまとめて更新した回の印（変わるたびに数字がぽんと弾む）。弾ませないときは null
   */
  popKey?: string | null;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 順位の桁が多いとき（100 万人中なので最大 9 文字。「1,000,000」）は、欄からはみ出さないよう文字を小さくする */
function rankSize(text: string): string {
  if (text.length <= 7) return 'text-2xl';
  if (text.length <= 10) return 'text-xl';
  return 'text-lg';
}

/** 総合垢抜け値と同世代ランキング */
export function SummaryBar({ total, peerRank, previous, popKey = null }: Props) {
  const totalDiff = previous ? total - previous.total : 0;
  const rankDiff = previous ? previous.peerRank - peerRank : 0; // 正なら順位が上がった
  const rankText = fmt(peerRank);
  const pop = popKey === null ? '' : 'animate-pop motion-reduce:animate-none';

  return (
    <section aria-label="成長のまとめ" className="grid grid-cols-2 gap-2.5">
      <div className="rounded-2xl px-3 py-2.5 text-center bg-night-900/85 ring-1 ring-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
        <p className="text-[11px] font-extrabold text-ink-soft">総合垢抜け値</p>
        <p key={popKey ?? 'still'} data-testid="total" className={`text-2xl font-extrabold text-ink tabular-nums ${pop}`}>
          {fmt(total)}
        </p>
        <p data-testid="total-diff" className="h-4 text-[11px] font-extrabold text-pink-300">
          {totalDiff > 0 ? `↑ +${fmt(totalDiff)}` : ''}
        </p>
      </div>
      <div className="rounded-2xl px-3 py-2.5 text-center bg-night-900/85 ring-1 ring-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
        <p className="text-[11px] font-extrabold text-ink-soft">同世代 {PEER_LABEL}人中</p>
        <p
          key={popKey ?? 'still'}
          data-testid="peer-rank"
          className={`flex h-8 items-center justify-center font-extrabold text-ink tabular-nums ${rankSize(rankText)} ${pop}`}
        >
          {rankText}
          <span className="text-sm">位</span>
        </p>
        <p data-testid="rank-diff" className="h-4 text-[11px] font-extrabold">
          {rankDiff > 0 && <span className="text-pink-300">↑ {fmt(rankDiff)} 位アップ</span>}
          {rankDiff < 0 && <span className="text-ink-soft">↓ {fmt(-rankDiff)} 位ダウン</span>}
        </p>
      </div>
      <p className="col-span-2 -mt-1 text-center text-[10px] text-ink-soft">※ 順位は架空の同世代と比べた目安です</p>
    </section>
  );
}

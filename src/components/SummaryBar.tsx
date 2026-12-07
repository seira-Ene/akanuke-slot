import { PEER_COUNT } from '../domain/ranking';

interface Props {
  total: number;
  peerRank: number;
  /** 直前のスピン前の値（この画面を開いてから回したときだけ。なければ差分を出さない） */
  previous: { total: number; peerRank: number } | null;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 総合垢抜け値と同世代ランキング */
export function SummaryBar({ total, peerRank, previous }: Props) {
  const totalDiff = previous ? total - previous.total : 0;
  const rankDiff = previous ? previous.peerRank - peerRank : 0; // 正なら順位が上がった

  return (
    <section aria-label="成長のまとめ" className="grid grid-cols-2 gap-2.5">
      <div className="rounded-2xl bg-white/90 px-3 py-2.5 text-center shadow-[0_4px_14px_rgba(181,140,255,0.15)]">
        <p className="text-[11px] font-extrabold text-plum-500">総合垢抜け値</p>
        <p data-testid="total" className="text-2xl font-extrabold text-plum-900 tabular-nums">
          {fmt(total)}
        </p>
        <p data-testid="total-diff" className="h-4 text-[11px] font-extrabold text-pink-500">
          {totalDiff > 0 ? `↑ +${fmt(totalDiff)}` : ''}
        </p>
      </div>
      <div className="rounded-2xl bg-white/90 px-3 py-2.5 text-center shadow-[0_4px_14px_rgba(181,140,255,0.15)]">
        <p className="text-[11px] font-extrabold text-plum-500">同世代 {fmt(PEER_COUNT)} 人中</p>
        <p data-testid="peer-rank" className="text-2xl font-extrabold text-plum-900 tabular-nums">
          {fmt(peerRank)}
          <span className="text-sm">位</span>
        </p>
        <p data-testid="rank-diff" className="h-4 text-[11px] font-extrabold">
          {rankDiff > 0 && <span className="text-pink-500">↑ {fmt(rankDiff)} 位アップ</span>}
          {rankDiff < 0 && <span className="text-plum-500">↓ {fmt(-rankDiff)} 位ダウン</span>}
        </p>
      </div>
      <p className="col-span-2 -mt-1 text-center text-[10px] text-plum-500">※ 順位は架空の同世代と比べた目安です</p>
    </section>
  );
}

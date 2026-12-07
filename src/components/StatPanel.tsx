import type { Rank } from '../domain/rank';
import type { Category, Rarity, StatGain } from '../domain/types';

export type Affinity = 'strong' | 'weak' | null;

interface Props {
  category: Category;
  value: number;
  rank: Rank;
  /** 直近のスピンでの成長（まだ回していなければ undefined） */
  gain: StatGain | undefined;
  affinity: Affinity;
  /** 回した直後なら true（成長値をアニメーション表示する） */
  fresh: boolean;
  /** 回した直後に成長値を出すまでの遅れ（ミリ秒）。停止音のタイミングに合わせる */
  revealDelayMs: number;
}

const RANK_STYLE: Record<Rank, string> = {
  G: 'text-zinc-400',
  F: 'text-slate-500',
  E: 'text-sky-500',
  D: 'text-emerald-500',
  C: 'text-lime-600',
  B: 'text-amber-500',
  A: 'text-pink-500',
  S: 'bg-gradient-to-b from-amber-300 to-pink-500 bg-clip-text text-transparent',
};

export const RARITY_LABEL: Record<Rarity, string> = { normal: 'NORMAL', gold: 'GOLD', rainbow: 'RAINBOW' };

const RARITY_STYLE: Record<Rarity, string> = {
  normal: 'bg-sky-100 text-sky-700',
  gold: 'bg-amber-100 text-amber-700 ring-1 ring-amber-300',
  rainbow: 'bg-[linear-gradient(90deg,#ff6b9a,#ffb800,#4ade80,#38bdf8,#a78bfa)] text-white shadow',
};

/** ステータス 1 マス */
export function StatPanel({ category, value, rank, gain, affinity, fresh, revealDelayMs }: Props) {
  return (
    <li
      aria-label={`${category.name}のステータス`}
      className="relative flex flex-col items-center rounded-2xl bg-white/90 px-1.5 pt-3.5 pb-2.5 shadow-[0_6px_18px_rgba(181,140,255,0.18)] ring-1 ring-pink-100"
    >
      <div className="flex w-full items-center justify-center gap-1 text-[11px] font-extrabold text-plum-500">
        <span aria-hidden="true">{category.emoji}</span>
        <span className="truncate">{category.name}</span>
      </div>

      {affinity && (
        <span
          className={`absolute -top-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] leading-none font-extrabold text-white ${
            affinity === 'strong' ? 'bg-pink-500' : 'bg-slate-400'
          }`}
        >
          {affinity === 'strong' ? '得意' : '苦手'}
        </span>
      )}

      <div className="mt-1 flex items-baseline gap-1.5">
        <span data-testid="rank" aria-label={`ランク${rank}`} className={`text-3xl leading-none font-extrabold ${RANK_STYLE[rank]}`}>
          {rank}
        </span>
        <span data-testid="value" className="text-lg font-extrabold text-plum-900 tabular-nums">
          {value}
        </span>
      </div>

      <div className="mt-1.5 h-6">
        {gain && (
          <span
            key={fresh ? 'fresh' : 'stale'}
            data-testid="gain"
            style={fresh ? { animationDelay: `${revealDelayMs}ms` } : undefined}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${RARITY_STYLE[gain.rarity]} ${
              fresh ? 'animate-pop' : 'opacity-70'
            }`}
          >
            +{gain.delta}
            <span className="text-[9px] tracking-wider">{RARITY_LABEL[gain.rarity]}</span>
          </span>
        )}
      </div>
    </li>
  );
}

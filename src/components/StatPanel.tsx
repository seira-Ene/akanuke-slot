import { formatDelta, toneOf, type GainTone } from '../domain/growth';
import type { Navi } from '../domain/presentation';
import type { Rank } from '../domain/rank';
import type { Category, Rarity, StatGain } from '../domain/types';
import { Reel } from './Reel';

export type Affinity = 'strong' | 'weak' | null;

/** マスの表示状態。rolling：リール回転中／stopped：結果を表示中 */
export type PanelMode = 'rolling' | 'stopped';

interface Props {
  category: Category;
  /** 0〜5 の並び順（リールの数字をずらすため） */
  index: number;
  value: number;
  rank: Rank;
  /** 直近のスピンでの成長（まだ回していなければ undefined） */
  gain: StatGain | undefined;
  affinity: Affinity;
  mode: PanelMode;
  /** 回した直後に止まったマスなら true（成長値をポップさせ、ゴールド・レインボーを光らせる） */
  fresh: boolean;
  /** この回でランクが上がったら true（ランク文字が跳ね、「RANK UP!」のバッジが出る） */
  rankUp: boolean;
  /** ターゲットナビ（注目！／激アツ！） */
  navi?: Navi | null;
  /** 後告知の前：見せかけのレアリティで止まっていて、成長値は「+??」で隠す */
  hidden?: boolean;
  /** 後告知で昇格した直後 */
  promoted?: boolean;
}

const NAVI_LABEL: Record<Navi, string> = { focus: '注目！', hot: '激アツ！' };
const NAVI_STYLE: Record<Navi, string> = {
  focus: 'bg-sky-500 text-white',
  hot: 'animate-sparkle bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-[0_0_10px_rgba(244,63,94,0.8)] motion-reduce:animate-none',
};

const RANK_STYLE: Record<Rank, string> = {
  G: 'text-zinc-400',
  F: 'text-slate-300',
  E: 'text-sky-400',
  D: 'text-emerald-400',
  C: 'text-lime-400',
  B: 'text-amber-400',
  A: 'text-pink-400',
  S: 'bg-gradient-to-b from-amber-200 to-pink-400 bg-clip-text text-transparent',
};

export const RARITY_LABEL: Record<Rarity, string> = { bad: 'BAD', normal: 'NORMAL', gold: 'GOLD', rainbow: 'RAINBOW' };

/** マスの色は値で決める：+0〜9 青・+10〜19 赤・+20〜29 ゴールド・+30 以上 虹（BAD は黒×紫） */
const TONE_STYLE: Record<GainTone, string> = {
  bad: 'bg-black/70 text-violet-200 ring-1 ring-violet-400/80 shadow-[0_0_10px_rgba(139,92,246,0.6)]',
  blue: 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-300/40',
  red: 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60',
  gold: 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/70',
  rainbow: 'bg-[linear-gradient(90deg,#ff6b9a,#ffb800,#4ade80,#38bdf8,#a78bfa)] text-white shadow',
};

/** ステータス 1 マス */
export function StatPanel({
  category,
  index,
  value,
  rank,
  gain,
  affinity,
  mode,
  fresh,
  rankUp,
  navi = null,
  hidden = false,
  promoted = false,
}: Props) {
  const rolling = mode === 'rolling';
  const glow = !rolling && fresh && gain ? gain.rarity : 'normal';

  return (
    <li
      aria-label={`${category.name}のステータス`}
      data-state={mode}
      data-rarity={rolling || !gain ? undefined : gain.rarity}
      data-glow={glow === 'normal' ? undefined : glow}
      data-hidden={hidden ? 'true' : undefined}
      data-promoted={promoted ? 'true' : undefined}
      className={`relative rounded-2xl ${promoted ? 'animate-promote motion-reduce:animate-none' : ''} ${glow === 'gold' ? 'animate-glow-gold motion-reduce:animate-none motion-reduce:ring-2 motion-reduce:ring-amber-300' : ''} ${glow === 'bad' ? 'ring-2 ring-violet-500/80 shadow-[0_0_14px_rgba(124,58,237,0.6)]' : ''}`}
    >
      {glow === 'rainbow' && (
        <span
          aria-hidden="true"
          className="rainbow-ring absolute -inset-[3px] animate-rainbow rounded-[19px] shadow-[0_0_18px_4px_rgba(255,140,200,0.55)] blur-[0.5px] motion-reduce:animate-none"
        />
      )}
      <div
        className={`relative flex h-full flex-col items-center rounded-2xl px-1.5 pt-3.5 pb-2.5 short:pt-2.5 short:pb-1.5 lg:pt-6 lg:pb-5 lg-short:pt-4 lg-short:pb-3 lg-tiny:pt-2.5 lg-tiny:pb-2 shadow-[0_6px_18px_rgba(0,0,0,0.4)] ring-1 ring-white/10 ${
          glow === 'gold'
            ? 'bg-gradient-to-b from-amber-400/30 to-night-900'
            : glow === 'bad'
              ? 'bg-gradient-to-b from-violet-950 via-black to-night-900'
              : 'bg-night-900'
        }`}
      >
        <div className="flex w-full items-center justify-center gap-1 text-[11px] font-extrabold text-ink-soft xl:text-xs">
          <span aria-hidden="true">{category.emoji}</span>
          <span className="truncate">{category.name}</span>
        </div>

        {affinity && (
          <span
            className={`absolute -top-2 left-1.5 rounded-full px-2 py-0.5 text-[10px] leading-none font-extrabold text-white ${
              affinity === 'strong' ? 'bg-pink-500' : 'bg-slate-500'
            }`}
          >
            {affinity === 'strong' ? '得意' : '苦手'}
          </span>
        )}

        {rankUp && (
          <span
            data-testid="rank-up"
            className="absolute -top-2.5 -right-1.5 z-10 animate-sparkle rounded-full bg-gradient-to-r from-amber-300 to-pink-400 px-1.5 py-0.5 text-[9px] leading-none font-extrabold text-white shadow-[0_0_10px_rgba(251,191,36,0.8)] motion-reduce:animate-none"
          >
            ✨RANK UP!
          </span>
        )}

        {navi && (
          <span
            data-testid="navi"
            className={`absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] leading-none font-extrabold whitespace-nowrap ${NAVI_STYLE[navi]}`}
          >
            {NAVI_LABEL[navi]}
          </span>
        )}

        {/* 主役：この回に増えた値（いちばん大きく）。回転中はリール */}
        <div className="mt-1.5 flex h-12 items-center justify-center short:mt-1 short:h-10 lg:mt-2 lg:h-20 lg-short:h-16 lg-tiny:mt-1 lg-tiny:h-12">
          {rolling ? (
            <Reel seed={index + 1} />
          ) : gain ? (
            <span
              key={fresh ? 'fresh' : 'stale'}
              data-testid="gain"
              data-tone={toneOf(gain)}
              className={`inline-flex min-w-16 flex-col items-center rounded-2xl px-2.5 pt-1 pb-0.5 leading-none font-extrabold max-w-full lg:min-w-20 lg:px-2 xl:min-w-24 xl:px-3 lg:pt-1.5 lg:pb-1 ${TONE_STYLE[toneOf(gain)]} ${
                fresh ? 'animate-pop' : 'opacity-70'
              }`}
            >
              <span className="text-[26px] tabular-nums short:text-[22px] lg:text-[32px] xl:text-[40px] lg-short:text-[32px] lg-tiny:text-[28px]">
                {hidden ? '+??' : formatDelta(gain.delta)}
              </span>
              <span className="mt-0.5 text-[9px] tracking-wider lg:text-[10px]">{RARITY_LABEL[gain.rarity]}</span>
            </span>
          ) : (
            <span aria-hidden="true" className="text-2xl font-extrabold text-white/15 lg:text-4xl">
              +0
            </span>
          )}
        </div>

        {/* 控えめなサブ表示：ランクと累計値 */}
        <div className="mt-1 flex items-baseline gap-1 short:mt-0.5 lg:mt-2 lg-short:mt-1 lg-tiny:mt-0.5">
          <span
            key={rankUp ? `up-${rank}` : rank}
            data-testid="rank"
            aria-label={`ランク${rank}`}
            className={`inline-block text-lg leading-none font-extrabold short:text-base lg:text-2xl lg-tiny:text-xl ${RANK_STYLE[rank]} ${rankUp ? 'animate-rank-up motion-reduce:animate-none' : ''}`}
          >
            {rank}
          </span>
          <span data-testid="value" className="text-sm font-bold text-ink-soft tabular-nums lg:text-base">
            {value}
          </span>
        </div>
      </div>
    </li>
  );
}

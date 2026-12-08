import { CHANCE_AURA } from '../domain/chance';
import type { ChanceLevel } from '../domain/types';

interface Props {
  level: ChanceLevel;
}

/** オーラの色（白・青・緑・赤）。画面のふちを内側から光らせる */
const AURA_STYLE: Record<ChanceLevel, string> = {
  1: 'shadow-[inset_0_0_0_2px_rgba(255,255,255,0.7),inset_0_0_44px_14px_rgba(255,255,255,0.4)]',
  2: 'shadow-[inset_0_0_0_2px_rgba(125,211,252,0.6),inset_0_0_46px_16px_rgba(56,189,248,0.55)]',
  3: 'shadow-[inset_0_0_0_2px_rgba(110,231,183,0.6),inset_0_0_48px_16px_rgba(52,211,153,0.55)]',
  4: 'shadow-[inset_0_0_0_2px_rgba(253,164,175,0.7),inset_0_0_52px_20px_rgba(244,63,94,0.6)]',
};

const TEXT_STYLE: Record<ChanceLevel, string> = {
  1: 'text-white/80',
  2: 'text-sky-300',
  3: 'text-emerald-300',
  4: 'text-rose-400',
};

/**
 * 前兆：画面のふちのオーラと「ザワ…」「キラキラ…」の文字。次の 1 回はチャンスゾーン。
 * 操作のじゃまをしないよう、タップは下に通す
 */
export function ChanceAura({ level }: Props) {
  const { color, text } = CHANCE_AURA[level];
  return (
    <div data-testid="chance-aura" data-level={level} className="pointer-events-none fixed inset-0 z-40">
      <p className="sr-only" role="status">
        前兆：{color}のオーラ。次の1回はチャンスゾーン！
      </p>
      <span aria-hidden="true" className={`absolute inset-0 animate-aura motion-reduce:animate-none ${AURA_STYLE[level]}`} />
      <span
        aria-hidden="true"
        className={`absolute top-[22%] left-2 animate-aura-text text-lg font-extrabold [writing-mode:vertical-rl] motion-reduce:animate-none ${TEXT_STYLE[level]}`}
      >
        {text}
      </span>
      <span
        aria-hidden="true"
        className={`absolute right-2 bottom-[22%] animate-aura-text text-lg font-extrabold [animation-delay:0.9s] [writing-mode:vertical-rl] motion-reduce:animate-none ${TEXT_STYLE[level]}`}
      >
        {text}
      </span>
    </div>
  );
}

/** チャンスゾーンで回しているあいだの帯（タップは下に通す） */
export function ZoneStrip({ level }: Props) {
  return (
    <div
      data-testid="zone-strip"
      data-level={level}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 animate-pop bg-gradient-to-r from-fuchsia-500 via-amber-400 to-fuchsia-500 py-1.5 text-center text-sm font-extrabold tracking-wider text-white shadow-[0_0_18px_rgba(217,70,239,0.6)] motion-reduce:animate-none"
    >
      🌀 チャンスゾーン突入！（{CHANCE_AURA[level].color}のオーラ）
    </div>
  );
}

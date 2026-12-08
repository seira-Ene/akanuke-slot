import { MONSTER_INTRO } from '../domain/heroine';

/**
 * 隠しルート「モンスター娘」が始まったときの全画面（タップで閉じる）。
 * 人生を始めた直後（0 歳）だけ出す。紫の霧とコウモリが舞う
 */
export function MonsterIntroOverlay({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      data-testid="monster-intro"
      onClick={onClose}
      aria-label={`${MONSTER_INTRO.title} ${MONSTER_INTRO.message}（タップで閉じる）`}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden"
    >
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-night-950/95 via-violet-950/95 to-fuchsia-950/95" />
      <span aria-hidden="true" className="cutin-lines absolute -inset-1/2 animate-cutin-lines opacity-40 motion-reduce:animate-none" />
      <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-fuchsia-300 motion-reduce:hidden" />
      <span aria-hidden="true" className="absolute top-[18%] left-[12%] animate-bat text-3xl motion-reduce:animate-none">
        🦇
      </span>
      <span
        aria-hidden="true"
        className="absolute top-[28%] right-[14%] animate-bat text-2xl [animation-delay:0.4s] motion-reduce:animate-none"
      >
        🦇
      </span>
      <span
        aria-hidden="true"
        className="absolute bottom-[22%] left-[20%] animate-bat text-2xl [animation-delay:0.8s] motion-reduce:animate-none"
      >
        🦇
      </span>
      <span className="relative flex animate-pop flex-col items-center gap-3 px-6 text-center">
        <span className="text-[28px] leading-tight font-extrabold text-white [text-shadow:0_3px_0_#7e22ce,0_0_18px_rgba(232,121,249,0.95)]">
          {MONSTER_INTRO.title}
        </span>
        <span className="rounded-full bg-white/90 px-4 py-1.5 text-base font-extrabold text-violet-800 shadow">
          {MONSTER_INTRO.message}
        </span>
        <span className="mt-2 text-xs font-bold text-fuchsia-200/80">タップしてはじめる</span>
      </span>
    </button>
  );
}

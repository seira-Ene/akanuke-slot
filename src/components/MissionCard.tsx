interface Props {
  /** ミッションの説明（missionText） */
  text: string;
  /** 残りのスピン数 */
  turnsLeft: number;
  /** 途中経過（レインボーの数・総合値の伸び。なければ null） */
  progress: string | null;
}

/** 進行中の特別ミッション */
export function MissionCard({ text, turnsLeft, progress }: Props) {
  return (
    <section
      aria-label="特別ミッション"
      data-testid="mission-card"
      className="rounded-2xl bg-gradient-to-r from-violet-400 via-pink-400 to-amber-300 p-[2px] shadow-[0_4px_14px_rgba(167,139,250,0.3)]"
    >
      <div className="flex items-center gap-2 rounded-[14px] bg-night-900 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold tracking-wider text-violet-300">✨ 特別ミッション</p>
          <p className="text-sm leading-snug font-extrabold text-ink">{text}</p>
          {progress && (
            <p data-testid="mission-progress" className="text-xs font-extrabold text-pink-300">
              {progress}
            </p>
          )}
        </div>
        <p className="shrink-0 rounded-xl bg-violet-500/20 px-2 py-1 text-center text-[11px] font-extrabold text-violet-200">
          残り
          <span data-testid="mission-turns" className="block text-xl leading-none">
            {turnsLeft}
          </span>
          回
        </p>
      </div>
    </section>
  );
}

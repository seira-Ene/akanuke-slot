import type { Buildup } from '../domain/buildup';

interface Props {
  buildup: Buildup;
  /** 浮かび上がるロゴの画像（なければ文字のロゴ） */
  logoUrl: string | null;
  /** タップで閉じる（演出スキップ） */
  onSkip: () => void;
}

const LOGO_TEXT = { jackpot: 'JACKPOT!!', goal: '30th GOAL!!' } as const;

/** 溜めのあとに浮かび上がるもの（ロゴ・文字）。ガセ・PREMIUM の前は何も出さない */
function Reveal({ buildup, logoUrl, className }: { buildup: Buildup; logoUrl: string | null; className: string }) {
  const r = buildup.reveal;
  if (r === null) return null;
  if ('logo' in r) {
    return (
      <span data-testid="buildup-reveal" className={className}>
        {logoUrl !== null ? (
          <img
            src={logoUrl}
            alt={LOGO_TEXT[r.logo]}
            className="mx-auto h-auto w-[80vw] max-w-96 drop-shadow-[0_0_22px_rgba(255,255,255,0.85)]"
          />
        ) : (
          <span className="block text-[40px] leading-none font-extrabold tracking-wider text-amber-200 [text-shadow:0_3px_0_#be185d,0_0_20px_rgba(255,255,255,0.95)]">
            {LOGO_TEXT[r.logo]}
          </span>
        )}
      </span>
    );
  }
  return (
    <span data-testid="buildup-reveal" className={`${className} text-center`}>
      <span className="block text-[34px] leading-tight font-extrabold text-white [text-shadow:0_3px_0_#c2410c,0_0_20px_rgba(251,146,60,0.95)]">
        {r.title}
      </span>
      <span className="mt-2 inline-block rounded-full bg-white/90 px-4 py-1 text-sm font-extrabold text-orange-700 shadow">{r.sub}</span>
    </span>
  );
}

/**
 * 溜め（予兆）の演出。
 * - 「これは…？」：画面の下のほうに文字だけ（画面は止めない・タップは下に通す）
 * - 暗転：真っ暗とスポットライト → 光ってロゴ（ガセは「……」のまま明るく戻る）
 * - カーテン：左右から閉まる → ロゴ・文字が浮かぶ → 開く
 * 暗転・カーテンはタップで閉じる（演出スキップ）
 */
export function BuildupOverlay({ buildup, logoUrl, onSkip }: Props) {
  if (buildup.kind === 'kore') {
    return (
      <p
        data-testid="buildup"
        data-kind="kore"
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[24%] z-40 flex animate-kore justify-center px-4 motion-reduce:animate-none"
      >
        <span className="rounded-2xl bg-black/65 px-6 py-2.5 text-[26px] font-extrabold tracking-widest text-white ring-1 ring-fuchsia-300/50 [text-shadow:0_0_14px_rgba(232,121,249,0.95)]">
          {buildup.text}
        </span>
      </p>
    );
  }
  if (buildup.kind === 'blackout') {
    return (
      <button
        type="button"
        data-testid="buildup"
        data-kind="blackout"
        onClick={onSkip}
        aria-label="暗転演出（タップで閉じる）"
        className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center overflow-hidden"
      >
        <span aria-hidden="true" className="blackout-spot absolute inset-0 animate-blackout motion-reduce:animate-none" />
        <span
          aria-hidden="true"
          className="absolute text-4xl font-extrabold tracking-[0.4em] text-white/80 animate-blackout-dots motion-reduce:animate-none"
        >
          {buildup.text}
        </span>
        {buildup.reveal !== null && (
          <span aria-hidden="true" className="absolute inset-0 animate-blackout-flash bg-white motion-reduce:hidden" />
        )}
        <Reveal buildup={buildup} logoUrl={logoUrl} className="relative animate-blackout-reveal motion-reduce:animate-none" />
      </button>
    );
  }
  return (
    <button
      type="button"
      data-testid="buildup"
      data-kind="curtain"
      onClick={onSkip}
      aria-label="カーテン演出（タップで閉じる）"
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden"
    >
      <span
        aria-hidden="true"
        className="curtain-panel absolute inset-y-0 left-0 w-1/2 animate-curtain-left border-r-4 border-amber-300 shadow-[8px_0_24px_rgba(0,0,0,0.6)] motion-reduce:hidden"
      />
      <span
        aria-hidden="true"
        className="curtain-panel absolute inset-y-0 right-0 w-1/2 animate-curtain-right border-l-4 border-amber-300 shadow-[-8px_0_24px_rgba(0,0,0,0.6)] motion-reduce:hidden"
      />
      <span className="relative mb-3 animate-curtain-reveal text-base font-extrabold tracking-widest text-amber-100 [text-shadow:0_0_10px_rgba(0,0,0,0.9)] motion-reduce:animate-none">
        {buildup.text}
      </span>
      <Reveal buildup={buildup} logoUrl={logoUrl} className="relative animate-curtain-reveal motion-reduce:animate-none" />
    </button>
  );
}

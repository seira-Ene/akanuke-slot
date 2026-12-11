import { TIME_SLIP_REVEAL } from '../domain/timeslip';
import type { TimeSlip } from '../domain/types';

/**
 * タイムスリップのカットイン：時空の渦が逆回りして、「⏳ TIME SLIP!! 6年前の24歳へ!!」（虹は「🌈 MIRACLE TIME SLIP!!」）。
 * 後ろでは年齢が戻っている（ステータスはそのまま）。タップで閉じる
 */
export function TimeSlipOverlay({ slip, onSkip, logoUrl = null }: { slip: TimeSlip; onSkip: () => void; logoUrl?: string | null }) {
  const r = TIME_SLIP_REVEAL[slip];
  const rainbow = slip === 'rainbow';
  return (
    <button
      type="button"
      data-testid="time-slip"
      data-slip={slip}
      onClick={onSkip}
      aria-label={`${r.title} ${r.sub}（タップで閉じる）`}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden ${
        rainbow ? 'bg-indigo-950/85' : 'bg-amber-950/80'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute size-[120vmax] animate-slip-swirl rounded-full motion-reduce:hidden ${rainbow ? 'slip-swirl-rainbow' : 'slip-swirl-gold'}`}
      />
      <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-white motion-reduce:hidden" />
      <span className="relative flex animate-slip-text flex-col items-center px-4 text-center motion-reduce:animate-none">
        {logoUrl !== null && (
          <>
            {rainbow && <span className="step-text-rainbow text-xl font-extrabold tracking-[0.3em] italic">MIRACLE</span>}
            <img
              src={logoUrl}
              alt={r.title}
              data-testid="time-slip-logo"
              className="block h-auto w-[86vw] max-w-[26rem] drop-shadow-[0_0_18px_rgba(255,255,255,0.7)]"
            />
          </>
        )}
        <span
          hidden={logoUrl !== null}
          className={`text-[40px] leading-tight font-extrabold italic short:text-[32px] ${
            rainbow
              ? 'step-text-rainbow'
              : 'text-amber-100 [text-shadow:0_0_6px_#fff,0_0_18px_#f59e0b,0_0_32px_#b45309]'
          }`}
        >
          {r.title}
        </span>
        <span
          className={`mt-3 rounded-2xl px-5 py-2 text-2xl font-extrabold text-white ring-2 ${
            rainbow ? 'bg-black/60 ring-fuchsia-300/80' : 'bg-black/55 ring-amber-300/80'
          }`}
        >
          {r.sub}
        </span>
        <span className="mt-2 text-sm font-extrabold text-white/90">いまの垢抜けをそのまま引き継いで、もう一度 30 歳へ！</span>
      </span>
    </button>
  );
}

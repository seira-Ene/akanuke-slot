import { GRADUATION_TURN, SEASON_EMOJI, SPINS_PER_SEASON, toPeriod } from '../domain/calendar';

interface Props {
  turn: number;
}

const MILESTONES = ['1年', '2年', '3年', '4年', '社会人'] as const;

/** 現在の時期（例：1年目 春）と、卒業までの進行バー */
export function PeriodHeader({ turn }: Props) {
  const p = toPeriod(turn);
  const steps = Array.from({ length: SPINS_PER_SEASON }, (_, i) => i < p.step);

  return (
    <section aria-label="時期" className="rounded-2xl bg-white/80 px-4 pt-3 pb-2.5 shadow-[0_4px_14px_rgba(181,140,255,0.15)]">
      <div className="flex items-center justify-between">
        <p data-testid="period" className="text-lg font-extrabold text-plum-900">
          <span aria-hidden="true">{SEASON_EMOJI[p.season]} </span>
          {p.label}
        </p>
        <p className="flex items-center gap-1 text-[11px] font-bold text-plum-500" aria-label={`この季節の ${p.step} 回目`}>
          {steps.map((on, i) => (
            <span key={i} aria-hidden="true" className={`size-2 rounded-full ${on ? 'bg-pink-500' : 'bg-pink-100'}`} />
          ))}
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="卒業までの進み具合"
        aria-valuemin={0}
        aria-valuemax={GRADUATION_TURN}
        aria-valuenow={Math.min(turn, GRADUATION_TURN)}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-pink-100"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-pink-400 via-pink-500 to-violet-400 transition-[width] duration-500"
          style={{ width: `${p.progress * 100}%` }}
        />
      </div>
      <ol aria-hidden="true" className="mt-1 flex justify-between text-[10px] font-bold text-plum-500">
        {MILESTONES.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ol>
    </section>
  );
}

import { GRADUATION_TURN, SCHOOL_YEARS, toPeriod } from '../domain/calendar';

interface Props {
  turn: number;
  cycle: number;
}

/** 今が何年目か（または卒業）と、1 回ごとに 1 マス進む 4 段階の進行バー */
export function PeriodHeader({ turn, cycle }: Props) {
  const p = toPeriod(turn);
  const years = Array.from({ length: SCHOOL_YEARS }, (_, i) => i + 1);

  return (
    <section aria-label="時期" className="rounded-2xl bg-white/80 px-4 pt-3 pb-2.5 shadow-[0_4px_14px_rgba(181,140,255,0.15)]">
      <div className="flex items-center justify-between">
        <p data-testid="period" className="text-lg font-extrabold text-plum-900">
          <span aria-hidden="true">{p.graduated ? '🎓' : '🌸'} </span>
          {p.label}
        </p>
        {cycle > 0 && <p className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-extrabold text-violet-500">{cycle + 1}周目</p>}
      </div>

      <div
        role="progressbar"
        aria-label="卒業までの進み具合"
        aria-valuemin={0}
        aria-valuemax={GRADUATION_TURN}
        aria-valuenow={Math.min(turn, GRADUATION_TURN)}
        className="mt-2 grid grid-cols-4 gap-1.5"
      >
        {years.map((y) => {
          const done = y <= turn;
          const current = !p.graduated && y === p.year;
          return (
            <div
              key={y}
              className={`h-2.5 rounded-full transition-colors duration-500 ${
                done ? 'bg-gradient-to-r from-pink-400 to-violet-400' : current ? 'bg-pink-200' : 'bg-pink-100'
              }`}
            />
          );
        })}
      </div>
      <ol aria-hidden="true" className="mt-1 grid grid-cols-4 text-center text-[10px] font-bold text-plum-500">
        {years.map((y) => (
          <li key={y} className={!p.graduated && y === p.year ? 'text-pink-500' : ''}>
            {y}年
          </li>
        ))}
      </ol>
    </section>
  );
}

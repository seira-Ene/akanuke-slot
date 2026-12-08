import { GOAL_AGE, GOAL_TURN, MILESTONE_AGES, toPeriod, YEARS_PER_SPIN } from '../domain/life';

interface Props {
  turn: number;
  cycle: number;
  /** ライフステージの節目（デビュー）を迎えた直後なら true（進行バーが光る） */
  flash?: boolean;
}

/** 今の年齢とライフステージ（例：6歳（小学生））と、0〜30 歳の 15 段階の進行バー（年代の節目に目盛り） */
export function PeriodHeader({ turn, cycle, flash = false }: Props) {
  const p = toPeriod(turn);
  const segments = Array.from({ length: GOAL_TURN }, (_, i) => i);

  return (
    <section aria-label="年齢" className="rounded-2xl px-4 pt-3 pb-2.5 bg-night-900/85 ring-1 ring-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
      <div className="flex items-center justify-between">
        <p data-testid="period" className="text-lg font-extrabold text-ink">
          <span aria-hidden="true">{p.emoji} </span>
          {p.label}
        </p>
        {cycle > 0 && <p className="rounded-full bg-violet-500/25 px-2 py-0.5 text-[11px] font-extrabold text-violet-200">{cycle + 1}周目</p>}
      </div>

      <div
        role="progressbar"
        aria-label="30歳までの進み具合"
        aria-valuemin={0}
        aria-valuemax={GOAL_TURN}
        aria-valuenow={Math.min(turn, GOAL_TURN)}
        aria-valuetext={`${p.age}歳`}
        data-flash={flash ? 'true' : undefined}
        className={`mt-2 flex gap-[3px] rounded-full ${flash ? 'animate-milestone motion-reduce:animate-none motion-reduce:ring-2 motion-reduce:ring-pink-300' : ''}`}
      >
        {segments.map((i) => {
          const done = i < turn;
          const current = !p.goal && i === turn;
          return (
            <div
              key={i}
              className={`h-2.5 flex-1 transition-colors duration-500 first:rounded-l-full last:rounded-r-full ${
                done
                  ? flash
                    ? 'bg-gradient-to-r from-amber-300 via-pink-400 to-violet-400'
                    : 'bg-gradient-to-r from-pink-400 to-violet-400'
                  : current
                    ? 'bg-pink-300/45'
                    : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>
      <ol aria-hidden="true" className="relative mt-1 h-3.5 text-[10px] font-bold text-ink-soft">
        {MILESTONE_AGES.map((age) => {
          const left = (age / GOAL_AGE) * 100;
          const align = age === 0 ? 'translate-x-0' : age === GOAL_AGE ? '-translate-x-full' : '-translate-x-1/2';
          const reached = p.age >= age && age > 0;
          return (
            <li key={age} className={`absolute whitespace-nowrap ${align} ${reached ? 'text-pink-300' : ''}`} style={{ left: `${left}%` }}>
              {age}歳
            </li>
          );
        })}
      </ol>
      <p className="sr-only">{`1 回で ${YEARS_PER_SPIN} 歳進みます`}</p>
    </section>
  );
}

interface Props {
  /** 先告知（レインボー確定）で光る */
  lit: boolean;
}

/** タイトル横のハートランプ。ふだんは消えていて、先告知の回だけ「キュイン！✨」と七色に光る */
export function HeartLamp({ lit }: Props) {
  return (
    <span className="relative inline-flex items-center">
      <span
        data-testid="heart-lamp"
        data-lit={lit ? 'true' : undefined}
        role="img"
        aria-label={lit ? 'ハートランプ点灯：レインボー確定' : 'ハートランプ'}
        className={`text-2xl leading-none ${lit ? 'animate-lamp text-pink-500 motion-reduce:animate-none' : 'text-pink-300/25'}`}
      >
        ♥
      </span>
      {lit && (
        <span
          aria-hidden="true"
          className="absolute top-full left-1/2 mt-0.5 -translate-x-1/2 animate-pop rounded-full bg-gradient-to-r from-pink-400 via-amber-300 to-violet-400 px-1.5 text-[10px] font-extrabold whitespace-nowrap text-white shadow"
        >
          キュイン！✨
        </span>
      )}
    </span>
  );
}

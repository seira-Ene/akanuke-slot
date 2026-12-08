import { useEffect, useState } from 'react';

interface Props {
  /** 数字の並びを変えるための値（マスごとに違う値） */
  seed: number;
}

/** 回転中のリール：「+??」の数字が高速で切り替わる */
export function Reel({ seed }: Props) {
  const [n, setN] = useState(() => (seed * 17) % 90);
  useEffect(() => {
    const id = setInterval(() => setN((v) => (v * 37 + 11) % 90), 55);
    return () => clearInterval(id);
  }, []);

  return (
    <span
      data-testid="reel"
      aria-label="回転中"
      className="inline-flex h-10 w-16 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-violet-500/70 to-fuchsia-600/70 text-xl ring-1 ring-white/20 font-extrabold text-white short:h-9 short:text-lg lg:h-16 lg:w-24 lg:text-3xl lg-short:h-14 lg-tiny:h-10 lg-tiny:text-2xl"
    >
      <span aria-hidden="true" className="animate-reel tabular-nums motion-reduce:animate-none">
        +{n + 10}
      </span>
    </span>
  );
}

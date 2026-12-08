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
      className="inline-flex h-6 w-14 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-plum-900/80 to-plum-500/80 text-xs font-extrabold text-white"
    >
      <span aria-hidden="true" className="animate-reel tabular-nums motion-reduce:animate-none">
        +{n + 10}
      </span>
    </span>
  );
}

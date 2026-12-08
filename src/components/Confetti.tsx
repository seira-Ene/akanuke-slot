import { useMemo, type CSSProperties } from 'react';
import { confettiPieces } from '../effects/confetti';

interface Props {
  /** スピンごとに変える（同じシードなら同じ配置） */
  seed: number;
}

const COUNT = 56;

/** 画面全体に舞う紙吹雪（レインボーの回・カットインの回） */
export function Confetti({ seed }: Props) {
  const pieces = useMemo(() => confettiPieces(seed, COUNT), [seed]);
  return (
    <div data-testid="confetti" aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {pieces.map((p, i) => {
        const style: CSSProperties & Record<'--drift' | '--rot', string> = {
          left: `${p.left}%`,
          width: `${p.size}px`,
          height: `${p.size * 0.45}px`,
          background: p.color,
          animationDelay: `${p.delay}s`,
          animationDuration: `${p.duration}s`,
          '--drift': `${p.drift}px`,
          '--rot': `${p.rotate}deg`,
        };
        return <span key={i} className="confetti-piece" style={style} />;
      })}
    </div>
  );
}

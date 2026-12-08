/** 紙吹雪の 1 枚 */
export interface ConfettiPiece {
  /** 横の位置（%） */
  readonly left: number;
  /** 落ち始めるまで（秒） */
  readonly delay: number;
  /** 落ちきるまで（秒） */
  readonly duration: number;
  /** 落ちる間に横へずれる量（px） */
  readonly drift: number;
  readonly rotate: number;
  readonly color: string;
  /** 幅（px） */
  readonly size: number;
}

export const CONFETTI_COLORS = ['#ff6b9a', '#ffb800', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6', '#fde047'] as const;

/**
 * 紙吹雪の配置をシード値から決める（同じシードなら同じ配置）。
 * 描画中に Math.random を使わないためと、テストで固定するため。
 */
export function confettiPieces(seed: number, count: number): ConfettiPiece[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    left: rand() * 100,
    delay: rand() * 0.5,
    duration: 1.4 + rand() * 0.9,
    drift: (rand() - 0.5) * 120,
    rotate: rand() * 720 - 360,
    color: CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)] ?? '#ff6b9a',
    size: 6 + rand() * 6,
  }));
}

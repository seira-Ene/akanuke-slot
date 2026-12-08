import { stopTime } from '../audio/schedule';

/**
 * 演出の時間割り（保存が終わった時点からの秒）。画面はこれに従ってタイマーで状態を進める。
 * - full：停止音と同じ時刻に左から 1 マスずつ止まり、最後のマスのあとにお祝い
 * - instant：待たずにすぐ結果とお祝いを出す（自動テスト・「視差効果を減らす」設定の利用者）
 */
export type AnimationMode = 'full' | 'instant';

/** 最後のマスが止まってから、お祝い（カットイン等）を出すまで */
export const CELEBRATE_LEAD = 0.12;
export const SHAKE_DURATION = 0.5;
export const CUT_IN_DURATION = 1.2;
/** 紙吹雪と進行バーの光 */
export const CONFETTI_DURATION = 2.4;

export interface Timeline {
  /** i 番目のマスが止まる時刻 */
  readonly stops: readonly number[];
  readonly celebrate: number;
  readonly shakeEnd: number;
  readonly cutInEnd: number;
  readonly confettiEnd: number;
}

export function revealTimeline(panels: number, delay: number, mode: AnimationMode): Timeline {
  const stops = Array.from({ length: panels }, (_, i) => (mode === 'full' ? stopTime(i, delay) : 0));
  const last = stops.at(-1) ?? 0;
  const celebrate = mode === 'full' ? last + CELEBRATE_LEAD : 0;
  return {
    stops,
    celebrate,
    shakeEnd: celebrate + SHAKE_DURATION,
    cutInEnd: celebrate + CUT_IN_DURATION,
    confettiEnd: celebrate + CONFETTI_DURATION,
  };
}

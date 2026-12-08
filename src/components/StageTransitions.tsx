import type { Art } from '../domain/art';
import { STAGES, stageLabel, type StageId } from '../domain/stage';
import { ArtImage } from './ArtImage';

interface SkipProps {
  /** タップで残りの演出を飛ばす */
  onSkip: () => void;
}

/** シャッター：上下から閉じて「✨ 垢抜けチャンスステージ ✨」の文字 → 開くとチャンスステージ（0.8 秒） */
export function ShutterTransition({ onSkip }: SkipProps) {
  return (
    <button
      type="button"
      data-testid="shutter"
      onClick={onSkip}
      aria-label={`ステージ移行：${stageLabel('chance')}（タップで演出スキップ）`}
      className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
    >
      <span
        aria-hidden="true"
        className="shutter-panel absolute inset-x-0 top-0 h-1/2 animate-shutter-top border-b-4 border-amber-300 motion-reduce:hidden"
      />
      <span
        aria-hidden="true"
        className="shutter-panel absolute inset-x-0 bottom-0 h-1/2 animate-shutter-bottom border-t-4 border-amber-300 motion-reduce:hidden"
      />
      <span className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 animate-shutter-text justify-center px-3 motion-reduce:animate-none">
        <span className="rounded-full bg-night-950/90 px-4 py-2 text-lg font-extrabold whitespace-nowrap text-amber-100 ring-2 ring-amber-300 shadow-[0_0_24px_rgba(236,72,153,0.8)] [text-shadow:0_0_12px_rgba(255,0,170,0.9)]">
          {stageLabel('chance')}
        </span>
      </span>
    </button>
  );
}

/** 光のカーテン：縦の光の帯が横切り、新しいステージの名前（1.2 秒）。年代の節目に出す */
export function CurtainTransition({ stage, art, onSkip }: SkipProps & { stage: StageId; art: Art }) {
  const s = STAGES[stage];
  return (
    <button
      type="button"
      data-testid="curtain"
      data-stage={stage}
      onClick={onSkip}
      aria-label={`ステージ移行：${stageLabel(stage)}（タップで演出スキップ）`}
      className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
    >
      <span aria-hidden="true" className="absolute inset-0 animate-curtain-dim bg-night-950/70 motion-reduce:hidden" />
      <span
        aria-hidden="true"
        className="curtain-light absolute inset-y-0 -left-full w-[200%] animate-curtain-sweep motion-reduce:hidden"
      />
      <span className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 animate-curtain-text flex-col items-center gap-2 px-4 text-center motion-reduce:animate-none">
        <ArtImage
          art={art}
          imageClassName="h-56 max-h-[45vh] w-auto object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.7)]"
          emojiClassName="flex h-24 w-24 items-center justify-center rounded-full bg-white/15 text-6xl ring-2 ring-white/60 shadow-[0_0_30px_rgba(255,255,255,0.6)]"
        />
        <span className="text-xs font-extrabold tracking-[0.3em] text-white/80">NEW STAGE</span>
        <span className="text-2xl font-extrabold text-white [text-shadow:0_0_16px_rgba(255,255,255,0.9),0_2px_0_#7c3aed]">{s.name}</span>
      </span>
    </button>
  );
}

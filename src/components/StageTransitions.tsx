import type { Art } from '../domain/art';
import { stageLabel, type StageId } from '../domain/stage';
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

/**
 * 節目のデビュー帯：上から帯が降りてきて、新しいステージの名前と立ち絵（1.4 秒）。
 * 画面全体は切り替えない（タップは下に通すので、この間も次を回せる）。背景は帯が出ると同時にふわっと変わる
 */
export function DebutBanner({ stage, title, art }: { stage: StageId; title: string; art: Art }) {
  return (
    <div
      role="status"
      data-testid="debut-band"
      data-stage={stage}
      className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-3 animate-debut-band motion-reduce:animate-none"
    >
      <div className="flex max-w-md items-center gap-3 rounded-2xl bg-night-950/85 py-2 pr-5 pl-2 ring-2 ring-amber-200/70 shadow-[0_0_28px_rgba(253,230,138,0.55)]">
        <ArtImage
          art={art}
          imageClassName="h-16 w-auto object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.6)]"
          bustClassName="h-14 w-14 shrink-0 rounded-full bg-white/10 ring-2 ring-amber-200/70"
          emojiClassName="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-3xl ring-1 ring-white/50"
        />
        <span className="flex flex-col text-left">
          <span className="text-[10px] font-extrabold tracking-[0.3em] text-amber-200/90">NEW STAGE</span>
          <span className="text-lg leading-tight font-extrabold text-white [text-shadow:0_0_12px_rgba(255,255,255,0.8)]">{title}</span>
          <span className="text-xs font-extrabold text-amber-100">{stageLabel(stage)}へ</span>
        </span>
      </div>
    </div>
  );
}

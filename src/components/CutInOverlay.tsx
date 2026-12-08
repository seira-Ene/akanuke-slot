import type { Art } from '../domain/art';
import type { CutIn, CutInKind } from '../domain/effects';
import { ArtImage } from './ArtImage';

interface Props {
  cutIn: CutIn;
  /** カットインの画像（なければ文字だけのカットイン） */
  art: Art;
  /** 見出しの文字の代わりに出すロゴ（JACKPOT・30th GOAL。なければ文字） */
  logo?: string | null;
  /** タップで閉じる（演出スキップ） */
  onSkip: () => void;
}

const BAND: Record<CutInKind, string> = {
  goal: 'bg-gradient-to-r from-amber-400 via-pink-500 to-violet-500',
  rankS: 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500',
  rainbow: 'rainbow-ring',
  bigGain: 'bg-gradient-to-r from-orange-500 via-rose-500 to-fuchsia-500',
};

/** 画面中央のカットイン：白いフラッシュ → 集中線 → 斜めの帯とキメ台詞（約 1.2 秒） */
export function CutInOverlay({ cutIn, art, logo = null, onSkip }: Props) {
  return (
    <button
      type="button"
      data-testid="cut-in"
      data-kind={cutIn.kind}
      onClick={onSkip}
      aria-label={`カットイン：${cutIn.title} ${cutIn.line}（タップで閉じる）`}
      className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
    >
      <span aria-hidden="true" className="absolute inset-0 bg-plum-900/35" />
      <span aria-hidden="true" className="cutin-lines absolute -inset-1/2 animate-cutin-lines motion-reduce:animate-none" />
      <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-white motion-reduce:hidden" />
      <ArtImage
        art={art}
        decorative
        imageClassName="absolute inset-x-0 bottom-[46%] mx-auto h-[42vh] max-h-96 w-auto animate-cutin-chara object-contain drop-shadow-[0_0_20px_rgba(255,255,255,0.8)] motion-reduce:animate-none"
        bustClassName="absolute inset-x-0 bottom-[46%] mx-auto h-[min(32vh,18rem)] w-[min(32vh,18rem)] [mask-image:linear-gradient(to_bottom,black_78%,transparent)] animate-cutin-chara drop-shadow-[0_0_20px_rgba(255,255,255,0.8)] motion-reduce:animate-none"
        emojiClassName={null}
      />
      <span
        aria-hidden="true"
        className={`absolute top-1/2 -right-[10%] -left-[10%] animate-cutin-band py-9 shadow-[0_0_40px_rgba(255,255,255,0.85)] motion-reduce:animate-none ${BAND[cutIn.kind]}`}
      />
      <span className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 animate-cutin-text flex-col items-center gap-1 px-4 text-center motion-reduce:animate-none">
        {logo !== null ? (
          <img
            src={logo}
            alt=""
            data-testid="cutin-logo"
            className="-my-6 h-auto w-[78%] max-w-80 drop-shadow-[0_0_14px_rgba(255,255,255,0.7)]"
          />
        ) : (
          <span className="text-[26px] leading-tight font-extrabold text-white [text-shadow:0_2px_0_#be185d,0_0_14px_rgba(255,255,255,0.9)]">
            {cutIn.title}
          </span>
        )}
        <span className="rounded-full bg-white/90 px-3 py-1 text-sm font-extrabold text-plum-900 shadow">{cutIn.line}</span>
      </span>
    </button>
  );
}

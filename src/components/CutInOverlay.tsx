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

/**
 * 画面中央のカットイン：白いフラッシュ → 集中線 → 絵と、斜めの帯・ロゴ・キメ台詞（約 2.6 秒）。
 * 絵 → ロゴと台詞の順に縦に並べる（画面の大きさにかかわらず、ロゴが絵にかぶらない）
 */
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
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-4">
        <ArtImage
          art={art}
          decorative
          imageClassName="h-[min(34vh,19rem)] w-auto max-w-full shrink-0 animate-cutin-chara object-contain drop-shadow-[0_0_20px_rgba(255,255,255,0.8)] motion-reduce:animate-none"
          bustClassName="h-[min(30vh,17rem)] w-[min(30vh,17rem)] shrink-0 [mask-image:linear-gradient(to_bottom,black_80%,transparent)] animate-cutin-chara drop-shadow-[0_0_20px_rgba(255,255,255,0.8)] motion-reduce:animate-none"
          emojiClassName={null}
        />
        <span data-testid="cutin-text" className="relative flex w-full flex-col items-center">
          <span
            aria-hidden="true"
            className={`absolute top-1/2 -right-[15%] -left-[15%] animate-cutin-band py-9 shadow-[0_0_40px_rgba(255,255,255,0.85)] motion-reduce:animate-none ${BAND[cutIn.kind]}`}
          />
          <span className="relative flex animate-cutin-text flex-col items-center gap-1 text-center motion-reduce:animate-none">
            {logo !== null ? (
              <img
                src={logo}
                alt=""
                data-testid="cutin-logo"
                className="h-auto w-[min(78vw,20rem)] drop-shadow-[0_0_14px_rgba(255,255,255,0.7)]"
              />
            ) : (
              <span className="text-[26px] leading-tight font-extrabold text-white [text-shadow:0_2px_0_#be185d,0_0_14px_rgba(255,255,255,0.9)]">
                {cutIn.title}
              </span>
            )}
            <span className="rounded-full bg-white/90 px-3 py-1 text-sm font-extrabold text-plum-900 shadow">{cutIn.line}</span>
          </span>
        </span>
      </span>
    </button>
  );
}

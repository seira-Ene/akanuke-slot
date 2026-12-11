import { useState } from 'react';
import { bustShowOf, isBustArt, type Art } from '../domain/art';

interface Props {
  art: Art;
  /** 画像のときのクラス（大きさ・収め方） */
  imageClassName: string;
  /** 画像がない・読み込めないときに出す絵文字のクラス。null なら何も出さない */
  emojiClassName: string | null;
  /** 飾りとして重ねるだけなら true（読み上げない） */
  decorative?: boolean;
  /**
   * 演出用：肩から上を見せる枠のクラス（置き場所・幅と高さ・アニメーション・裾のぼかし）。
   * 胸から上の絵はこの枠いっぱいに、全身の立ち絵はこの枠で切り抜き、カットインのカードなどは imageClassName のまま出す
   */
  bustClassName?: string;
}

/**
 * 利用者のイラストか、なければ絵文字を出す。画像の読み込みに失敗したら（ファイルが壊れているなど）その場で絵文字に切り替える
 */
export function ArtImage({ art, imageClassName, emojiClassName, decorative = false, bustClassName }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = art.url !== null && art.url !== failedUrl ? art.url : null;
  if (url !== null) {
    const img = (className: string, height?: string) => (
      <img
        src={url}
        alt={decorative ? '' : art.alt}
        data-testid="art-image"
        data-art={art.key ?? undefined}
        draggable={false}
        onError={() => setFailedUrl(url)}
        className={className}
        style={height === undefined ? undefined : { height }}
      />
    );
    // 胸から上の絵は、演出の枠いっぱいに（上をそろえて）そのまま出す
    if (bustClassName !== undefined && isBustArt(art)) {
      return (
        <span data-testid="art-bust" className={`flex justify-center overflow-hidden ${bustClassName}`}>
          {img('h-full w-full object-cover object-top')}
        </span>
      );
    }
    const show = bustShowOf(art);
    if (bustClassName !== undefined && show !== null) {
      // 枠の高さに「見せる割合」だけ入るよう絵を拡大し、上をそろえて下を切る
      return (
        <span
          data-testid="art-bust"
          className={`flex justify-center overflow-hidden ${bustClassName}`}
        >
          {img('w-auto max-w-none shrink-0 self-start object-contain', `${(100 / show).toFixed(1)}%`)}
        </span>
      );
    }
    return img(imageClassName);
  }
  if (emojiClassName === null) return null;
  return decorative ? (
    <span aria-hidden="true" data-testid="art-emoji" className={emojiClassName}>
      {art.emoji}
    </span>
  ) : (
    <span role="img" aria-label={art.alt} data-testid="art-emoji" className={emojiClassName}>
      {art.emoji}
    </span>
  );
}

import { useState } from 'react';
import type { Art } from '../domain/art';

interface Props {
  art: Art;
  /** 画像のときのクラス（大きさ・収め方） */
  imageClassName: string;
  /** 画像がない・読み込めないときに出す絵文字のクラス。null なら何も出さない */
  emojiClassName: string | null;
  /** 飾りとして重ねるだけなら true（読み上げない） */
  decorative?: boolean;
}

/**
 * 利用者のイラストか、なければ絵文字を出す。画像の読み込みに失敗したら（ファイルが壊れているなど）その場で絵文字に切り替える
 */
export function ArtImage({ art, imageClassName, emojiClassName, decorative = false }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = art.url !== null && art.url !== failedUrl ? art.url : null;
  if (url !== null) {
    return (
      <img
        src={url}
        alt={decorative ? '' : art.alt}
        data-testid="art-image"
        data-art={art.key ?? undefined}
        draggable={false}
        onError={() => setFailedUrl(url)}
        className={imageClassName}
      />
    );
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

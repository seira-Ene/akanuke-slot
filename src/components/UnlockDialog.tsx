import { portraitArt, type ArtLibrary } from '../domain/art';
import type { CharacterId } from '../domain/heroine';
import { characterOf, SECRET_CHARACTER } from '../domain/unlock';
import { ArtImage } from './ArtImage';

interface Props {
  id: CharacterId;
  /** まだ出していないお祝いの数（いまのものを含む） */
  pending: number;
  art: ArtLibrary;
  /** 演出なし（自動テスト・視差効果を減らす設定）：シークレットの幕を出さずに、最後の姿だけ */
  instant: boolean;
  /** 「今すぐ着せ替える」 */
  onWear: () => void;
  /** 「あとで」（次のお祝いへ） */
  onLater: () => void;
}

/**
 * 🎉 解放のお祝い。ふつうのキャラはカード、シークレットキャラは全画面（虹の幕が閉まる → ？？？ が光る → 幕が開いてオーロラの中から登場）。
 * 2 つ以上そろったときは 1 つずつ（「あと N 件」）
 */
export function UnlockDialog({ id, pending, art, instant, onWear, onLater }: Props) {
  const c = characterOf(id);
  const secret = id === SECRET_CHARACTER;
  const portrait = (
    <div className={`relative mx-auto h-36 w-36 overflow-hidden rounded-2xl ${secret ? 'ring-2 ring-amber-200' : 'ring-2 ring-pink-300'} bg-night-800`}>
      <ArtImage
        art={portraitArt(art, id)}
        imageClassName="h-full w-full object-cover object-top"
        emojiClassName="flex h-full w-full items-center justify-center text-7xl"
        decorative
      />
    </div>
  );
  const body = (
    <>
      <p className={`text-xs font-extrabold tracking-wider ${secret ? 'text-amber-200' : 'text-pink-300'}`}>
        {secret ? '🌈 GRAND FINALE 🌈' : '🎉 NEW CHARACTER'}
      </p>
      <h2 id="unlock-title" className="mt-1 text-lg leading-snug font-extrabold text-ink">
        {secret ? '👑 シークレットキャラが解放されました！' : '🎉 新しいキャラ＆テーマカラーが解放されました！'}
      </h2>
      <div className="mt-4">{portrait}</div>
      <p className="mt-3 text-[11px] font-bold text-ink-soft">
        {c.persona}・{c.look}
      </p>
      <p data-testid="unlock-theme" className={`text-xl font-extrabold ${secret ? 'secret-title' : 'text-ink'}`}>
        {c.theme}
      </p>
      <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
        {c.swatch.map((s) => (
          <span key={s} className="h-4 w-4 rounded-full ring-1 ring-white/40" style={{ background: s }} />
        ))}
      </div>
      <div className="mt-5 flex justify-center gap-2">
        <button type="button" onClick={onLater} className="rounded-full bg-night-800 px-4 py-2 text-sm font-bold text-ink-soft ring-1 ring-white/15">
          あとで
        </button>
        <button type="button" onClick={onWear} className="rounded-full bg-pink-500 px-5 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_rgba(0,0,0,0.35)]">
          👗 今すぐ着せ替える
        </button>
      </div>
      {pending > 1 && <p className="mt-3 text-[11px] font-bold text-ink-soft">ほかにも あと {pending - 1} 件</p>}
    </>
  );

  if (secret) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unlock-title"
        data-testid="secret-unlock"
        className={`fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-black/85 px-4 ${instant ? 'secret-instant' : ''}`}
      >
        <div aria-hidden="true" className="secret-aurora absolute inset-0" />
        <div className="secret-reveal relative w-full max-w-sm rounded-3xl bg-night-900/90 p-6 text-center ring-2 ring-amber-200/70">
          {body}
        </div>
        {/* 虹の幕：閉まって「？？？」が光り、開いて正体が分かる */}
        <div aria-hidden="true" className="secret-curtain secret-curtain-left" />
        <div aria-hidden="true" className="secret-curtain secret-curtain-right" />
        <p aria-hidden="true" className="secret-question pointer-events-none absolute text-6xl font-extrabold text-white">
          ？？？
        </p>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-title"
      className="fixed inset-0 z-[120] flex animate-fade-in items-center justify-center bg-black/70 px-4 motion-reduce:animate-none"
    >
      {/* ふわっと浮かび上がる（視差効果を減らす設定では動かさない） */}
      <div className="w-full max-w-sm animate-float-in rounded-3xl bg-night-900 p-6 text-center ring-2 ring-pink-300/60 motion-reduce:animate-none">
        {body}
      </div>
    </div>
  );
}

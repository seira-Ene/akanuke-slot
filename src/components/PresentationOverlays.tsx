import type { Art } from '../domain/art';
import type { Pseudo } from '../domain/presentation';
import { ArtImage } from './ArtImage';

interface SkipProps {
  /** タップで残りの演出を飛ばす */
  onSkip: () => void;
}

/** 👑 PREMIUM 確定!!：画面全体が七色に光る超激レア演出 */
/** logo：PREMIUM の文字の代わりに出すロゴ（なければ 👑 と文字） */
export function PremiumOverlay({
  onSkip,
  logo = null,
  superPremium = false,
  art = null,
}: SkipProps & {
  logo?: string | null;
  /** 添える特別な絵（胸から上）。なければ出さない */
  art?: Art | null;
  /** フリーズのあとの SUPER PREMIUM（虹の文字を重ねる） */
  superPremium?: boolean;
}) {
  return (
    <button
      type="button"
      data-testid="premium"
      data-super={superPremium ? 'true' : undefined}
      onClick={onSkip}
      aria-label={
        superPremium ? 'プレミアム演出：SUPER PREMIUM 確定!!（タップで閉じる）' : 'プレミアム演出：PREMIUM 確定!!（タップで閉じる）'
      }
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden"
    >
      <span aria-hidden="true" className="rainbow-ring absolute inset-0 animate-rainbow opacity-90 motion-reduce:animate-none" />
      <span aria-hidden="true" className="cutin-lines absolute -inset-1/2 animate-cutin-lines motion-reduce:animate-none" />
      <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-white motion-reduce:hidden" />
      <span className="relative animate-pop text-center">
        {art !== null && (
          <ArtImage
            art={art}
            decorative
            imageClassName="mx-auto h-[min(24vh,10rem)] w-auto"
            emojiClassName={null}
            bustClassName="mx-auto mb-2 h-[min(24vh,10rem)] w-[min(24vh,10rem)] rounded-3xl ring-2 ring-white/90 shadow-[0_0_26px_rgba(255,255,255,0.9)]"
          />
        )}
        {superPremium && (
          <span className="step-text-rainbow mb-1 block text-[44px] leading-none font-extrabold tracking-[0.2em] text-white italic">
            SUPER
          </span>
        )}
        {logo !== null ? (
          <img
            src={logo}
            alt=""
            data-testid="premium-logo"
            className="mx-auto block h-auto w-[82vw] max-w-96 drop-shadow-[0_0_18px_rgba(255,255,255,0.8)]"
          />
        ) : (
          <>
            <span className="block text-[40px] leading-none">👑</span>
            <span className="block text-[34px] leading-tight font-extrabold tracking-wider text-white [text-shadow:0_3px_0_#be185d,0_0_18px_rgba(255,255,255,0.95)]">
              PREMIUM
            </span>
          </>
        )}
        <span className="mt-1 block rounded-full bg-white/90 px-4 py-1 text-lg font-extrabold text-pink-600 shadow">確定!!</span>
        <span className="mt-2 block text-sm font-extrabold text-white [text-shadow:0_0_8px_rgba(249,115,22,0.95)]">🔥 確変突入確定</span>
      </span>
    </button>
  );
}

/** 擬似連の帯：「×2 チャンス！」「×3 激アツ!!」 */
export function PseudoBanner({ step, onSkip }: SkipProps & { step: Exclude<Pseudo, 1> }) {
  const hot = step === 3;
  return (
    <button
      type="button"
      data-testid="pseudo-banner"
      onClick={onSkip}
      aria-label={`擬似連 ×${step}（タップで演出スキップ）`}
      className={`fixed inset-x-0 top-1/2 z-50 animate-pseudo cursor-pointer py-3 text-center font-extrabold text-white shadow-[0_0_30px_rgba(255,255,255,0.7)] motion-reduce:animate-none ${
        hot ? 'bg-gradient-to-r from-rose-600 via-orange-500 to-rose-600' : 'bg-gradient-to-r from-violet-500 via-sky-500 to-violet-500'
      }`}
    >
      <span className="text-[34px] leading-none tracking-wider">×{step}</span>
      <span className="ml-2 text-xl">{hot ? '激アツ!!' : 'チャンス！'}</span>
    </button>
  );
}

/** 後告知：暗転の「……」から「昇格!!」 */
export function PromoteOverlay({ phase, onSkip }: SkipProps & { phase: 'dark' | 'shown' }) {
  return (
    <button
      type="button"
      data-testid="promote"
      data-phase={phase}
      onClick={onSkip}
      aria-label={phase === 'dark' ? '……（タップで演出スキップ）' : '昇格!!（タップで閉じる）'}
      className={`fixed inset-0 z-50 flex cursor-pointer items-center justify-center ${phase === 'dark' ? 'bg-plum-900/70' : 'bg-plum-900/25'}`}
    >
      {phase === 'dark' ? (
        <span className="text-3xl font-extrabold tracking-[0.4em] text-white/80">……</span>
      ) : (
        <span className="animate-cutin-text text-[44px] font-extrabold text-white [text-shadow:0_3px_0_#be185d,0_0_20px_rgba(255,214,102,0.95)] motion-reduce:animate-none">
          昇格!!
        </span>
      )}
    </button>
  );
}

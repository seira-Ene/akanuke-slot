import type { Art } from '../domain/art';
import { BATTLE_RESULT, KAKUHEN_REVEAL, type Buildup } from '../domain/buildup';
import { ArtImage } from './ArtImage';

export type BattlePhase = 'curtain' | 'vs' | 'result';

interface Props {
  buildup: Buildup;
  phase: BattlePhase;
  /** 垢抜けの側に出すヒロインの立ち絵（なければ絵文字） */
  art: Art;
  /** 勝ったときに飛び出すロゴの画像（なければ文字のロゴ） */
  logoUrl: string | null;
  onSkip: () => void;
}

const LOGO_TEXT = { jackpot: 'JACKPOT!!', goal: '30th GOAL!!' } as const;

/**
 * 誘惑 VS 垢抜けの対決：カーテンが閉まる → 開くと左に 😈 誘惑、右に ✨ 垢抜け（立ち絵と決意）が対峙し、押し合って火花
 * → 決着（勝ち：誘惑を弾き飛ばしてロゴ／引き分け：小当たり止まり／負け：誘惑に負けた…）。タップで飛ばせる
 */
export function BattleOverlay({ buildup, phase, art, logoUrl, onSkip }: Props) {
  const battle = buildup.battle;
  if (battle === undefined) return null;
  const outcome = phase === 'result' ? battle.outcome : null;
  const result = outcome !== null ? BATTLE_RESULT[outcome] : null;
  const reveal = buildup.reveal;
  return (
    <button
      type="button"
      data-testid="battle"
      data-phase={phase}
      data-outcome={outcome ?? undefined}
      onClick={onSkip}
      aria-label="誘惑 VS 垢抜けの対決（タップで飛ばす）"
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#2a0a2e] via-[#120a24] to-[#0a1830]"
    >
      {phase === 'curtain' ? (
        <>
          <span
            aria-hidden="true"
            className="curtain-panel absolute inset-y-0 left-0 w-1/2 animate-battle-close-l border-r-4 border-amber-300"
          />
          <span
            aria-hidden="true"
            className="curtain-panel absolute inset-y-0 right-0 w-1/2 animate-battle-close-r border-l-4 border-amber-300"
          />
          <span className="relative animate-pop text-lg font-extrabold tracking-widest text-amber-100 [text-shadow:0_0_10px_rgba(0,0,0,0.9)]">
            {buildup.text}
          </span>
        </>
      ) : (
        <>
          {phase === 'vs' && (
            <>
              <span aria-hidden="true" className="curtain-panel absolute inset-y-0 left-0 w-1/2 animate-battle-open-l" />
              <span aria-hidden="true" className="curtain-panel absolute inset-y-0 right-0 w-1/2 animate-battle-open-r" />
            </>
          )}
          <div className="relative flex w-full max-w-lg items-stretch justify-between gap-2 px-3">
            {/* 😈 誘惑 */}
            <div
              data-testid="battle-temptation"
              className={`flex w-[46%] flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-purple-900/90 to-fuchsia-950/90 p-3 ring-2 ring-fuchsia-500/70 shadow-[0_0_30px_rgba(168,85,247,0.6)] ${
                outcome === 'win' ? 'animate-knockout' : phase === 'vs' ? 'animate-vs-left' : ''
              } motion-reduce:animate-none`}
            >
              <span className="text-xs font-extrabold tracking-widest text-fuchsia-300">誘惑</span>
              <span className="mt-1 text-[64px] leading-none">😈</span>
              <span className="mt-2 text-center text-base leading-snug font-extrabold text-white">{battle.temptation}</span>
            </div>
            {/* ✨ 垢抜け */}
            <div
              data-testid="battle-heroine"
              className={`flex w-[46%] flex-col items-center justify-end rounded-3xl bg-gradient-to-b from-pink-500/30 to-amber-400/20 p-2 ring-2 ring-pink-300/80 shadow-[0_0_30px_rgba(244,114,182,0.6)] ${
                outcome === 'lose'
                  ? 'animate-defeat opacity-40'
                  : phase === 'vs'
                    ? 'animate-vs-right'
                    : outcome === 'win'
                      ? 'animate-pop'
                      : ''
              } motion-reduce:animate-none`}
            >
              <span className="text-xs font-extrabold tracking-widest text-pink-200">✨ 垢抜け</span>
              <ArtImage
                art={art}
                imageClassName="mt-1 h-[34vh] max-h-72 w-auto object-contain"
                emojiClassName="mt-1 text-[64px] leading-none"
                decorative
              />
              <span className="mt-1 text-center text-sm leading-snug font-extrabold text-white [text-shadow:0_0_8px_rgba(244,114,182,0.9)]">
                {battle.resolve}
              </span>
            </div>
            {/* VS と火花（押し合い中） */}
            {phase === 'vs' && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="absolute size-28 animate-spark rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.95),rgba(251,191,36,0.6)_35%,transparent_70%)]" />
                <span className="relative animate-vs text-[56px] font-extrabold text-amber-300 italic [text-shadow:0_0_14px_rgba(251,191,36,1),0_3px_0_#7c2d12]">
                  VS
                </span>
              </span>
            )}
          </div>
          {result !== null && (
            <span
              data-testid="battle-result"
              className="relative mt-5 flex animate-pop flex-col items-center text-center motion-reduce:animate-none"
            >
              <span
                className={`text-[30px] leading-tight font-extrabold ${
                  outcome === 'win'
                    ? 'step-text-rainbow text-white'
                    : outcome === 'draw'
                      ? 'text-sky-200 [text-shadow:0_0_12px_rgba(56,189,248,0.9)]'
                      : 'text-zinc-300'
                }`}
              >
                {result.title}
              </span>
              <span className="mt-1 rounded-full bg-white/90 px-4 py-0.5 text-sm font-extrabold tracking-widest text-pink-600">
                {result.sub}
              </span>
              {outcome === 'win' && reveal !== null && (
                <span data-testid="buildup-reveal" className="mt-2 animate-push-bounce motion-reduce:animate-none">
                  {'logo' in reveal ? (
                    logoUrl !== null ? (
                      <img src={logoUrl} alt={LOGO_TEXT[reveal.logo]} className="mx-auto h-auto w-[70vw] max-w-80" />
                    ) : (
                      <span className="text-[32px] font-extrabold text-amber-200 [text-shadow:0_3px_0_#be185d]">
                        {LOGO_TEXT[reveal.logo]}
                      </span>
                    )
                  ) : (
                    <span className="text-[26px] font-extrabold text-white [text-shadow:0_3px_0_#c2410c,0_0_16px_rgba(251,146,60,0.95)]">
                      {reveal.title === KAKUHEN_REVEAL.title ? KAKUHEN_REVEAL.title : reveal.title}
                    </span>
                  )}
                </span>
              )}
            </span>
          )}
        </>
      )}
    </button>
  );
}

import type { CSSProperties } from 'react';
import { AWAKENING_LOGO } from '../domain/awakening';

/** 覚醒ゾーンの突入の段階。crack：ヒビが走る／shatter：破片が飛び散る／logo：奥から光とロゴ */
export type AwakeningPhase = 'crack' | 'shatter' | 'logo';

/** ヒビ（真ん中の割れ目から放射状に走る線） */
const CRACK_PATH =
  'M50 44 L34 22 L26 0 M50 44 L70 18 L80 0 M50 44 L16 40 L0 34 M50 44 L86 48 L100 42 M50 44 L30 70 L18 100 ' +
  'M50 44 L58 74 L66 100 M50 44 L78 78 L96 100 M34 22 L18 14 M70 18 L88 22 M16 40 L8 56 M86 48 L94 64 M30 70 L10 76 ' +
  'M58 74 L44 88 M78 78 L90 70 M42 30 L50 44 L60 30';

/** 破片（形・置き場所・飛ぶ向き。配置は毎回同じ） */
const SHARDS: readonly { left: number; top: number; size: number; clip: string; dx: number; dy: number; rot: number }[] = [
  { left: 14, top: 10, size: 90, clip: 'polygon(0 0, 100% 20%, 40% 100%)', dx: -40, dy: -50, rot: -160 },
  { left: 44, top: 6, size: 70, clip: 'polygon(20% 0, 100% 60%, 0 100%)', dx: 6, dy: -60, rot: 120 },
  { left: 72, top: 12, size: 96, clip: 'polygon(0 30%, 100% 0, 70% 100%)', dx: 44, dy: -46, rot: 200 },
  { left: 6, top: 38, size: 80, clip: 'polygon(0 0, 100% 50%, 10% 100%)', dx: -56, dy: -6, rot: -220 },
  { left: 80, top: 40, size: 84, clip: 'polygon(0 50%, 100% 0, 90% 100%)', dx: 58, dy: 4, rot: 180 },
  { left: 22, top: 62, size: 100, clip: 'polygon(30% 0, 100% 100%, 0 70%)', dx: -36, dy: 46, rot: -140 },
  { left: 52, top: 58, size: 76, clip: 'polygon(0 0, 100% 30%, 50% 100%)', dx: 4, dy: 60, rot: 260 },
  { left: 74, top: 70, size: 92, clip: 'polygon(20% 0, 100% 80%, 0 100%)', dx: 42, dy: 50, rot: -200 },
  { left: 36, top: 32, size: 60, clip: 'polygon(0 20%, 100% 0, 60% 100%)', dx: -20, dy: -24, rot: 300 },
  { left: 60, top: 30, size: 56, clip: 'polygon(0 0, 100% 40%, 30% 100%)', dx: 22, dy: -20, rot: -280 },
  { left: 10, top: 82, size: 70, clip: 'polygon(0 0, 100% 30%, 40% 100%)', dx: -48, dy: 40, rot: 160 },
  { left: 86, top: 86, size: 64, clip: 'polygon(30% 0, 100% 100%, 0 60%)', dx: 46, dy: 44, rot: -160 },
];

function shardStyle(s: (typeof SHARDS)[number]): CSSProperties & Record<'--dx' | '--dy' | '--rot', string> {
  return {
    left: `${s.left}%`,
    top: `${s.top}%`,
    width: s.size,
    height: s.size,
    clipPath: s.clip,
    '--dx': `${s.dx}vw`,
    '--dy': `${s.dy}vh`,
    '--rot': `${s.rot}deg`,
  };
}

/** ロゴを「⚡ 覚醒ゾーン」と「突入!! ⚡」の 2 行に分ける（つなげると元の文字） */
function logoLines(title: string): string[] {
  const at = title.indexOf('突入');
  return at > 0 ? [title.slice(0, at), title.slice(at)] : [title];
}

/**
 * ⚡ 覚醒ゾーンの突入：「ガシャン！バリン！！」と画面にヒビが走り、ガラスの破片が飛び散って割れる → 割れた奥から光があふれ、
 * 「⚡ 覚醒ゾーン突入!! ⚡」のロゴがドカンと出る。タップで飛ばせる（演出スキップ）
 */
export function AwakeningIntro({ phase, onSkip, logoUrl = null }: { phase: AwakeningPhase; onSkip: () => void; logoUrl?: string | null }) {
  return (
    <button
      type="button"
      data-testid="awakening-intro"
      data-phase={phase}
      onClick={onSkip}
      aria-label={`${AWAKENING_LOGO.title} ${AWAKENING_LOGO.sub}（タップで飛ばす）`}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden ${
        phase === 'logo' ? 'bg-indigo-950/80' : 'bg-black/30'
      } ${phase === 'crack' ? 'animate-shake motion-reduce:animate-none' : ''}`}
    >
      {/* 割れた瞬間の白い閃光 */}
      {phase === 'crack' && <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-white motion-reduce:hidden" />}
      {phase !== 'logo' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="glass-crack absolute inset-0 size-full animate-glass-crack motion-reduce:animate-none"
        >
          <path d={CRACK_PATH} />
        </svg>
      )}
      {phase === 'shatter' &&
        SHARDS.map((s, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="glass-shard absolute animate-shard motion-reduce:hidden"
            style={shardStyle(s)}
          />
        ))}
      {phase === 'logo' && (
        <>
          <span aria-hidden="true" className="awaken-burst absolute size-[160vmax] animate-awaken-light rounded-full motion-reduce:hidden" />
          <span className="relative flex animate-awaken-logo flex-col items-center px-6 py-8 text-center motion-reduce:animate-none">
            <span aria-hidden="true" className="awaken-halo absolute -inset-x-6 inset-y-0 rounded-full" />
            {logoUrl !== null ? (
              <img
                src={logoUrl}
                alt={AWAKENING_LOGO.title}
                data-testid="awakening-logo"
                className="relative block h-auto w-[86vw] max-w-[26rem] drop-shadow-[0_0_18px_rgba(34,211,238,0.8)]"
              />
            ) : (
              /* 「⚡ 覚醒ゾーン」「突入!! ⚡」の 2 行（スマホの幅でも途中で折り返さない） */
              <span className="relative flex flex-col text-[44px] leading-tight font-extrabold text-white italic [text-shadow:0_0_4px_#22d3ee,0_0_14px_#6366f1,0_2px_0_#1e1b4b] short:text-[38px]">
                {logoLines(AWAKENING_LOGO.title).map((line) => (
                  <span key={line} className="whitespace-nowrap">
                    {line}
                  </span>
                ))}
              </span>
            )}
            <span className="relative mt-2 rounded-full bg-black/60 px-5 py-1 text-lg font-extrabold tracking-[0.35em] text-cyan-200 ring-2 ring-cyan-300/80">
              {AWAKENING_LOGO.sub}
            </span>
          </span>
        </>
      )}
    </button>
  );
}

/**
 * 覚醒ゾーンの間の画面のふち（電光のオーラと、ときどき走る稲妻）。タップは下に通す。
 * シェイクの影響を受けないよう main の外に置く
 */
export function AwakeningFrame() {
  return (
    <div aria-hidden="true" data-testid="awakening-frame" className="pointer-events-none fixed inset-0 z-30">
      <div className="awaken-frame absolute inset-0 animate-awaken-frame motion-reduce:animate-none" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full animate-lightning motion-reduce:hidden">
        <path className="awaken-bolt" d="M8 0 L14 12 L9 14 L17 30" />
        <path className="awaken-bolt" d="M92 100 L86 86 L91 84 L83 68" />
      </svg>
    </div>
  );
}

/** 覚醒ゾーンの残りの回数の帯（例「⚡ 覚醒ゾーン あと 2 回」） */
export function AwakeningStrip({ text }: { text: string }) {
  return (
    <p className="-my-2 text-center">
      <span
        data-testid="awakening-strip"
        className="inline-block rounded-full bg-gradient-to-r from-indigo-600/85 via-cyan-500/80 to-indigo-600/85 px-3 py-0.5 text-xs font-extrabold text-yellow-50 ring-1 ring-cyan-200/70 shadow-[0_0_14px_rgba(34,211,238,0.7)] [text-shadow:0_0_6px_rgba(34,211,238,0.9)]"
      >
        {text}
      </span>
    </p>
  );
}

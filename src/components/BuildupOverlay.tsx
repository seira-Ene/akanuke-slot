import { PUSH_COLORS, STEP_LABELS, type Buildup, type BuildupReveal, type PushColor, type StepLevel } from '../domain/buildup';

interface Props {
  buildup: Buildup;
  /** 浮かび上がるロゴの画像（なければ文字のロゴ） */
  logoUrl: string | null;
  /** タップで閉じる（演出スキップ） */
  onSkip: () => void;
}

const LOGO_TEXT = { jackpot: 'JACKPOT!!', goal: '30th GOAL!!' } as const;

/** 溜めのあとに浮かび上がるもの（ロゴ・文字）。ガセ・PREMIUM の前は何も出さない */
function Reveal({
  buildup,
  logoUrl,
  className,
}: {
  buildup: { readonly reveal: BuildupReveal };
  logoUrl: string | null;
  className: string;
}) {
  const r = buildup.reveal;
  if (r === null) return null;
  if ('logo' in r) {
    return (
      <span data-testid="buildup-reveal" className={className}>
        {logoUrl !== null ? (
          <img
            src={logoUrl}
            alt={LOGO_TEXT[r.logo]}
            className="mx-auto h-auto w-[80vw] max-w-96 drop-shadow-[0_0_22px_rgba(255,255,255,0.85)]"
          />
        ) : (
          <span className="block text-[40px] leading-none font-extrabold tracking-wider text-amber-200 [text-shadow:0_3px_0_#be185d,0_0_20px_rgba(255,255,255,0.95)]">
            {LOGO_TEXT[r.logo]}
          </span>
        )}
      </span>
    );
  }
  return (
    <span data-testid="buildup-reveal" className={`${className} text-center`}>
      <span className="block text-[34px] leading-tight font-extrabold text-white [text-shadow:0_3px_0_#c2410c,0_0_20px_rgba(251,146,60,0.95)]">
        {r.title}
      </span>
      <span className="mt-2 inline-block rounded-full bg-white/90 px-4 py-1 text-sm font-extrabold text-orange-700 shadow">{r.sub}</span>
    </span>
  );
}

const STEP_TEXT: Record<StepLevel, string> = {
  1: 'text-sky-200 ring-sky-300/60 [text-shadow:0_0_14px_rgba(56,189,248,0.95)]',
  2: 'text-emerald-200 ring-emerald-300/60 [text-shadow:0_0_14px_rgba(52,211,153,0.95)]',
  3: 'text-rose-200 ring-rose-400/80 [text-shadow:0_0_16px_rgba(244,63,94,1)]',
  4: 'step-text-rainbow text-white ring-white/80',
};

/**
 * リールの上に重ねる文字の帯（「これは…？」とステップアップ）。画面は止めない・タップは下に通す。
 * 特別ミッションのカードと重ならないよう、6 マスの真ん中に出す
 */
export function BuildupBand({ buildup, stepLevel }: { buildup: Buildup; stepLevel: number }) {
  const step = buildup.kind === 'stepup' ? toStepLevel(stepLevel) : null;
  const text = step !== null ? STEP_LABELS[step].text : buildup.text;
  return (
    <p
      data-testid="buildup"
      data-kind={buildup.kind}
      data-step={step ?? undefined}
      role="status"
      className={`pointer-events-none absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center px-2 ${step === null ? 'animate-kore motion-reduce:animate-none' : ''}`}
    >
      <span
        key={step ?? 0}
        className={`rounded-2xl bg-black/70 px-6 py-2.5 text-[26px] font-extrabold tracking-widest ring-1 ${
          step === null ? 'text-white ring-fuchsia-300/50 [text-shadow:0_0_14px_rgba(232,121,249,0.95)]' : `animate-pop ${STEP_TEXT[step]}`
        }`}
      >
        {text}
      </span>
    </p>
  );
}

const STEP_AURA: Record<StepLevel, string> = {
  1: 'shadow-[inset_0_0_0_2px_rgba(125,211,252,0.6),inset_0_0_46px_16px_rgba(56,189,248,0.55)]',
  2: 'shadow-[inset_0_0_0_2px_rgba(110,231,183,0.6),inset_0_0_48px_16px_rgba(52,211,153,0.55)]',
  3: 'shadow-[inset_0_0_0_3px_rgba(253,164,175,0.8),inset_0_0_60px_24px_rgba(244,63,94,0.7)]',
  4: 'step-aura-rainbow',
};

function toStepLevel(n: number): StepLevel {
  return n >= 4 ? 4 : n === 3 ? 3 : n === 2 ? 2 : 1;
}

/** ステップアップのオーラ（画面のふち。段が上がるたびに色が変わる。タップは下に通す） */
export function StepAura({ level }: { level: number }) {
  const step = toStepLevel(level);
  return (
    <div data-testid="step-aura" data-step={step} className="pointer-events-none fixed inset-0 z-40">
      <span key={step} aria-hidden="true" className={`absolute inset-0 animate-aura motion-reduce:animate-none ${STEP_AURA[step]}`} />
    </div>
  );
}

const PUSH_FRAME: Record<PushColor, string> = {
  white: 'ring-white shadow-[0_0_24px_rgba(255,255,255,0.7)]',
  blue: 'ring-sky-400 shadow-[0_0_30px_rgba(56,189,248,0.9)]',
  green: 'ring-emerald-400 shadow-[0_0_34px_rgba(52,211,153,0.9)]',
  red: 'ring-rose-500 shadow-[0_0_40px_rgba(244,63,94,1)]',
  rainbow: 'push-rainbow ring-white',
};

/**
 * PUSH!!：画面の真ん中のデカボタン。押すたびに枠が昇格し、最後にロゴが飛び出す。
 * 背景のタップは下に通す（「演出スキップ ▶▶」を押せるように）
 */
export function PushOverlay({
  buildup,
  level,
  revealed,
  logoUrl,
  onPush,
}: {
  buildup: Buildup;
  level: number;
  revealed: boolean;
  logoUrl: string | null;
  onPush: () => void;
}) {
  const color = PUSH_COLORS[Math.max(0, Math.min(PUSH_COLORS.length - 1, level))] ?? 'white';
  return (
    <div
      data-testid="push"
      data-color={color}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/55"
    >
      {revealed ? (
        <span data-testid="push-reveal" className="animate-push-bounce motion-reduce:animate-none">
          <Reveal buildup={buildup} logoUrl={logoUrl} className="block" />
        </span>
      ) : (
        <button
          type="button"
          onClick={onPush}
          aria-label="PUSH!!（連打）"
          className={`pointer-events-auto flex size-44 animate-push-pulse cursor-pointer flex-col items-center justify-center rounded-full bg-gradient-to-b from-zinc-800 to-black ring-8 motion-reduce:animate-none ${PUSH_FRAME[color]}`}
        >
          <span className="text-[40px] leading-none font-extrabold tracking-wider text-white [text-shadow:0_0_12px_rgba(255,255,255,0.9)]">
            {buildup.text}
          </span>
          <span className="mt-2 text-sm font-extrabold text-amber-200">連打 or 押せ！</span>
        </button>
      )}
    </div>
  );
}

/** 逆転復活：ヒビ → 「！？」「まだ終わらない…！」 → 「RETURN」（後ろでリールが回り直す）。タップで飛ばせる */
export function ComebackOverlay({ phase, text, onSkip }: { phase: 'crack' | 'return'; text: string; onSkip: () => void }) {
  return (
    <button
      type="button"
      data-testid="comeback"
      data-phase={phase}
      onClick={onSkip}
      aria-label="逆転復活の演出（タップで飛ばす）"
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-black/35"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="crack absolute inset-0 size-full animate-crack motion-reduce:animate-none"
      >
        <path d="M50 46 L30 20 L22 0 M50 46 L74 24 L86 2 M50 46 L18 52 L0 58 M50 46 L84 56 L100 50 M50 46 L40 76 L34 100 M50 46 L62 80 L70 100 M30 20 L14 26 M74 24 L90 30 M40 76 L22 84 M62 80 L80 88" />
      </svg>
      {phase === 'crack' ? (
        <span className="relative animate-pop text-center motion-reduce:animate-none">
          <span className="block text-[56px] leading-none font-extrabold text-amber-300 [text-shadow:0_0_18px_rgba(251,191,36,0.95)]">
            ！？
          </span>
          <span className="mt-2 block rounded-xl bg-black/70 px-5 py-2 text-2xl font-extrabold tracking-wider text-white">{text}</span>
        </span>
      ) : (
        <span className="relative animate-return text-[64px] leading-none font-extrabold tracking-wider text-white italic step-text-rainbow motion-reduce:animate-none">
          RETURN
        </span>
      )}
    </button>
  );
}

/**
 * 溜め（予兆）の全画面の演出。
 * - 暗転：真っ暗とスポットライト → 光ってロゴ（ガセは「……」のまま明るく戻る）
 * - カーテン：左右から閉まる → ロゴ・文字が浮かぶ → 開く
 * - フリーズ：何も出さない（画面の後ろを止める）→ 2 秒後に虹の閃光
 * タップで閉じる（演出スキップ）。「これは…？」・ステップアップは BuildupBand、PUSH は PushOverlay
 */
export function BuildupOverlay({ buildup, logoUrl, onSkip }: Props) {
  if (buildup.kind === 'freeze') {
    return (
      <button
        type="button"
        data-testid="buildup"
        data-kind="freeze"
        onClick={onSkip}
        aria-label="フリーズ演出（タップで飛ばす）"
        className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
      >
        <span aria-hidden="true" className="rainbow-ring absolute inset-0 animate-freeze-flash motion-reduce:hidden" />
      </button>
    );
  }
  if (buildup.kind === 'blackout') {
    return (
      <button
        type="button"
        data-testid="buildup"
        data-kind="blackout"
        onClick={onSkip}
        aria-label="暗転演出（タップで閉じる）"
        className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center overflow-hidden"
      >
        <span aria-hidden="true" className="blackout-spot absolute inset-0 animate-blackout motion-reduce:animate-none" />
        <span
          aria-hidden="true"
          className="absolute text-4xl font-extrabold tracking-[0.4em] text-white/80 animate-blackout-dots motion-reduce:animate-none"
        >
          {buildup.text}
        </span>
        {buildup.reveal !== null && (
          <span aria-hidden="true" className="absolute inset-0 animate-blackout-flash bg-white motion-reduce:hidden" />
        )}
        <Reveal buildup={buildup} logoUrl={logoUrl} className="relative animate-blackout-reveal motion-reduce:animate-none" />
      </button>
    );
  }
  if (buildup.kind !== 'curtain') return null;
  return (
    <button
      type="button"
      data-testid="buildup"
      data-kind="curtain"
      onClick={onSkip}
      aria-label="カーテン演出（タップで閉じる）"
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden"
    >
      <span
        aria-hidden="true"
        className="curtain-panel absolute inset-y-0 left-0 w-1/2 animate-curtain-left border-r-4 border-amber-300 shadow-[8px_0_24px_rgba(0,0,0,0.6)] motion-reduce:hidden"
      />
      <span
        aria-hidden="true"
        className="curtain-panel absolute inset-y-0 right-0 w-1/2 animate-curtain-right border-l-4 border-amber-300 shadow-[-8px_0_24px_rgba(0,0,0,0.6)] motion-reduce:hidden"
      />
      <span className="relative mb-3 animate-curtain-reveal text-base font-extrabold tracking-widest text-amber-100 [text-shadow:0_0_10px_rgba(0,0,0,0.9)] motion-reduce:animate-none">
        {buildup.text}
      </span>
      <Reveal buildup={buildup} logoUrl={logoUrl} className="relative animate-curtain-reveal motion-reduce:animate-none" />
    </button>
  );
}

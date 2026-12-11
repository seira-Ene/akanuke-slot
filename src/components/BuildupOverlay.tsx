import {
  CURTAIN_GRADE_LABEL,
  GLITCH_REBOOT,
  PUSH_COLORS,
  STEP_LABELS,
  type Buildup,
  type BuildupReveal,
  type CurtainGrade,
  type CurtainPlan,
  type PushColor,
  type StepLevel,
} from '../domain/buildup';
import type { CurtainPhase } from '../effects/timeline';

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
      {logoUrl !== null ? (
        <img src={logoUrl} alt={r.title} className="mx-auto block h-auto w-[80vw] max-w-96 drop-shadow-[0_0_22px_rgba(255,255,255,0.85)]" />
      ) : (
        <span className="block text-[34px] leading-tight font-extrabold text-white [text-shadow:0_3px_0_#c2410c,0_0_20px_rgba(251,146,60,0.95)]">
          {r.title}
        </span>
      )}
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
 * - フリーズ：何も出さない（画面の後ろを止める）→ 2 秒後に虹の閃光
 * - システムバグ：画面がガクガク揺れて色がずれ、ノイズの横線と「ERROR」がちらつく → 電源が落ちて真っ暗 →「REBOOT…」→ 閃光とロゴ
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
  if (buildup.kind === 'glitch') {
    return (
      <button
        type="button"
        data-testid="buildup"
        data-kind="glitch"
        onClick={onSkip}
        aria-label="システムバグ演出（タップで閉じる）"
        className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center overflow-hidden"
      >
        <span aria-hidden="true" className="glitch-screen absolute inset-0" />
        <span aria-hidden="true" className="glitch-noise absolute inset-0" />
        <span aria-hidden="true" className="glitch-bars absolute inset-x-0 -inset-y-1/4" />
        <span aria-hidden="true" className="glitch-error absolute flex flex-col items-center gap-2 px-4 text-center">
          <span data-text="ERROR" className="glitch-text text-6xl font-black tracking-[0.2em] text-white">
            ERROR
          </span>
          <span className="font-mono text-base font-bold text-rose-300">{buildup.text}</span>
          <span className="font-mono text-[10px] tracking-wider text-emerald-300/80">FATAL 0x0A4E-KNK / SYSTEM HALTED</span>
        </span>
        <span aria-hidden="true" className="glitch-reboot absolute flex w-48 flex-col items-center gap-2 font-mono text-emerald-300">
          <span className="text-xl font-bold tracking-widest">{GLITCH_REBOOT}</span>
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-950 ring-1 ring-emerald-400/50">
            <span className="glitch-load block h-full bg-emerald-300" />
          </span>
        </span>
        <span aria-hidden="true" className="glitch-flash absolute inset-0 bg-white" />
        <Reveal buildup={buildup} logoUrl={logoUrl} className="glitch-reveal relative" />
      </button>
    );
  }
  // カーテンは段階があるので CurtainOverlay（GameScreen が段階を進める）
  return null;
}

export const CURTAIN_FABRIC: Record<CurtainGrade, string> = {
  red: 'curtain-panel',
  gold: 'curtain-gold',
  rainbow: 'curtain-rainbow',
};
const CURTAIN_EDGE: Record<CurtainGrade, string> = {
  red: 'border-amber-300',
  gold: 'border-yellow-100',
  rainbow: 'border-white',
};
const PANEL_MOTION: Record<CurtainPhase, readonly [string, string]> = {
  half: ['animate-curtain-half-l', 'animate-curtain-half-r'],
  closed: ['animate-curtain-slam-l', 'animate-curtain-slam-r'],
  tease: ['animate-curtain-tremble', 'animate-curtain-tremble'],
  open: ['animate-curtain-open-l', 'animate-curtain-open-r'],
  reopen: ['animate-curtain-reopen-l', 'animate-curtain-reopen-r'],
};

/**
 * 段階のあるカーテン：半分まで閉まってチラ見せ（half）→ ガシャン！と閉まりきる（closed。幕の昇格もこの間）
 * → 隙間から光が漏れて幕が震える最終煽り（tease）→ 一気に開いてロゴ・文字（open）。ガセは半分のところで開き直す（reopen）。
 * 幕の色は期待度（赤 → 金 → 虹）。段階は GameScreen が時間割りどおりに進める。タップで飛ばせる
 */
export function CurtainOverlay({
  plan,
  phase,
  grade,
  text,
  reveal,
  logoUrl,
  onSkip,
}: {
  plan: CurtainPlan;
  phase: CurtainPhase;
  /** いまの幕（plan.grades の何番目か） */
  grade: number;
  text: string;
  /** 開いたときに浮かぶロゴ・文字（対決の前のカーテンは null。開くと VS） */
  reveal: BuildupReveal;
  logoUrl: string | null;
  onSkip: () => void;
}) {
  const g: CurtainGrade = plan.grades[Math.max(0, Math.min(plan.grades.length - 1, grade))] ?? plan.grades[0];
  const [motionL, motionR] = PANEL_MOTION[phase];
  const closed = phase === 'closed' || phase === 'tease';
  return (
    <button
      type="button"
      data-testid="curtain"
      data-phase={phase}
      data-grade={g}
      data-fake={plan.fake ? 'true' : undefined}
      onClick={onSkip}
      aria-label="カーテン演出（タップで閉じる）"
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden ${phase === 'closed' && grade === 0 ? 'animate-shake motion-reduce:animate-none' : ''}`}
    >
      {/* 幕（動きは外側、布地は内側。虹の幕は布地が流れるので、動きのアニメーションとぶつけない） */}
      {(['l', 'r'] as const).map((side) => (
        <span
          key={`${side}-${phase}`}
          aria-hidden="true"
          className={`absolute inset-y-0 w-1/2 ${side === 'l' ? `left-0 border-r-4 shadow-[8px_0_24px_rgba(0,0,0,0.6)] ${motionL}` : `right-0 border-l-4 shadow-[-8px_0_24px_rgba(0,0,0,0.6)] ${motionR}`} ${CURTAIN_EDGE[g]} motion-reduce:hidden`}
        >
          <span className={`absolute inset-0 ${CURTAIN_FABRIC[g]}`} />
        </span>
      ))}
      {/* 昇格の閃光と「金カーテンに昇格!!」 */}
      {phase === 'closed' && grade > 0 && (
        <span
          key={`promote-${grade}`}
          aria-hidden="true"
          className="absolute inset-0 animate-curtain-promote bg-white motion-reduce:hidden"
        />
      )}
      {/* 最終煽り：隙間から光が漏れる */}
      {phase === 'tease' && (
        <span
          aria-hidden="true"
          className="curtain-leak absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 animate-curtain-leak motion-reduce:animate-none"
        />
      )}

      {phase !== 'open' && phase !== 'reopen' && (
        <span className="relative flex max-w-[90vw] flex-col items-center gap-2 px-4 text-center">
          <span
            className={`rounded-full bg-black/55 px-4 py-1.5 text-base font-extrabold tracking-widest text-amber-100 [text-shadow:0_0_10px_rgba(0,0,0,0.9)] ${phase === 'tease' ? 'animate-curtain-heartbeat motion-reduce:animate-none' : ''}`}
          >
            {phase === 'tease' ? '……！！' : text}
          </span>
          {closed && (
            <span
              key={`label-${grade}`}
              data-testid="curtain-grade"
              className={`animate-curtain-pop rounded-full px-4 py-1 text-sm font-extrabold shadow motion-reduce:animate-none ${
                g === 'rainbow'
                  ? 'step-text-rainbow bg-black/60 text-white'
                  : g === 'gold'
                    ? 'bg-gradient-to-b from-yellow-100 to-amber-400 text-amber-900'
                    : 'bg-rose-950/80 text-rose-100 ring-1 ring-rose-300/50'
              }`}
            >
              {grade > 0 ? `${CURTAIN_GRADE_LABEL[g]}に昇格!!` : CURTAIN_GRADE_LABEL[g]}
            </span>
          )}
        </span>
      )}
      {/* 開いたら、後ろの画面を暗くしてロゴ・文字を読みやすく */}
      {phase === 'open' && reveal !== null && (
        <span aria-hidden="true" className="absolute inset-0 animate-curtain-promote bg-black/60 [animation-direction:reverse]" />
      )}
      {phase === 'open' && (
        <Reveal buildup={{ reveal }} logoUrl={logoUrl} className="relative animate-curtain-pop motion-reduce:animate-none" />
      )}
    </button>
  );
}

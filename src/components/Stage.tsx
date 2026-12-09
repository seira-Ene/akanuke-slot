import { stageLabel, type StageId } from '../domain/stage';

const STAGE_IDS: readonly StageId[] = ['cradle', 'school', 'afterschool', 'youth', 'campus', 'city', 'chance', 'kakuhen', 'awakening'];

/**
 * 画面のいちばん後ろの背景の層。ステージごとの色の層を重ねておき、今のステージだけを見せる（色がふわっと切り替わる）。
 * シェイクの影響を受けないよう main の外に置き、タップは下に通す
 */
export function StageBackdrop({ stage }: { stage: StageId }) {
  return (
    <div aria-hidden="true" data-testid="stage-backdrop" data-stage={stage} className="pointer-events-none fixed inset-0 -z-10">
      {STAGE_IDS.map((id) => (
        <div
          key={id}
          className={`stage-${id} absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${id === stage ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
      {stage === 'chance' && <div className="stage-sparkles absolute inset-0 animate-stage-drift motion-reduce:animate-none" />}
      {stage === 'kakuhen' && (
        <div data-testid="embers" className="stage-embers absolute inset-0 animate-embers motion-reduce:animate-none" />
      )}
      {stage === 'awakening' && (
        <svg
          data-testid="lightning"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full animate-lightning motion-reduce:hidden"
        >
          <path className="awaken-bolt" d="M30 0 L24 18 L32 20 L20 44 L28 46 L16 70" />
          <path className="awaken-bolt" d="M78 0 L84 16 L76 18 L88 40" />
        </svg>
      )}
    </div>
  );
}

const LABEL_STYLE: Record<StageId, string> = {
  cradle: 'bg-amber-100/15 text-amber-100 ring-amber-100/30',
  school: 'bg-pink-400/20 text-pink-200 ring-pink-300/35',
  afterschool: 'bg-emerald-400/20 text-emerald-200 ring-emerald-300/35',
  youth: 'bg-sky-400/20 text-sky-200 ring-sky-300/35',
  campus: 'bg-violet-400/25 text-violet-200 ring-violet-300/40',
  city: 'bg-gradient-to-r from-pink-500/30 to-cyan-400/30 text-cyan-100 ring-cyan-300/40',
  chance:
    'bg-gradient-to-r from-amber-400/35 via-fuchsia-500/35 to-amber-400/35 text-amber-100 ring-amber-300/60 animate-sparkle motion-reduce:animate-none',
  kakuhen:
    'bg-gradient-to-r from-red-600/50 via-orange-500/50 to-red-600/50 text-amber-50 ring-orange-300/70 animate-sparkle motion-reduce:animate-none [text-shadow:0_0_8px_rgba(251,146,60,0.9)]',
  awakening:
    'bg-gradient-to-r from-indigo-600/60 via-cyan-500/50 to-indigo-600/60 text-yellow-50 ring-cyan-300/80 animate-sparkle motion-reduce:animate-none [text-shadow:0_0_8px_rgba(34,211,238,0.95)]',
};

/**
 * 年齢の帯の下に出す、今のステージ名の札（例「🎒 ランドセルステージ」）。
 * route：隠しルートの札（モンスター娘ルートのとき「👹 モンスター娘ルート」）／slip：タイムスリップしたあとの札
 */
export function StageLabel({ stage, route = null, slip = null }: { stage: StageId; route?: string | null; slip?: string | null }) {
  return (
    <p className="-mt-2 flex flex-wrap items-center justify-center gap-1.5 text-center">
      <span
        data-testid="stage-label"
        data-stage={stage}
        className={`inline-block rounded-full px-3 py-0.5 text-xs font-extrabold tracking-wide ring-1 ${LABEL_STYLE[stage]}`}
      >
        {stageLabel(stage)}
      </span>
      {route !== null && (
        <span
          data-testid="route-label"
          className="inline-block rounded-full bg-gradient-to-r from-violet-700/70 to-fuchsia-600/60 px-3 py-0.5 text-xs font-extrabold tracking-wide text-fuchsia-50 ring-1 ring-fuchsia-300/50"
        >
          {route}
        </span>
      )}
      {slip !== null && (
        <span
          data-testid="slip-label"
          className="inline-block rounded-full bg-gradient-to-r from-amber-500/50 to-fuchsia-500/45 px-3 py-0.5 text-xs font-extrabold tracking-wide text-amber-50 ring-1 ring-amber-200/60"
        >
          {slip}
        </span>
      )}
    </p>
  );
}

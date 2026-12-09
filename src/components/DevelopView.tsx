import type { Art } from '../domain/art';
import { formatDelta, toneOf, type GainTone } from '../domain/growth';
import { DEVELOP_TITLES, type DevelopKind } from '../domain/stage';
import { ArtImage } from './ArtImage';
import type { Category, Rarity, SpinGains } from '../domain/types';

/** ビューの段階。open：暗転とフラッシュ／tease：見出しの煽り／reveal：6 マスが「ドン！」／finish：決めの文字 */
export type DevelopPhase = 'open' | 'tease' | 'reveal' | 'finish';

interface Props {
  kind: DevelopKind;
  phase: DevelopPhase;
  categories: readonly Category[];
  gains: SpinGains;
  /** 決めの文字（確定!!／虹×3!!／達成!! など） */
  finish: string;
  /** 煽りに出す女の子のカットイン画像（なければ 👩） */
  art: Art;
  /** タップで残りの演出を飛ばす */
  onSkip: () => void;
}

const BACKGROUND: Record<DevelopKind, string> = {
  premium:
    'bg-[radial-gradient(circle_at_50%_35%,rgba(253,230,138,0.45),transparent_55%),linear-gradient(160deg,#3b0764,#831843_55%,#1e1b4b)]',
  hot: 'bg-[radial-gradient(circle_at_50%_35%,rgba(251,146,60,0.5),transparent_55%),linear-gradient(160deg,#450a0a,#9f1239_55%,#1c0a0a)]',
};

/** マスの色は値で決める（青 +0〜9・赤 +10〜19・ゴールド・虹。BAD は黒×紫） */
const TILE: Record<GainTone, string> = {
  bad: 'bg-gradient-to-b from-violet-950 to-black text-violet-200 ring-2 ring-violet-500',
  blue: 'bg-sky-500/30 text-sky-100 ring-1 ring-sky-300/60',
  red: 'bg-rose-600/40 text-rose-100 ring-1 ring-rose-300/60',
  gold: 'bg-gradient-to-b from-amber-300 to-amber-500 text-plum-900 ring-2 ring-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.8)]',
  rainbow: 'rainbow-ring animate-rainbow text-white ring-2 ring-white shadow-[0_0_22px_rgba(255,255,255,0.9)] motion-reduce:animate-none',
};

const RARITY_LABEL: Record<Rarity, string> = { bad: 'BAD', normal: 'ノーマル', gold: 'ゴールド', rainbow: 'レインボー' };

/**
 * 全画面の発展ビュー（激アツ発展・確定ステージ・ミッション決着）。
 * 見出しと女の子の煽り → 6 マスの結果が「ドン！」と同時に出る → 決めの文字。タップで残りを飛ばす
 */
export function DevelopView({ kind, phase, categories, gains, finish, art, onSkip }: Props) {
  const revealed = phase === 'reveal' || phase === 'finish';
  return (
    <button
      type="button"
      data-testid="develop"
      data-kind={kind}
      data-phase={phase}
      onClick={onSkip}
      aria-label={`${DEVELOP_TITLES[kind]}（タップで演出スキップ）`}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 overflow-hidden px-5 ${BACKGROUND[kind]} ${
        revealed ? 'animate-shake motion-reduce:animate-none' : ''
      }`}
    >
      {phase === 'open' && <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-white motion-reduce:hidden" />}
      <span aria-hidden="true" className="cutin-lines absolute -inset-1/2 animate-cutin-lines opacity-50 motion-reduce:hidden" />

      <span className="relative animate-pop text-[30px] leading-tight font-extrabold tracking-wider text-white [text-shadow:0_3px_0_#be185d,0_0_18px_rgba(255,255,255,0.9)] motion-reduce:animate-none">
        {DEVELOP_TITLES[kind]}
      </span>
      <span
        className={`relative flex h-40 items-end justify-center ${phase === 'tease' ? 'animate-sparkle' : ''} motion-reduce:animate-none`}
      >
        <ArtImage
          art={art}
          decorative
          imageClassName="h-40 w-auto animate-cutin-chara object-contain drop-shadow-[0_0_18px_rgba(255,255,255,0.75)] motion-reduce:animate-none"
          bustClassName="h-40 w-40 [mask-image:linear-gradient(to_bottom,black_78%,transparent)] animate-cutin-chara drop-shadow-[0_0_18px_rgba(255,255,255,0.75)] motion-reduce:animate-none"
          emojiClassName="text-7xl"
        />
      </span>

      <ul aria-label="この回の結果" className="relative grid w-full max-w-sm grid-cols-3 gap-2">
        {categories.map((c) => {
          const g = gains[c.id];
          return (
            <li
              key={c.id}
              data-rarity={revealed ? g.rarity : undefined}
              data-tone={revealed ? toneOf(g) : undefined}
              aria-label={revealed ? `${c.name}：${RARITY_LABEL[g.rarity]} ${formatDelta(g.delta)}` : `${c.name}：？`}
              className={`flex h-20 flex-col items-center justify-center rounded-xl text-center font-extrabold ${
                revealed ? `${TILE[toneOf(g)]} animate-promote motion-reduce:animate-none` : 'bg-white/10 text-white/70 ring-1 ring-white/25'
              }`}
            >
              <span aria-hidden="true" className="text-lg leading-none">
                {c.emoji}
              </span>
              <span className="mt-0.5 text-[11px] leading-tight">{c.name}</span>
              <span className="text-xl leading-tight">{revealed ? formatDelta(g.delta) : '？'}</span>
            </li>
          );
        })}
      </ul>

      <span className="relative flex h-12 items-center">
        {phase === 'finish' && (
          <span
            data-testid="develop-finish"
            className={`animate-rank-up rounded-full bg-white/95 px-5 py-1.5 font-extrabold whitespace-nowrap text-pink-600 shadow-[0_0_24px_rgba(255,255,255,0.8)] motion-reduce:animate-none ${
              finish.length > 10 ? 'text-lg' : 'text-2xl'
            }`}
          >
            {finish}
          </span>
        )}
      </span>
    </button>
  );
}

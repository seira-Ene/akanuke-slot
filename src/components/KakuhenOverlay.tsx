import type { Art } from '../domain/art';
import { KAKUHEN_TRIGGER_TEXT, type KakuhenEvent } from '../domain/kakuhen';
import { ArtImage } from './ArtImage';

/** 全画面に出す文字（見出し・小見出し・補足） */
export function kakuhenOverlayText(event: KakuhenEvent, phase: 'tease' | 'result'): { title: string; sub: string; note: string } {
  if (event.kind === 'enter') {
    return {
      title: '🔥 確変突入!!',
      sub: 'SUPER KAKUHEN',
      note: `${KAKUHEN_TRIGGER_TEXT[event.trigger]}で突入！ 3 回のあいだ ゴールド・レインボー大幅アップ ＆ BAD なし`,
    };
  }
  if (phase === 'tease') return { title: '🔥 継続抽選…', sub: 'SUPER KAKUHEN', note: '炎は燃え続けるか…!?' };
  if (event.kind === 'continue') return { title: '🔥 確変継続!!', sub: `${event.set} セット目`, note: 'もう 3 回、炎のステージ！' };
  return { title: '確変終了…', sub: 'SUPER KAKUHEN', note: `${event.spins} 回で 総合 +${event.gain.toLocaleString('ja-JP')}` };
}

interface Props {
  event: KakuhenEvent;
  /** 継続の抽選の煽り（tease）か、結果（result）。突入はいつも result */
  phase: 'tease' | 'result';
  /** タップで残りの演出を飛ばす */
  onSkip: () => void;
  /** ロゴ（突入：SUPER KAKUHEN 確変突入!!／継続：継続!!）。なければ文字 */
  logos?: { readonly enter: string | null; readonly continue: string | null };
  /** 突入・継続に添える特別な絵（胸から上）。なければ出さない */
  art?: Art | null;
}

/** 確変の全画面：突入!!／継続の抽選 → 継続!! か 終了（炎の帯が下から燃え上がる） */
export function KakuhenOverlay({ event, phase, onSkip, logos, art = null }: Props) {
  const { title, sub, note } = kakuhenOverlayText(event, phase);
  const ended = event.kind === 'end' && phase === 'result';
  // 突入はいつも、継続は「継続!!」が出たときだけロゴと特別な絵
  const logo = event.kind === 'enter' ? (logos?.enter ?? null) : event.kind === 'continue' && phase === 'result' ? (logos?.continue ?? null) : null;
  const showArt = art !== null && (event.kind === 'enter' || (event.kind === 'continue' && phase === 'result'));
  return (
    <button
      type="button"
      data-testid="kakuhen-overlay"
      data-kind={event.kind}
      data-phase={phase}
      onClick={onSkip}
      aria-label={`確変演出：${title} ${sub} ${note}（タップで演出スキップ）`}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-night-950/80"
    >
      {!ended && (
        <>
          <span
            aria-hidden="true"
            className="fire-band absolute inset-x-0 bottom-0 h-3/4 origin-bottom animate-fire-rise opacity-90 motion-reduce:animate-none"
          />
          <span
            aria-hidden="true"
            className="fire-band absolute inset-x-0 bottom-0 h-1/2 origin-bottom animate-flicker opacity-70 motion-reduce:animate-none"
          />
          <span aria-hidden="true" className="stage-embers absolute inset-0 animate-embers motion-reduce:animate-none" />
        </>
      )}
      {phase === 'result' && !ended && (
        <span aria-hidden="true" className="absolute inset-0 animate-cutin-flash bg-white motion-reduce:hidden" />
      )}
      <span key={phase} className="relative animate-pop px-4 text-center motion-reduce:animate-none">
        {showArt && art !== null && (
          <ArtImage
            art={art}
            decorative
            imageClassName="mx-auto h-[min(24vh,10rem)] w-auto"
            emojiClassName={null}
            bustClassName="mx-auto mb-1 h-[min(24vh,10rem)] w-[min(24vh,10rem)] rounded-3xl ring-2 ring-amber-300/80 shadow-[0_0_24px_rgba(251,146,60,0.9)]"
          />
        )}
        {logo !== null ? (
          <img
            src={logo}
            alt={`${title} ${sub}`}
            data-testid="kakuhen-logo"
            className="mx-auto block h-auto w-[86vw] max-w-[26rem] drop-shadow-[0_0_18px_rgba(251,146,60,0.85)]"
          />
        ) : (
          <>
            <span
              className={`block text-[38px] leading-tight font-extrabold tracking-wider ${ended ? 'text-zinc-300' : 'text-white [text-shadow:0_3px_0_#b91c1c,0_0_22px_rgba(251,146,60,0.95)]'}`}
            >
              {title}
            </span>
            <span
              className={`mt-1 inline-block rounded-full px-4 py-1 text-lg font-extrabold tracking-[0.2em] ${ended ? 'bg-white/10 text-zinc-200' : 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 text-white shadow-[0_0_20px_rgba(249,115,22,0.8)]'}`}
            >
              {sub}
            </span>
          </>
        )}
        {logo !== null && event.kind === 'continue' && (
          <span className="mt-1 inline-block rounded-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 px-4 py-1 text-lg font-extrabold tracking-[0.2em] text-white shadow-[0_0_20px_rgba(249,115,22,0.8)]">
            {sub}
          </span>
        )}
        <span className="mt-3 block text-sm font-extrabold text-amber-100">{note}</span>
      </span>
    </button>
  );
}

/** 確変中の帯（例「🔥 確変中 あと 2 回」）。画面は止めない */
export function KakuhenStrip({ text }: { text: string }) {
  return (
    <p className="-my-2 text-center">
      <span
        data-testid="kakuhen-strip"
        className="inline-block rounded-full bg-gradient-to-r from-red-600/80 via-orange-500/80 to-amber-400/80 px-3 py-0.5 text-xs font-extrabold text-white ring-1 ring-orange-200/60 shadow-[0_0_14px_rgba(249,115,22,0.6)]"
      >
        {text}
      </span>
    </p>
  );
}

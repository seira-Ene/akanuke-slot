import { InquiryButton } from './InquiryButton';
import type { Art } from '../domain/art';
import { STAR_SCALE, starsLabel, type LifeResult, type ResultStage } from '../domain/result';
import type { Category } from '../domain/types';
import { ArtImage } from './ArtImage';

/** コピーの結果の表示（idle：なし／copied：コピーしました！／failed：コピーできませんでした） */
export type CopyStatus = 'idle' | 'copied' | 'failed';

interface Props {
  result: LifeResult;
  categories: readonly Category[];
  busy: boolean;
  onRestart: () => void;
  /** 「𝕏 でシェア」 */
  onShareX: () => void;
  /** 「LINE で送る」 */
  onShareLine: () => void;
  /** 「📤 共有・コピー」 */
  onShareOther: () => void;
  copyStatus: CopyStatus;
  /** 30 歳のわたしの絵（★8 以上は最高ランクのイラスト。なければ 👩） */
  art: Art;
  /** 「✉ お問い合わせ」（シェアの並び）。なければ出さない */
  onInquiry?: () => void;
  /** まだ見ていない返信の数（「●」） */
  inquiryUnread?: number;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 背景の空（カードの上の帯）。夜空のときは文字を白くする */
const SCENE: Record<ResultStage, { readonly sky: string; readonly dark: boolean; readonly label: string }> = {
  day: { sky: 'bg-[linear-gradient(180deg,#bae6fd,#e0f2fe_55%,#ffffff)]', dark: false, label: '昼の空' },
  sunset: { sky: 'bg-[linear-gradient(180deg,#fb923c,#f9a8d4_55%,#ffffff)]', dark: false, label: '夕暮れ' },
  starry: { sky: 'bg-[linear-gradient(180deg,#1e1b4b,#4c1d95_60%,#ffffff)]', dark: true, label: '星空' },
  rainbow: {
    sky: 'bg-[linear-gradient(180deg,#fbcfe8,#fde68a_25%,#bbf7d0_45%,#bae6fd_65%,#ffffff)]',
    dark: false,
    label: '虹のステージ',
  },
};

/** 背景の飾り（すべて読み上げない） */
function SceneDecor({ stage }: { stage: ResultStage }) {
  switch (stage) {
    case 'day':
      return (
        <>
          <span className="absolute top-3 left-4 size-7 rounded-full bg-amber-200 shadow-[0_0_16px_6px_rgba(253,230,138,0.8)]" />
          <span className="absolute top-6 right-8 h-3 w-12 rounded-full bg-white/90" />
          <span className="absolute top-12 right-16 h-2.5 w-9 rounded-full bg-white/80" />
        </>
      );
    case 'sunset':
      return (
        <>
          <span className="absolute top-14 left-1/2 size-24 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#fde68a,#fb923c_70%)] opacity-50" />
          <span className="absolute top-5 left-6 h-2 w-14 rounded-full bg-white/50" />
        </>
      );
    case 'starry':
      return (
        <>
          {[
            ['top-3', 'left-5', 'text-xs'],
            ['top-8', 'left-16', 'text-[9px]'],
            ['top-4', 'right-10', 'text-sm'],
            ['top-12', 'right-5', 'text-[9px]'],
            ['top-16', 'left-8', 'text-[10px]'],
            ['top-2', 'left-1/2', 'text-[9px]'],
          ].map(([t, l, s]) => (
            <span key={`${t}${l}`} className={`absolute ${t} ${l} ${s} animate-sparkle text-white motion-reduce:animate-none`}>
              ✦
            </span>
          ))}
          <span className="absolute top-3 right-4 size-5 rounded-full bg-amber-100 shadow-[0_0_12px_4px_rgba(254,243,199,0.6)]" />
        </>
      );
    case 'rainbow':
      return (
        <>
          <span className="absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full border-[10px] border-white/50" />
          <span className="absolute top-3 left-4 animate-sparkle text-sm text-amber-400 motion-reduce:animate-none">✦</span>
          <span className="absolute top-6 right-5 animate-sparkle text-sm text-pink-400 [animation-delay:0.5s] motion-reduce:animate-none">
            ✦
          </span>
        </>
      );
  }
}

/** 30 歳のゴール時のリザルト（最終称号・★・背景・決め台詞・30 年の振り返り・シェア） */
export function ResultCard({ result, categories, busy, onRestart, onShareX, onShareLine, onShareOther, copyStatus, art, onInquiry, inquiryUnread = 0 }: Props) {
  const top = categories.find((c) => c.id === result.top.statId);
  const scene = SCENE[result.stage];
  return (
    <section
      aria-label="リザルト"
      data-stage={result.stage}
      className="relative animate-pop rounded-3xl p-[3px] shadow-[0_0_34px_rgba(251,191,36,0.35)]"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-3xl ${result.stage === 'rainbow' ? 'rainbow-ring animate-rainbow motion-reduce:animate-none' : 'gold-frame'}`}
      />
      <div className="relative overflow-hidden rounded-[21px] border border-amber-200 bg-white px-4 pt-4 pb-5 text-center lg-short:pt-3 lg-short:pb-3 lg-tiny:pt-2 lg-tiny:pb-2.5">
        <div
          aria-hidden="true"
          data-testid="result-scene"
          className={`absolute inset-x-0 top-0 h-40 lg:right-1/2 lg:bottom-0 lg:h-auto ${scene.sky}`}
        >
          <SceneDecor stage={result.stage} />
        </div>
        <p className="sr-only">背景：{scene.label}</p>

        {/* PC（lg 以上）は横 2 列：左に称号・★・イラストと決め台詞（背景の空の上）、右に振り返り・数字・シェア・もう一度 */}
        <div className="relative lg:grid lg:grid-cols-2 lg:items-center lg:gap-6">
          <div>
            <p className={`text-[10px] font-extrabold tracking-[0.3em] ${scene.dark ? 'text-amber-200' : 'text-amber-600'}`}>RESULT</p>
            <p className={`mt-1 text-xs font-extrabold ${scene.dark ? 'text-white' : 'text-plum-500'}`}>30歳の最終称号</p>
            <h2
              data-testid="final-title"
              className={`gold-text mt-1 text-[26px] leading-tight font-extrabold lg-short:text-[22px] ${scene.dark ? '[filter:drop-shadow(0_0_6px_rgba(253,230,138,0.6))]' : '[filter:drop-shadow(0_0_3px_rgba(255,255,255,0.95))_drop-shadow(0_0_1px_#fff)]'}`}
            >
              『{result.title}』
            </h2>
            {/* ★は 5 個ずつ 2 段。★10 だけは七色に光る。2 段目は空の背景から白い面にかかるので、空の★は明暗どちらでも見えるグレー */}
            <p
              data-testid="stars"
              aria-label={starsLabel(result.stars)}
              className={`mx-auto mt-1 grid w-max grid-cols-5 text-xl leading-6 tracking-wider ${result.stars >= STAR_SCALE ? 'animate-rainbow' : ''}`}
            >
              {Array.from({ length: STAR_SCALE }, (_, i) => i + 1).map((i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className={i > result.stars ? 'text-zinc-400/45' : result.stars >= STAR_SCALE ? 'text-pink-400' : 'text-amber-400'}
                >
                  ★
                </span>
              ))}
            </p>

            <figure data-testid="voice" className="mt-3 flex items-end gap-2 text-left lg-tiny:mt-1.5">
              <ArtImage
                art={art}
                imageClassName="h-32 w-24 shrink-0 lg:h-40 lg:w-28 lg-short:h-32 lg-short:w-24 lg-tiny:h-24 lg-tiny:w-20 object-contain object-bottom drop-shadow-[0_3px_8px_rgba(74,47,61,0.35)]"
                emojiClassName="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-pink-100 to-amber-100 text-2xl ring-2 ring-white"
              />
              <blockquote className="relative flex-1 rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-[13px] leading-snug font-extrabold text-pink-600 shadow-[0_3px_12px_rgba(244,114,182,0.25)] ring-1 ring-pink-100">
                <p>「{result.voice}」</p>
                <figcaption className="mt-0.5 text-right text-[10px] text-plum-500">― 30歳の私</figcaption>
              </blockquote>
            </figure>
          </div>

          <div className="lg:flex lg:flex-col">
            <div
              data-testid="life-message"
              className="mt-3 lg:mt-0 space-y-0.5 text-[13px] leading-relaxed font-bold text-plum-900 lg-short:space-y-0 lg-short:leading-snug lg-tiny:text-xs"
            >
              {result.message.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>

            <dl data-testid="result-summary" className="mt-3 grid grid-cols-3 gap-1.5 text-[11px] font-extrabold lg-short:mt-2">
              <div className="rounded-xl bg-amber-50 px-1 py-1.5 lg-tiny:py-1">
                <dt className="text-plum-500">総合垢抜け値</dt>
                <dd className="text-base text-plum-900 tabular-nums">{fmt(result.total)}</dd>
              </div>
              <div className="rounded-xl bg-amber-50 px-1 py-1.5 lg-tiny:py-1">
                <dt className="text-plum-500">同世代順位</dt>
                <dd className="text-base text-plum-900 tabular-nums">{fmt(result.peerRank)}位</dd>
              </div>
              <div className="rounded-xl bg-amber-50 px-1 py-1.5 lg-tiny:py-1">
                <dt className="text-plum-500">S ／ A 以上</dt>
                <dd className="text-base text-plum-900 tabular-nums">
                  {result.countS} ／ {result.countA}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-xs font-bold text-plum-500 lg-short:mt-1">
              いちばん輝いたのは {top ? `${top.emoji} ${top.name}` : ''}（{result.top.rank}ランク）
            </p>

            <div className="mt-4 grid grid-cols-3 gap-1.5 lg-short:mt-2">
              <button
                type="button"
                onClick={onShareX}
                className="rounded-full bg-zinc-900 px-1 py-2 text-[11px] font-extrabold whitespace-nowrap min-[400px]:text-xs text-white shadow-[0_3px_0_#000] active:translate-y-0.5"
              >
                𝕏 でシェア
              </button>
              <button
                type="button"
                onClick={onShareLine}
                className="rounded-full bg-[#06C755] px-1 py-2 text-[11px] font-extrabold whitespace-nowrap min-[400px]:text-xs text-white shadow-[0_3px_0_#04903d] active:translate-y-0.5"
              >
                LINE で送る
              </button>
              <button
                type="button"
                onClick={onShareOther}
                className="rounded-full bg-white px-1 py-2 text-[11px] font-extrabold whitespace-nowrap min-[400px]:text-xs text-plum-900 shadow-[0_3px_0_#e9d5ff] ring-1 ring-violet-200 active:translate-y-0.5"
              >
                📤 共有・コピー
              </button>
              {onInquiry && (
                <InquiryButton
                  unread={inquiryUnread}
                  onClick={onInquiry}
                  className="col-span-3 bg-white py-1.5 text-plum-900 shadow-[0_3px_0_#bae6fd] ring-1 ring-sky-200"
                />
              )}
            </div>
            <p role="status" className="mt-1 h-4 text-[11px] font-extrabold text-pink-500">
              {copyStatus === 'copied' && 'コピーしました！'}
              {copyStatus === 'failed' && <span className="text-red-600">コピーできませんでした</span>}
            </p>

            <button
              type="button"
              onClick={onRestart}
              disabled={busy}
              className="mt-2 mb-1 rounded-full bg-pink-500 px-6 py-2.5 lg:self-center lg-short:mt-0.5 lg-short:py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#be185d] active:translate-y-0.5 disabled:opacity-50"
            >
              👶 もう一度人生を始める
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

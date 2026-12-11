import { EFFECT_BOOK, EFFECT_IDS, type EffectId } from '../domain/effectBook';

interface Props {
  seen: readonly EffectId[];
  /** 見た演出をもう一度見る（なければボタンを出さない） */
  onPlay?: (id: EffectId) => void;
}

/**
 * 🎬 演出図鑑（アルバムのタブ）：25 種の演出のうち、出会ったものは名前と「▶ 見る」、
 * まだのものは「？？？」とヒント。全部集めると 6 人目のキャラが解放される
 */
export function EffectBook({ seen, onPlay }: Props) {
  const count = seen.length;
  const total = EFFECT_IDS.length;
  return (
    <section aria-label="演出図鑑">
      <div className="flex items-center gap-3">
        <p className="text-sm font-extrabold tabular-nums" data-testid="effect-progress">
          演出 {count}/{total}
        </p>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-pink-400" style={{ width: `${Math.round((count / total) * 100)}%` }} />
        </div>
      </div>
      <p className="mt-1 text-[11px] text-ink-soft">全部集めると、新しいキャラ＆テーマカラーが解放されます。見た演出は、ここで何度でも見返せます。</p>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {EFFECT_BOOK.map((e) => {
          const has = seen.includes(e.id);
          return (
            <li
              key={e.id}
              data-testid={`effect-${e.id}`}
              data-seen={has ? 'true' : 'false'}
              className={`flex items-center gap-2.5 rounded-2xl p-2.5 ring-1 ${has ? 'bg-night-900 ring-white/10' : 'bg-night-900/60 ring-white/5'}`}
            >
              <span aria-hidden="true" className={`text-2xl leading-none ${has ? '' : 'opacity-40 grayscale'}`}>
                {has ? e.emoji : '❔'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold">{has ? e.label : '？？？'}</span>
                {!has && <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">ヒント：{e.hint}</span>}
              </span>
              {has && onPlay && (
                <button
                  type="button"
                  onClick={() => onPlay(e.id)}
                  aria-label={`${e.label}を見る`}
                  className="shrink-0 rounded-full bg-pink-500 px-2.5 py-1 text-[11px] font-extrabold text-white"
                >
                  ▶ 見る
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

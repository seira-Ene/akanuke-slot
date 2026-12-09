import { bestStatOf, peerLabelOf, type LifeRecord } from '../domain/album';
import { catalogOf, resultArt, type ArtLibrary } from '../domain/art';
import { isMonster, MONSTER_ROUTE_LABEL } from '../domain/heroine';
import { TIME_SLIP_BADGE } from '../domain/timeslip';
import { toRank } from '../domain/rank';
import type { Category } from '../domain/types';
import { ArtImage } from './ArtImage';

interface Props {
  lives: readonly LifeRecord[];
  categories: readonly Category[];
  art: ArtLibrary;
  onOpen: (life: LifeRecord) => void;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 終えた日（例「2026/12/24」）。ゴールしたまま始め直していなければ「ゴールしたばかり」 */
function finishedLabel(at: string | null): string {
  if (at === null) return 'ゴールしたばかり';
  return new Date(at).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' });
}

/** 成長アルバムの一覧：終えた人生ごとのカード（新しい順）。タップで詳細 */
export function AlbumView({ lives, categories, art, onOpen }: Props) {
  if (lives.length === 0) {
    return (
      <p
        data-testid="album-empty"
        className="rounded-2xl bg-night-900/85 p-6 text-center text-sm font-bold text-ink-soft ring-1 ring-white/10"
      >
        📖 30歳まで育てると、ここに人生が残ります
      </p>
    );
  }
  return (
    <ul aria-label="アルバム" className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:content-start">
      {lives.map((life) => {
        const best = bestStatOf(life.stats);
        const bestName = categories.find((c) => c.id === best)?.name ?? best;
        return (
          <li key={life.cycle}>
            <button
              type="button"
              onClick={() => onOpen(life)}
              aria-label={`${life.cycle + 1}周目の人生：${isMonster(life.heroine) ? `${MONSTER_ROUTE_LABEL} ` : ''}${life.timeSlip !== null ? `${TIME_SLIP_BADGE[life.timeSlip]} ` : ''}『${life.title}』 ★${life.stars} / ${life.starScale}（くわしく見る）`}
              className="flex w-full items-center gap-3 rounded-2xl bg-night-900/85 p-3 text-left shadow-[0_6px_18px_rgba(0,0,0,0.35)] ring-1 ring-white/10 transition hover:ring-pink-300/50"
            >
              <span className="flex h-20 w-14 shrink-0 items-end justify-center">
                <ArtImage
                  art={resultArt(catalogOf(art, life.heroine), life.stars, life.starScale, life.heroine)}
                  decorative
                  imageClassName="h-20 w-14 object-contain object-bottom"
                  emojiClassName="flex size-12 items-center justify-center rounded-full bg-white/10 text-2xl ring-1 ring-white/20"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1">
                    <span className="rounded-full bg-violet-500/25 px-2 py-0.5 text-[11px] font-extrabold text-violet-200">
                      {life.cycle + 1}周目
                    </span>
                    {isMonster(life.heroine) && (
                      <span data-testid="album-monster" aria-hidden="true" className="text-sm">
                        👹
                      </span>
                    )}
                    {life.timeSlip !== null && (
                      <span data-testid="album-slip" aria-hidden="true" className="text-sm">
                        {life.timeSlip === 'rainbow' ? '🌈⏳' : '⏳'}
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-bold text-ink-soft">{finishedLabel(life.finishedAt)}</span>
                </span>
                <span className="mt-1 block truncate text-base font-extrabold text-amber-200">『{life.title}』</span>
                <span aria-hidden="true" className="block text-sm font-extrabold text-amber-400">
                  ★{life.stars}
                  <span className="text-[11px] text-ink-soft"> / {life.starScale}</span>
                </span>
                <span className="mt-0.5 block text-[11px] font-bold text-ink-soft">
                  総合 {fmt(life.total)}／同世代{peerLabelOf(life)}人中 {fmt(life.peerRank)}位
                </span>
                <span className="block text-[11px] font-bold text-pink-200">
                  いちばん輝いた：{bestName}（{toRank(life.stats[best])}）
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

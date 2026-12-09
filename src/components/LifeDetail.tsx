import { peerLabelOf, type LifeRecord, type LifeTrack } from '../domain/album';
import { catalogOf, resultArt, type ArtLibrary } from '../domain/art';
import { isMonster, MONSTER_ROUTE_LABEL } from '../domain/heroine';
import { CHANCE_AURA } from '../domain/chance';
import { lifeStageOf } from '../domain/life';
import { toRank } from '../domain/rank';
import { starsLabel } from '../domain/result';
import { TIME_SLIP_BADGE, TIME_SLIP_REVEAL } from '../domain/timeslip';
import { STAT_IDS, type Category } from '../domain/types';
import { ArtImage } from './ArtImage';
import { TotalChart, type ChartPoint } from './TotalChart';

interface Props {
  life: LifeRecord;
  categories: readonly Category[];
  /** 各年齢の軌跡（読み込み中は null） */
  track: LifeTrack | null;
  art: ArtLibrary;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** アルバムの詳細：0〜30 歳の総合値のグラフ、2 歳ごとの成長ストーリー、ゾーン・ミッション、最終のランク */
export function LifeDetail({ life, categories, track, art }: Props) {
  const start: ChartPoint[] = track === null || track.startTotal === null ? [] : [{ age: 0, total: track.startTotal, loop: 0 }];
  const points: ChartPoint[] = track ? [...start, ...track.steps.map((s): ChartPoint => ({ age: s.age, total: s.total, loop: s.loop }))] : [];
  const missions = track ? track.steps.filter((s) => s.missionResult !== null) : [];
  const zones = track ? track.steps.filter((s) => s.chance !== null).length : 0;
  const kakuhens = track ? track.steps.filter((s) => s.kakuhen).length : 0;
  const awakenings = track ? track.steps.filter((s) => s.awakening).length : 0;
  return (
    <article
      aria-label={`${life.cycle + 1}周目の人生`}
      className="flex flex-col gap-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] lg:gap-5"
    >
      {/* PC（lg 以上）は 2 列：左に称号・30 歳のステータス・推移のグラフ、右に 2 歳ごとの成長（右の列の中だけスクロール） */}
      <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-3 lg:overflow-y-auto">
        <header className="flex items-end gap-3 rounded-2xl bg-night-900/85 p-3 ring-1 ring-white/10">
          <ArtImage
            art={resultArt(catalogOf(art, life.heroine), life.stars, life.starScale, life.heroine)}
            imageClassName="h-28 w-20 shrink-0 object-contain object-bottom"
            emojiClassName="flex size-14 shrink-0 items-center justify-center rounded-full bg-white/10 text-3xl ring-1 ring-white/20"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-violet-200">
              {life.cycle + 1}周目の人生
              {isMonster(life.heroine) && <span className="ml-1.5 text-fuchsia-200">{MONSTER_ROUTE_LABEL}</span>}
              {life.timeSlip !== null && <span className="ml-1.5 text-amber-200">{TIME_SLIP_BADGE[life.timeSlip]}</span>}
            </p>
            <h2 className="text-lg leading-tight font-extrabold text-amber-200">『{life.title}』</h2>
            <p aria-label={starsLabel(life.stars, life.starScale)} className="text-base font-extrabold text-amber-400">
              ★{life.stars}
              <span className="text-xs text-ink-soft"> / {life.starScale}</span>
            </p>
            <p className="text-[11px] font-bold text-ink-soft">
              総合 {fmt(life.total)}／同世代{peerLabelOf(life)}人中 {fmt(life.peerRank)}位
            </p>
          </div>
        </header>

        <section aria-label="30歳のステータス" className="rounded-2xl bg-night-900/85 p-3 ring-1 ring-white/10">
          <h3 className="mb-1.5 text-xs font-extrabold text-ink-soft">30歳のステータス</h3>
          <ul className="grid grid-cols-3 gap-1.5">
            {STAT_IDS.map((id) => {
              const c = categories.find((x) => x.id === id);
              return (
                <li key={id} className="flex flex-col items-center rounded-lg bg-night-800 px-1 py-1 text-[11px] font-bold text-ink">
                  <span className="whitespace-nowrap">
                    <span aria-hidden="true">{c?.emoji} </span>
                    {c?.name ?? id}
                  </span>
                  <span className="flex items-baseline gap-1">
                    <span className="text-base leading-tight font-extrabold text-pink-200">{toRank(life.stats[id])}</span>
                    {id === life.strong && <span className="text-[9px] text-pink-300">得意</span>}
                    {id === life.weak && <span className="text-[9px] text-ink-soft">苦手</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {track !== null && track.steps.length > 0 && (
          <section aria-label="成長の軌跡" className="rounded-2xl bg-night-900/85 p-3 ring-1 ring-white/10">
            <h3 className="mb-1 text-xs font-extrabold text-ink-soft">総合垢抜け値の推移</h3>
            <TotalChart points={points} />
            <p className="mt-1 text-[11px] font-bold text-ink-soft">
              チャンスゾーン {zones}回／特別ミッション{' '}
              {missions.length === 0
                ? 'なし'
                : `${missions.filter((m) => m.missionResult === 'success').length}勝${missions.filter((m) => m.missionResult === 'failure').length}敗`}
              ／🔥 確変 {kakuhens}回{awakenings > 0 && `／⚡ 覚醒ゾーン ${awakenings}回`}
            </p>
          </section>
        )}
      </div>

      {track === null ? (
        <p role="status" className="text-center text-sm text-ink-soft">
          成長の記録を読み込み中…
        </p>
      ) : track.steps.length === 0 ? (
        <p className="rounded-2xl bg-night-900/85 p-4 text-center text-xs font-bold text-ink-soft ring-1 ring-white/10">
          この人生の成長の記録は残っていません
        </p>
      ) : (
        <ol aria-label="2歳ごとの成長" className="flex flex-col gap-2 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          {track.steps.map((s) => (
            <li
              key={`${s.loop}-${s.age}`}
              data-testid="life-step"
              data-loop={s.loop}
              className={`rounded-xl px-3 py-2 ring-1 ${s.loop === 1 ? 'bg-amber-950/50 ring-amber-300/30' : 'bg-night-900/85 ring-white/10'}`}
            >
              <p className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-pink-200">
                  {s.loop === 1 && <span className="mr-1 text-amber-300">⏳2回目の</span>}
                  {s.age}歳（{lifeStageOf(s.age).name}）
                </span>
                <span className="text-ink-soft">
                  総合 {fmt(s.total)}{' '}
                  <span className={s.gain >= 0 ? 'text-emerald-300' : 'text-violet-300'}>
                    {s.gain >= 0 ? '+' : '−'}
                    {fmt(Math.abs(s.gain))}
                  </span>
                </span>
              </p>
              <p className="mt-0.5 text-[13px] leading-snug text-ink">{s.story}</p>
              {s.accident && <p className="mt-0.5 text-[12px] leading-snug font-bold text-violet-200">⚡ {s.accident}</p>}
              {(s.timeSlip === 'gold' || s.timeSlip === 'rainbow') && (
                <p className="mt-1 text-[12px] leading-snug font-extrabold text-amber-200">
                  {TIME_SLIP_REVEAL[s.timeSlip].title} {TIME_SLIP_REVEAL[s.timeSlip].sub}
                </p>
              )}
              {(s.chance !== null || s.missionResult !== null || s.kakuhen || s.premium || s.awakening) && (
                <p className="mt-1 flex flex-wrap gap-1 text-[10px] font-extrabold">
                  {s.awakening && (
                    <span className="rounded-full bg-gradient-to-r from-indigo-600/50 to-cyan-500/40 px-2 py-0.5 text-cyan-100">
                      ⚡ 覚醒ゾーン
                    </span>
                  )}
                  {s.kakuhen && (
                    <span className="rounded-full bg-gradient-to-r from-red-600/40 to-orange-500/40 px-2 py-0.5 text-orange-100">
                      🔥 確変
                    </span>
                  )}
                  {s.premium && <span className="rounded-full bg-pink-500/25 px-2 py-0.5 text-pink-100">👑 PREMIUM</span>}
                  {s.chance !== null && (
                    <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-200">
                      🌀 チャンスゾーン（{CHANCE_AURA[s.chance].color}）
                    </span>
                  )}
                  {s.missionResult === 'success' && (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-200">🎉 ミッション達成 +{s.bonus}</span>
                  )}
                  {s.missionResult === 'failure' && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-ink-soft">ミッション失敗</span>
                  )}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

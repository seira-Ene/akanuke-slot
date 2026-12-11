import { HOT_EVENT_LABEL, type AutoMode, type HotEvent } from '../domain/autoplay';

interface Props {
  auto: AutoMode;
  /** 熱い回（PREMIUM・確変突入・覚醒ゾーン・タイムスリップ）でオートを止めるか */
  stopOnHot: boolean;
  /** 熱い回で止めたとき、その回の出来事（「〇〇！オートを止めました」） */
  stoppedBy: HotEvent | null;
  onNormal: () => void;
  onFast: () => void;
  onToggleStopOnHot: () => void;
}

/** オートプレイの操作：「▶ オート」（演出をぜんぶ見る）・「⏩ 高速」（演出を飛ばす）・「🔥で止める」。回している間は押すと止まる */
export function AutoPlayBar({ auto, stopOnHot, stoppedBy, onNormal, onFast, onToggleStopOnHot }: Props) {
  const pill = 'shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold whitespace-nowrap ring-1 shadow-sm';
  return (
    <div className="flex flex-col items-center gap-1">
      <div role="group" aria-label="オートプレイ" className="flex flex-wrap justify-center gap-1.5">
        <button
          type="button"
          onClick={onNormal}
          aria-pressed={auto === 'normal'}
          className={`${pill} ${auto === 'normal' ? 'bg-pink-400 text-night-950 ring-pink-200' : 'bg-night-800 text-pink-200 ring-pink-300/40'}`}
        >
          {auto === 'normal' ? '⏸ オート中' : '▶ オート'}
        </button>
        <button
          type="button"
          onClick={onFast}
          aria-pressed={auto === 'fast'}
          className={`${pill} ${auto === 'fast' ? 'bg-sky-300 text-night-950 ring-sky-100' : 'bg-night-800 text-sky-200 ring-sky-300/40'}`}
        >
          {auto === 'fast' ? '⏸ 高速中' : '⏩ 高速オート'}
        </button>
        <button
          type="button"
          onClick={onToggleStopOnHot}
          aria-pressed={stopOnHot}
          aria-label="熱い演出でオートを止める"
          title="PREMIUM・確変突入・覚醒ゾーン・タイムスリップでオートを止める"
          className={`${pill} ${stopOnHot ? 'bg-amber-400/25 text-amber-200 ring-amber-300/60' : 'bg-night-900/70 text-ink-soft ring-white/10'}`}
        >
          🔥で止める {stopOnHot ? 'ON' : 'OFF'}
        </button>
      </div>
      {stoppedBy !== null && auto === 'off' && (
        <p role="status" className="text-[11px] font-extrabold text-amber-200">
          {HOT_EVENT_LABEL[stoppedBy]}！ オートを止めました
        </p>
      )}
    </div>
  );
}

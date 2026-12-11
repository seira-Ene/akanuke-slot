interface Props {
  kind: 'se' | 'bgm';
  enabled: boolean;
  onToggle: () => void;
}

const LABEL = {
  se: { name: '効果音', on: '🔊', off: '🔇' },
  bgm: { name: 'BGM', on: '🎵', off: '🎵' },
} as const;

/**
 * 効果音・BGM の ON/OFF 切り替え。ボタンの並び（アルバム・✉・📲・効果音・BGM）が 1 行に入るよう、
 * スマホと PC の狭い列（lg〜xl）では名前を隠して「🔊 ON」「🎵 ON」にする（読み上げの名前は aria-label）
 */
export function AudioToggle({ kind, enabled, onToggle }: Props) {
  const l = LABEL[kind];
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label={l.name}
      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.3)] ring-1 transition ${
        enabled ? 'bg-night-800 text-pink-300 ring-pink-400/40' : 'bg-night-900/70 text-ink-soft ring-white/10'
      }`}
    >
      <span aria-hidden="true" className={enabled ? '' : 'opacity-40 grayscale'}>
        {enabled ? l.on : l.off}{' '}
      </span>
      <span className="max-md:hidden lg:max-xl:hidden">{l.name} </span>
      {enabled ? 'ON' : 'OFF'}
    </button>
  );
}

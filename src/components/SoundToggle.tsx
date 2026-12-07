interface Props {
  enabled: boolean;
  onToggle: () => void;
}

/** 効果音の ON/OFF 切り替え */
export function SoundToggle({ enabled, onToggle }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label="効果音"
      className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold shadow-[0_2px_8px_rgba(181,140,255,0.2)] transition ${
        enabled ? 'bg-white text-pink-500' : 'bg-white/60 text-plum-500'
      }`}
    >
      <span aria-hidden="true">{enabled ? '🔊' : '🔇'} </span>効果音 {enabled ? 'ON' : 'OFF'}
    </button>
  );
}

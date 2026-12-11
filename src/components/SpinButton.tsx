interface Props {
  onSpin: () => void;
  disabled: boolean;
  /** 同期している間（「準備中…」と出して押せない） */
  preparing?: boolean;
}

/** 大きな丸い「回す」ボタン（押すたびに 2 歳進む） */
export function SpinButton({ onSpin, disabled, preparing = false }: Props) {
  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onSpin}
        disabled={disabled}
        className="relative flex size-28 short:size-24 md:size-32 lg:size-40 lg:text-3xl flex-col items-center justify-center rounded-full bg-gradient-to-b from-amber-200 to-amber-400 text-2xl font-extrabold tracking-widest text-amber-900 shadow-[0_6px_0_#c98600,0_10px_20px_rgba(0,0,0,0.15)] transition active:translate-y-1 active:shadow-[0_2px_0_#c98600] disabled:opacity-50 disabled:grayscale-[40%]"
      >
        {preparing ? <span className="text-base tracking-normal lg:text-xl">準備中…</span> : '回す'}
      </button>
    </div>
  );
}

interface Props {
  onSpin: () => void;
  disabled: boolean;
  /** 押せない理由（あれば表示する） */
  reason: string | null;
  boost: boolean;
}

/** 大きな丸い「回す」ボタン */
export function SpinButton({ onSpin, disabled, reason, boost }: Props) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onSpin}
        disabled={disabled}
        aria-describedby={reason ? 'spin-reason' : undefined}
        className="relative flex size-28 flex-col items-center justify-center rounded-full bg-gradient-to-b from-amber-200 to-amber-400 text-2xl font-extrabold tracking-widest text-amber-900 shadow-[0_6px_0_#c98600,0_10px_20px_rgba(0,0,0,0.15)] transition active:translate-y-1 active:shadow-[0_2px_0_#c98600] disabled:opacity-50 disabled:grayscale-[40%]"
      >
        回す
        {boost && <span className="mt-0.5 text-[10px] tracking-normal text-pink-600">🌈 虹UP中</span>}
      </button>
      {reason && (
        <p id="spin-reason" className="text-center text-xs font-bold text-plum-500">
          {reason}
        </p>
      )}
    </div>
  );
}

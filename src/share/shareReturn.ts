import { useEffect, useMemo, useRef } from 'react';

/**
 * シェアで解放する（🌿 フレッシュ・ミント）ときの判定。
 * ボタンを押しただけでは解放せず、外のアプリ・タブが開いて画面が隠れ（hidden）、そのあと戻ってきた（visible）ら、
 * 少し間をおいて（SHARE_RETURN_DELAY_MS）解放する。コピーでは画面が隠れないので解放しない。
 * 状態の移り変わりは純粋関数で、document の visibilitychange を見るのは useShareReturn だけ
 */

/** 押してから、この時間のうちに画面が隠れなければ待つのをやめる（ポップアップが止められたときに、あとの別のタブ切り替えで解放しない） */
export const SHARE_ARM_MS = 60_000;
/** 戻ってきてから解放・お祝いを出すまで */
export const SHARE_RETURN_DELAY_MS = 1_500;

export type ShareWatch =
  /** 待っていない */
  | { readonly status: 'idle' }
  /** シェアのボタンを押した（at：押した時刻） */
  | { readonly status: 'armed'; readonly at: number }
  /** 外のアプリ・タブへ出た */
  | { readonly status: 'left' };

export const IDLE_WATCH: ShareWatch = { status: 'idle' };

/** シェアのボタンを押した（もう外へ出ているときはそのまま） */
export function armShare(w: ShareWatch, now: number): ShareWatch {
  return w.status === 'left' ? w : { status: 'armed', at: now };
}

/** シェアが外へ出ずに終わった（共有シートを閉じた・開けずにコピーにした）。もう外へ出ていたら取り消さない */
export function cancelShare(w: ShareWatch): ShareWatch {
  return w.status === 'armed' ? IDLE_WATCH : w;
}

/** 画面の見え方が変わった。returned が true なら「外へ出て、戻ってきた」 */
export function stepShareWatch(
  w: ShareWatch,
  visibility: 'hidden' | 'visible',
  now: number,
): { readonly next: ShareWatch; readonly returned: boolean } {
  if (visibility === 'hidden') {
    if (w.status === 'armed') return { next: now - w.at <= SHARE_ARM_MS ? { status: 'left' } : IDLE_WATCH, returned: false };
    return { next: w, returned: false };
  }
  if (w.status === 'left') return { next: IDLE_WATCH, returned: true };
  return { next: w, returned: false };
}

/**
 * 外へ出て戻ってきたら、SHARE_RETURN_DELAY_MS 後に onReturn を呼ぶ。
 * 返す arm をシェアのボタン（外を開く直前）で、cancel を外へ出ずに終わったときに呼ぶ
 */
export function useShareReturn(onReturn: () => void) {
  const watch = useRef<ShareWatch>(IDLE_WATCH);
  const callback = useRef(onReturn);
  useEffect(() => {
    callback.current = onReturn;
  });

  useEffect(() => {
    let timer: number | null = null;
    const onChange = () => {
      const r = stepShareWatch(watch.current, document.visibilityState === 'hidden' ? 'hidden' : 'visible', Date.now());
      watch.current = r.next;
      if (!r.returned) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        callback.current();
      }, SHARE_RETURN_DELAY_MS);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => {
      document.removeEventListener('visibilitychange', onChange);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  return useMemo(
    () => ({
      arm: () => {
        watch.current = armShare(watch.current, Date.now());
      },
      cancel: () => {
        watch.current = cancelShare(watch.current);
      },
    }),
    [],
  );
}

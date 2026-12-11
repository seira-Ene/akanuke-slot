import { describe, expect, it } from 'vitest';
import { armShare, cancelShare, IDLE_WATCH, SHARE_ARM_MS, stepShareWatch, type ShareWatch } from './shareReturn';

/** 見え方の変化を順に当てて、戻ってきた回数を数える */
function run(start: ShareWatch, steps: readonly ['hidden' | 'visible', number][]): { watch: ShareWatch; returned: number } {
  let watch = start;
  let returned = 0;
  for (const [v, at] of steps) {
    const r = stepShareWatch(watch, v, at);
    watch = r.next;
    if (r.returned) returned++;
  }
  return { watch, returned };
}

describe('シェアの解放の判定（外へ出て戻ってきたか）', () => {
  it('押す → 画面が隠れる → 戻る で「戻ってきた」。そのあとは待つのをやめる', () => {
    const armed = armShare(IDLE_WATCH, 1_000);
    const r = run(armed, [
      ['hidden', 1_500],
      ['visible', 9_000],
    ]);
    expect(r.returned).toBe(1);
    expect(r.watch).toEqual(IDLE_WATCH);
    // もう一度出入りしても、押していなければ何もしない
    expect(run(r.watch, [['hidden', 10_000], ['visible', 11_000]]).returned).toBe(0);
  });

  it('押さずに隠れて戻っただけでは「戻ってきた」にならない', () => {
    expect(run(IDLE_WATCH, [['hidden', 0], ['visible', 100]]).returned).toBe(0);
  });

  it('押しただけ（画面が隠れない）では何も起きない', () => {
    const r = run(armShare(IDLE_WATCH, 0), [['visible', 500]]);
    expect(r.returned).toBe(0);
    expect(r.watch.status).toBe('armed');
  });

  it(`押してから ${SHARE_ARM_MS / 1000} 秒を過ぎてから隠れたときは、待つのをやめる（ポップアップが止められたときなど）`, () => {
    const late = run(armShare(IDLE_WATCH, 0), [['hidden', SHARE_ARM_MS + 1], ['visible', SHARE_ARM_MS + 5_000]]);
    expect(late.returned).toBe(0);
    expect(late.watch).toEqual(IDLE_WATCH);
    const justInTime = run(armShare(IDLE_WATCH, 0), [['hidden', SHARE_ARM_MS], ['visible', SHARE_ARM_MS + 5_000]]);
    expect(justInTime.returned).toBe(1);
  });

  it('共有シートを閉じた（cancel）ら待つのをやめる。もう外へ出ていたら取り消さない', () => {
    expect(cancelShare(armShare(IDLE_WATCH, 0))).toEqual(IDLE_WATCH);
    const left: ShareWatch = { status: 'left' };
    expect(cancelShare(left)).toBe(left);
    // 外にいる間にもう一度押しても、外へ出たまま
    expect(armShare(left, 5_000)).toBe(left);
  });
});

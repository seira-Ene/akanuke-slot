import type { Rarity } from '../domain/types';
import { completeNotes, revealDelay, revealNotes, spinStartNotes, toggleOnNotes, type Note } from './schedule';

/** 画面から効果音を鳴らす窓口。テストでは呼ばれた内容を記録する偽物に差し替える */
export interface SoundPlayer {
  /** ユーザーのクリックの中で呼ぶ。初回に AudioContext を作り、止まっていれば再開する（自動再生制限への対応） */
  unlock(): void;
  /** 「回す」を押したとき：スタート音とリール回転音 */
  startSpin(): void;
  /** 結果を出すとき：6 マスの停止音（表示順のレアリティ）と、ランクアップならファンファーレ */
  revealSpin(rarities: readonly Rarity[], rankUp: boolean): void;
  /** アクションを完了したとき */
  complete(): void;
  /** 効果音を ON にしたとき */
  toggledOn(): void;
}

/** 何も鳴らさない（テスト・AudioContext がない環境用） */
export const silentSoundPlayer: SoundPlayer = {
  unlock() {},
  startSpin() {},
  revealSpin() {},
  complete() {},
  toggledOn() {},
};

/** Web Audio API で合成音を鳴らす。音声ファイルは使わない */
export function createWebAudioPlayer(): SoundPlayer {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let spinStartedAt = -Infinity;

  function unlock() {
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return;
    if (ctx === null) {
      ctx = new window.AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  }

  function play(notes: readonly Note[], offset = 0) {
    if (ctx === null || master === null) return;
    const t0 = ctx.currentTime + 0.01 + offset;
    for (const n of notes) {
      const start = t0 + n.at;
      const end = start + n.dur;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, start);
      if (n.slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(n.slideTo, end);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(n.gain, start + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(env);
      env.connect(master);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }

  return {
    unlock,
    startSpin() {
      if (ctx === null) return;
      spinStartedAt = ctx.currentTime;
      play(spinStartNotes());
    },
    revealSpin(rarities, rankUp) {
      if (ctx === null) return;
      play(revealNotes(rarities, rankUp, revealDelay(ctx.currentTime - spinStartedAt)));
    },
    complete() {
      play(completeNotes());
    },
    toggledOn() {
      play(toggleOnNotes());
    },
  };
}

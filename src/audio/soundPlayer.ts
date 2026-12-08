import type { Rarity } from '../domain/types';
import { bgmLoopDuration, bgmTrackNotes, type BgmTrack } from './bgm';
import { cueNotes, cutInNotes, revealDelay, revealNotes, spinStartNotes, toggleOnNotes, type Cue, type Note } from './schedule';

/** 画面から効果音・BGM を鳴らす窓口。テストでは呼ばれた内容を記録する偽物に差し替える */
export interface SoundPlayer {
  /** ユーザーのクリックの中で呼ぶ。初回に AudioContext を作り、止まっていれば再開する（自動再生制限への対応） */
  unlock(): void;
  /** 「回す」を押したとき：スタート音とリール回転音 */
  startSpin(): void;
  /**
   * 結果を出すとき：6 マスの停止音（表示順・止まった時点で見せるレアリティ）と、ランクアップならファンファーレ。
   * delay は最初のマスが止まるまでの秒（省略時は「回す」からの経過時間で決める）
   */
  revealSpin(rarities: readonly Rarity[], rankUp: boolean, delay?: number): void;
  /** 演出の合図（予告・キュイン・プレミアム・擬似連・昇格） */
  cue(name: Cue): void;
  /** カットインが出たとき：爆発音とチャイム */
  cutIn(): void;
  /** 効果音を ON にしたとき */
  toggledOn(): void;
  /** BGM を流し始める（流れていれば何もしない）。unlock のあとに呼ぶ */
  startBgm(): void;
  stopBgm(): void;
  /** 流す曲を切り替える（流れていれば短くフェードして次の曲へ。止まっていれば次に流すときの曲を覚える） */
  setBgmTrack(track: BgmTrack): void;
}

/** 何も鳴らさない（テスト・AudioContext がない環境用） */
export const silentSoundPlayer: SoundPlayer = {
  unlock() {},
  startSpin() {},
  revealSpin() {},
  cue() {},
  cutIn() {},
  toggledOn() {},
  startBgm() {},
  stopBgm() {},
  setBgmTrack() {},
};

/** 全体の音量 */
const MASTER_VOLUME = 0.8;
/** BGM 全体の音量（効果音より控えめに） */
const BGM_VOLUME = 0.55;
/** 効果音が鳴っている間、BGM をこの割合まで下げる（ダッキング） */
const DUCK_RATIO = 0.35;
/** 曲を切り替えるときのフェードアウトの長さ（秒） */
const TRACK_FADE = 0.3;

/** Web Audio API で合成音を鳴らす。音声ファイルは使わない */
export function createWebAudioPlayer(): SoundPlayer {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let bgmBus: GainNode | null = null;
  let spinStartedAt = -Infinity;
  let noiseBuffer: AudioBuffer | null = null;

  let bgmPlaying = false;
  let bgmTrack: BgmTrack = 'normal';
  let bgmTimer: ReturnType<typeof setTimeout> | null = null;
  let nextLoopAt = 0;
  const bgmSources = new Set<OscillatorNode>();

  function unlock() {
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return;
    if (ctx === null) {
      const c = new window.AudioContext();
      ctx = c;
      master = c.createGain();
      master.gain.value = MASTER_VOLUME;
      master.connect(c.destination);
      bgmBus = c.createGain();
      bgmBus.gain.value = BGM_VOLUME;
      bgmBus.connect(master);
      // 別のタブに切り替えている間は止める（電池の節約。戻ったら続きから）
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void c.suspend();
        else void c.resume();
      });
    }
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  }

  function play(notes: readonly Note[], dest: AudioNode, t0: number, track?: Set<OscillatorNode>) {
    if (ctx === null) return;
    for (const n of notes) {
      const start = t0 + n.at;
      const end = start + n.dur;
      const env = ctx.createGain();
      if (n.type === 'noise') {
        // ノイズをローパスフィルターに通し、周波数を下げていく（ドーン）
        noiseBuffer ??= makeNoise(ctx);
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(n.freq, start);
        if (n.slideTo !== undefined) filter.frequency.exponentialRampToValueAtTime(n.slideTo, end);
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(n.gain, start + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, end);
        src.connect(filter);
        filter.connect(env);
        env.connect(dest);
        src.start(start);
        src.stop(end + 0.02);
        continue;
      }
      const osc = ctx.createOscillator();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, start);
      if (n.slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(n.slideTo, end);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(n.gain, start + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(env);
      env.connect(dest);
      osc.start(start);
      osc.stop(end + 0.02);
      if (track) {
        track.add(osc);
        osc.onended = () => track.delete(osc);
      }
    }
  }

  function playSe(notes: readonly Note[]) {
    if (ctx === null || master === null) return;
    play(notes, master, ctx.currentTime + 0.01);
  }

  /** 効果音の間だけ BGM を小さくする */
  function duck(seconds: number) {
    if (ctx === null || bgmBus === null) return;
    const t = ctx.currentTime;
    const g = bgmBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(BGM_VOLUME * DUCK_RATIO, t + 0.08);
    g.setValueAtTime(BGM_VOLUME * DUCK_RATIO, t + seconds);
    g.linearRampToValueAtTime(BGM_VOLUME, t + seconds + 0.6);
  }

  /** 鳴らしている・予約済みの BGM の音を after 秒後に止める */
  function stopBgmSources(after: number) {
    const at = ctx === null ? 0 : ctx.currentTime + after;
    for (const osc of bgmSources) {
      try {
        osc.stop(at);
      } catch {
        // まだ始まっていない・止まっているものは無視する
      }
    }
    bgmSources.clear();
  }

  /** 次のループを予約する。先に 1 ループ以上予約済み（タブが裏にあって時間が止まっている等）なら待つ */
  function scheduleLoop() {
    if (!bgmPlaying || ctx === null || bgmBus === null) return;
    const now = ctx.currentTime;
    if (nextLoopAt - now <= 1.5) {
      const start = Math.max(nextLoopAt, now + 0.05);
      play(bgmTrackNotes(bgmTrack), bgmBus, start, bgmSources);
      nextLoopAt = start + bgmLoopDuration(bgmTrack);
    }
    bgmTimer = setTimeout(scheduleLoop, 500);
  }

  return {
    unlock,
    startSpin() {
      if (ctx === null) return;
      spinStartedAt = ctx.currentTime;
      duck(1.6);
      playSe(spinStartNotes());
    },
    revealSpin(rarities, rankUp, delay) {
      if (ctx === null) return;
      const d = delay ?? revealDelay(ctx.currentTime - spinStartedAt);
      duck(d + (rankUp ? 1.8 : 0.8));
      playSe(revealNotes(rarities, rankUp, d));
    },
    cue(name) {
      if (ctx === null) return;
      const notes = cueNotes(name);
      duck(Math.max(...notes.map((n) => n.at + n.dur)) + 0.3);
      playSe(notes);
    },
    cutIn() {
      if (ctx === null) return;
      duck(1.8);
      playSe(cutInNotes());
    },
    toggledOn() {
      playSe(toggleOnNotes());
    },
    startBgm() {
      if (bgmPlaying || ctx === null) return;
      bgmPlaying = true;
      nextLoopAt = 0;
      scheduleLoop();
    },
    stopBgm() {
      bgmPlaying = false;
      if (bgmTimer !== null) clearTimeout(bgmTimer);
      bgmTimer = null;
      stopBgmSources(0);
    },
    setBgmTrack(track) {
      if (track === bgmTrack) return;
      bgmTrack = track;
      if (!bgmPlaying || ctx === null || bgmBus === null) return;
      // 今の曲を 0.3 秒でフェードアウトして止め、すぐ次の曲を頭から流す
      const t = ctx.currentTime;
      const g = bgmBus.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.0001, t + TRACK_FADE);
      g.linearRampToValueAtTime(BGM_VOLUME, t + TRACK_FADE + 0.5);
      stopBgmSources(TRACK_FADE);
      if (bgmTimer !== null) clearTimeout(bgmTimer);
      nextLoopAt = t + TRACK_FADE + 0.05;
      scheduleLoop();
    },
  };
}

/** 1 秒ぶんのホワイトノイズ */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

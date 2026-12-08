import type { Rarity } from '../domain/types';

/**
 * 効果音の「楽譜」。どの時刻に・どの高さの音を・どんな音色で鳴らすかを純粋関数で決める。
 * 実際に鳴らすのは soundPlayer.ts（ここはブラウザ API に依存しないのでテストできる）。
 */
export interface Note {
  /** 鳴らし始める時刻（秒。基準からの相対） */
  readonly at: number;
  readonly freq: number;
  /** 長さ（秒） */
  readonly dur: number;
  /** 音色。noise は爆発音などのためのノイズ（freq はローパスフィルターの周波数） */
  readonly type: OscillatorType | 'noise';
  /** 音量（0〜1） */
  readonly gain: number;
  /** 指定すると、dur の間にこの周波数まで滑らせる */
  readonly slideTo?: number;
}

/** 「回す」を押してからリール回転音が鳴る長さ（秒） */
export const WHIRR_DURATION = 0.4;
/** 6 マスが止まる間隔（秒）。画面の成長値の表示もこの間隔で左上から順に出す */
export const STOP_INTERVAL = 0.11;
/** 回転音のあと、最初のマスが止まるまでの間（秒） */
export const STOP_LEAD = 0.05;

/** 半音 n 個ぶん上げた周波数 */
export const semitone = (freq: number, n: number) => freq * 2 ** (n / 12);

/**
 * 保存が終わって結果を出すとき、最初のマスが止まるまでの遅れ（秒）。
 * 「回す」を押してから elapsed 秒たっている。回転音が鳴り終わるのを待ってから止める。
 */
export function revealDelay(elapsed: number): number {
  return Math.max(0, WHIRR_DURATION - elapsed) + STOP_LEAD;
}

/** i 番目（0 始まり）のマスが止まる時刻（結果を出す時点からの秒） */
export function stopTime(i: number, delay: number): number {
  return delay + i * STOP_INTERVAL;
}

/** スタート音とリール回転音 */
export function spinStartNotes(): Note[] {
  const notes: Note[] = [
    { at: 0, freq: 660, dur: 0.06, type: 'square', gain: 0.05 },
    { at: 0.06, freq: 990, dur: 0.08, type: 'square', gain: 0.05 },
    { at: 0.05, freq: 220, dur: WHIRR_DURATION - 0.05, type: 'sawtooth', gain: 0.025, slideTo: 880 },
  ];
  // カラカラ回る音
  for (let t = 0.08; t < WHIRR_DURATION; t += 0.045) {
    notes.push({ at: t, freq: 1400, dur: 0.02, type: 'triangle', gain: 0.025 });
  }
  return notes;
}

/** i 番目のマスの停止音。左から順に少しずつ音程が上がり、レアリティが高いほど華やか */
export function stopNotes(rarity: Rarity, i: number, at: number): Note[] {
  const base = semitone(392, i * 2); // ソから全音ずつ上がる「タタン、タタン…」
  const thunk: Note = { at, freq: 180, dur: 0.06, type: 'square', gain: 0.05, slideTo: 90 };
  switch (rarity) {
    case 'normal':
      return [thunk, { at, freq: base, dur: 0.09, type: 'triangle', gain: 0.06 }];
    case 'gold':
      return [
        thunk,
        { at, freq: semitone(base, 12), dur: 0.12, type: 'square', gain: 0.045 },
        { at: at + 0.05, freq: semitone(base, 19), dur: 0.16, type: 'triangle', gain: 0.05 },
      ];
    case 'rainbow':
      return [
        thunk,
        ...[0, 4, 7, 12, 16].map(
          (n, k): Note => ({ at: at + k * 0.035, freq: semitone(semitone(base, 12), n), dur: 0.12, type: 'triangle', gain: 0.055 }),
        ),
        { at: at + 0.18, freq: semitone(base, 36), dur: 0.25, type: 'sine', gain: 0.04 },
      ];
  }
}

/** ランクアップのファンファーレ（ド・ミ・ソ・ド → 和音） */
export function fanfareNotes(at: number): Note[] {
  const c5 = 523.25;
  const run = [0, 4, 7, 12].map((n, k): Note => ({ at: at + k * 0.1, freq: semitone(c5, n), dur: 0.12, type: 'square', gain: 0.045 }));
  const chord = [12, 16, 19].map((n): Note => ({ at: at + 0.42, freq: semitone(c5, n), dur: 0.5, type: 'triangle', gain: 0.05 }));
  return [...run, ...chord];
}

/** 結果を出すときの音：6 マスの停止音と、ランクが上がっていればファンファーレ */
export function revealNotes(rarities: readonly Rarity[], rankUp: boolean, delay: number): Note[] {
  const stops = rarities.flatMap((r, i) => stopNotes(r, i, stopTime(i, delay)));
  if (!rankUp) return stops;
  return [...stops, ...fanfareNotes(stopTime(rarities.length - 1, delay) + 0.3)];
}

/** カットインの音：ノイズの爆発音（ドーン）と、キラキラ上がるチャイム、最後に鐘の和音 */
export function cutInNotes(): Note[] {
  const c6 = 1046.5;
  return [
    { at: 0, freq: 4000, dur: 0.7, type: 'noise', gain: 0.09, slideTo: 150 },
    { at: 0, freq: 120, dur: 0.5, type: 'sine', gain: 0.09, slideTo: 38 },
    ...[0, 4, 7, 12, 16, 19].map((n, k): Note => ({ at: 0.12 + k * 0.05, freq: semitone(c6, n), dur: 0.16, type: 'triangle', gain: 0.05 })),
    ...[0, 4, 7].map((n): Note => ({ at: 0.5, freq: semitone(c6, n), dur: 0.8, type: 'sine', gain: 0.045 })),
    { at: 0.5, freq: semitone(c6, 24), dur: 0.6, type: 'sine', gain: 0.03 },
  ];
}

/** 効果音を ON にしたときの確認音 */
export function toggleOnNotes(): Note[] {
  return [
    { at: 0, freq: 880, dur: 0.06, type: 'triangle', gain: 0.05 },
    { at: 0.06, freq: 1320, dur: 0.08, type: 'triangle', gain: 0.05 },
  ];
}

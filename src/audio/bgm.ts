import type { Note } from './schedule';

/**
 * BGM の「楽譜」（明るいポップな育成ゲーム風、8 小節のループ）。曲はこのアプリのオリジナル。
 * コード進行は I – V – vi – IV – I – V – IV – V（ハ長調）。ベース・裏拍のコード・メロディ・やわらかいキックの 4 パート。
 * 効果音の邪魔にならないよう、1 音ずつの音量は BGM_MAX_GAIN 以下にし、さらに soundPlayer で全体を絞る。
 */
export const BGM_TEMPO = 124;
export const BGM_BARS = 8;
const BEAT = 60 / BGM_TEMPO;
/** 1 ループの長さ（秒） */
export const BGM_LOOP_DURATION = BGM_BARS * 4 * BEAT;
/** BGM の 1 音の最大音量（効果音の主な音 0.045〜0.06 より小さく） */
export const BGM_MAX_GAIN = 0.03;

/** MIDI ノート番号 → 周波数（69 = ラ 440Hz、60 = 真ん中のド） */
export const midiToFreq = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** 各小節のコード：ベースの根音と、裏拍で鳴らす和音 */
const CHORDS: readonly { bass: number; triad: readonly number[] }[] = [
  { bass: 48, triad: [60, 64, 67] }, // C
  { bass: 43, triad: [59, 62, 67] }, // G
  { bass: 45, triad: [60, 64, 69] }, // Am
  { bass: 41, triad: [60, 65, 69] }, // F
  { bass: 48, triad: [60, 64, 67] }, // C
  { bass: 43, triad: [59, 62, 67] }, // G
  { bass: 41, triad: [60, 65, 69] }, // F
  { bass: 43, triad: [59, 62, 67] }, // G
];

/** メロディ：[小節内の拍, MIDI, 長さ（拍）] */
const MELODY: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 76, 1], [1, 79, 0.5], [1.5, 76, 0.5], [2, 72, 1], [3, 74, 1]],
  [[0, 74, 1], [1, 71, 0.5], [1.5, 74, 0.5], [2, 79, 1.5]],
  [[0, 72, 0.5], [0.5, 76, 0.5], [1, 81, 1], [2, 79, 0.5], [2.5, 76, 0.5], [3, 72, 1]],
  [[0, 77, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 72, 2]],
  [[0, 76, 0.5], [0.5, 76, 0.5], [1, 79, 1], [2, 81, 0.5], [2.5, 79, 0.5], [3, 76, 1]],
  [[0, 74, 1], [1, 79, 0.5], [1.5, 81, 0.5], [2, 83, 1], [3, 81, 1]],
  [[0, 81, 1], [1, 79, 0.5], [1.5, 77, 0.5], [2, 76, 1], [3, 74, 1]],
  [[0, 74, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 71, 1], [3, 74, 1]],
];

/** 1 ループぶんの BGM（時刻は 0 〜 BGM_LOOP_DURATION 秒） */
export function bgmLoopNotes(): Note[] {
  const notes: Note[] = [];
  CHORDS.forEach((chord, bar) => {
    const t0 = bar * 4 * BEAT;
    // ベース（ボン・ボボン・ボン）
    for (const [beat, n, len] of [
      [0, 0, 0.9],
      [1.5, 12, 0.4],
      [2, 0, 0.9],
      [3, 7, 0.9],
    ] as const) {
      notes.push({ at: t0 + beat * BEAT, freq: midiToFreq(chord.bass + n), dur: len * BEAT, type: 'triangle', gain: 0.03 });
    }
    // 裏拍の和音（チャッ・チャッ）
    for (const beat of [0.5, 1.5, 2.5, 3.5]) {
      for (const m of chord.triad) {
        notes.push({ at: t0 + beat * BEAT, freq: midiToFreq(m), dur: 0.35 * BEAT, type: 'triangle', gain: 0.01 });
      }
    }
    // やわらかいキック（1・3 拍目）
    for (const beat of [0, 2]) {
      notes.push({ at: t0 + beat * BEAT, freq: 140, dur: 0.3 * BEAT, type: 'sine', gain: 0.03, slideTo: 45 });
    }
    // メロディ
    for (const [beat, m, len] of MELODY[bar] ?? []) {
      notes.push({ at: t0 + beat * BEAT, freq: midiToFreq(m), dur: len * BEAT * 0.9, type: 'triangle', gain: 0.022 });
    }
  });
  return notes;
}

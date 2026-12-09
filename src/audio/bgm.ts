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
  [
    [0, 76, 1],
    [1, 79, 0.5],
    [1.5, 76, 0.5],
    [2, 72, 1],
    [3, 74, 1],
  ],
  [
    [0, 74, 1],
    [1, 71, 0.5],
    [1.5, 74, 0.5],
    [2, 79, 1.5],
  ],
  [
    [0, 72, 0.5],
    [0.5, 76, 0.5],
    [1, 81, 1],
    [2, 79, 0.5],
    [2.5, 76, 0.5],
    [3, 72, 1],
  ],
  [
    [0, 77, 1],
    [1, 76, 0.5],
    [1.5, 74, 0.5],
    [2, 72, 2],
  ],
  [
    [0, 76, 0.5],
    [0.5, 76, 0.5],
    [1, 79, 1],
    [2, 81, 0.5],
    [2.5, 79, 0.5],
    [3, 76, 1],
  ],
  [
    [0, 74, 1],
    [1, 79, 0.5],
    [1.5, 81, 0.5],
    [2, 83, 1],
    [3, 81, 1],
  ],
  [
    [0, 81, 1],
    [1, 79, 0.5],
    [1.5, 77, 0.5],
    [2, 76, 1],
    [3, 74, 1],
  ],
  [
    [0, 74, 1],
    [1, 76, 0.5],
    [1.5, 74, 0.5],
    [2, 71, 1],
    [3, 74, 1],
  ],
];

/**
 * BGM の曲。normal：ふつうのルート／monster：隠しルート「モンスター娘」（ミステリアスで妖しいファンタジー調）／
 * monster-kakuhen：モンスター娘ルートで確変（炎のステージ）のあいだの速いアレンジ／
 * awakening：⚡ 覚醒ゾーンの間の、疾走感と高揚感のある特別な曲（どのヒロインでも）
 */
export type BgmTrack = 'normal' | 'monster' | 'monster-kakuhen' | 'awakening';
export const BGM_TRACKS: readonly BgmTrack[] = ['normal', 'monster', 'monster-kakuhen', 'awakening'];

/** モンスター娘の曲のテンポ（妖しくゆったり）と、確変アレンジのテンポ（同じ和音で速く・激しく） */
export const MONSTER_TEMPO = 100;
export const MONSTER_KAKUHEN_TEMPO = 148;
/** 覚醒ゾーンの曲のテンポ（いちばん速い） */
export const AWAKENING_TEMPO = 172;

const TEMPO_OF: Readonly<Record<BgmTrack, number>> = {
  normal: BGM_TEMPO,
  monster: MONSTER_TEMPO,
  'monster-kakuhen': MONSTER_KAKUHEN_TEMPO,
  awakening: AWAKENING_TEMPO,
};

/** その曲の 1 ループの長さ（秒。どの曲も 8 小節） */
export function bgmLoopDuration(track: BgmTrack = 'normal'): number {
  return (BGM_BARS * 4 * 60) / TEMPO_OF[track];
}

/** その曲の 1 ループぶんの音（時刻は 0 〜 bgmLoopDuration 秒） */
export function bgmTrackNotes(track: BgmTrack): Note[] {
  if (track === 'normal') return bgmLoopNotes();
  if (track === 'awakening') return awakeningLoopNotes();
  return monsterLoopNotes(track === 'monster-kakuhen');
}

/**
 * 覚醒ゾーンの曲（オリジナル）。イ短調の i – VI – VII – V（Am – F – G – E）を 2 回、後半はメロディを 1 オクターブ近く上げて盛り上げる。
 * 8 分で刻むオクターブのベース・4 つ打ちのキック・裏拍のハイハット・のこぎり波のリード
 */
const AWAKENING_CHORDS: readonly number[] = [45, 41, 43, 40, 45, 41, 43, 40];

const AWAKENING_MELODY: readonly (readonly (readonly [number, number, number])[])[] = [
  [
    [0, 76, 0.5],
    [0.5, 77, 0.5],
    [1, 76, 0.5],
    [1.5, 72, 0.5],
    [2, 69, 1],
    [3, 72, 0.5],
    [3.5, 76, 0.5],
  ],
  [
    [0, 77, 1],
    [1, 76, 0.5],
    [1.5, 74, 0.5],
    [2, 72, 1],
    [3, 74, 1],
  ],
  [
    [0, 74, 0.5],
    [0.5, 76, 0.5],
    [1, 79, 1],
    [2, 81, 0.5],
    [2.5, 79, 0.5],
    [3, 76, 1],
  ],
  [
    [0, 80, 1.5],
    [1.5, 76, 0.5],
    [2, 83, 1],
    [3, 80, 1],
  ],
  [
    [0, 81, 0.5],
    [0.5, 84, 0.5],
    [1, 81, 0.5],
    [1.5, 79, 0.5],
    [2, 76, 1],
    [3, 79, 0.5],
    [3.5, 81, 0.5],
  ],
  [
    [0, 84, 1],
    [1, 81, 0.5],
    [1.5, 77, 0.5],
    [2, 81, 1],
    [3, 84, 1],
  ],
  [
    [0, 83, 0.5],
    [0.5, 81, 0.5],
    [1, 79, 0.5],
    [1.5, 81, 0.5],
    [2, 83, 1],
    [3, 86, 1],
  ],
  [
    [0, 88, 1],
    [1, 83, 0.5],
    [1.5, 80, 0.5],
    [2, 76, 0.5],
    [2.5, 80, 0.5],
    [3, 83, 1],
  ],
];

function awakeningLoopNotes(): Note[] {
  const beat = 60 / AWAKENING_TEMPO;
  const notes: Note[] = [];
  AWAKENING_CHORDS.forEach((bass, bar) => {
    const t0 = bar * 4 * beat;
    // 8 分で刻むオクターブのベース
    for (let k = 0; k < 8; k++) {
      notes.push({ at: t0 + k * 0.5 * beat, freq: midiToFreq(bass + (k % 2 === 1 ? 12 : 0)), dur: 0.42 * beat, type: 'square', gain: 0.014 });
    }
    // 4 つ打ちのキックと、裏拍のハイハット
    for (let k = 0; k < 4; k++) {
      notes.push({ at: t0 + k * beat, freq: 150, dur: 0.26 * beat, type: 'sine', gain: 0.03, slideTo: 45 });
      notes.push({ at: t0 + (k + 0.5) * beat, freq: 7000, dur: 0.1 * beat, type: 'noise', gain: 0.008 });
    }
    // のこぎり波のリード（三角波を重ねて丸みを出す）
    for (const [b, m, len] of AWAKENING_MELODY[bar] ?? []) {
      notes.push({ at: t0 + b * beat, freq: midiToFreq(m), dur: len * beat * 0.9, type: 'sawtooth', gain: 0.012 });
      notes.push({ at: t0 + b * beat, freq: midiToFreq(m), dur: len * beat * 0.9, type: 'triangle', gain: 0.02 });
    }
  });
  return notes;
}

/**
 * モンスター娘の曲（オリジナル）。ニ短調・和声的短音階（ド♯）で、オルゴールのような分散和音と、
 * 低く揺れるベース、半音でうねるメロディ。進行は Dm – B♭ – Gm – A – Dm – B♭ – E♭（ナポリ風）– A
 */
const MONSTER_CHORDS: readonly { bass: number; triad: readonly number[] }[] = [
  { bass: 38, triad: [62, 65, 69] }, // Dm
  { bass: 34, triad: [62, 65, 70] }, // B♭
  { bass: 43, triad: [62, 67, 70] }, // Gm
  { bass: 45, triad: [61, 64, 69] }, // A
  { bass: 38, triad: [62, 65, 69] }, // Dm
  { bass: 34, triad: [62, 65, 70] }, // B♭
  { bass: 39, triad: [63, 67, 70] }, // E♭
  { bass: 45, triad: [61, 64, 67] }, // A7（ソ）
];

const MONSTER_MELODY: readonly (readonly (readonly [number, number, number])[])[] = [
  [
    [0, 74, 1.5],
    [1.5, 73, 0.5],
    [2, 74, 1],
    [3, 77, 1],
  ],
  [
    [0, 77, 1],
    [1, 76, 0.5],
    [1.5, 74, 0.5],
    [2, 70, 2],
  ],
  [
    [0, 70, 1],
    [1, 72, 0.5],
    [1.5, 74, 0.5],
    [2, 79, 1],
    [3, 77, 1],
  ],
  [
    [0, 76, 1.5],
    [1.5, 74, 0.5],
    [2, 73, 2],
  ],
  [
    [0, 81, 1],
    [1, 80, 0.5],
    [1.5, 81, 0.5],
    [2, 77, 1],
    [3, 74, 1],
  ],
  [
    [0, 77, 1],
    [1, 79, 0.5],
    [1.5, 77, 0.5],
    [2, 74, 1],
    [3, 70, 1],
  ],
  [
    [0, 75, 1],
    [1, 74, 0.5],
    [1.5, 72, 0.5],
    [2, 70, 1],
    [3, 67, 1],
  ],
  [
    [0, 69, 1],
    [1, 73, 1],
    [2, 76, 1],
    [3, 79, 1],
  ],
];

function monsterLoopNotes(kakuhen: boolean): Note[] {
  const beat = 60 / (kakuhen ? MONSTER_KAKUHEN_TEMPO : MONSTER_TEMPO);
  const notes: Note[] = [];
  MONSTER_CHORDS.forEach((chord, bar) => {
    const t0 = bar * 4 * beat;
    if (kakuhen) {
      // 確変：8 分で刻む力強いベースと、毎拍のキック
      for (let k = 0; k < 8; k++) {
        const up = k % 2 === 1 ? 12 : 0;
        notes.push({ at: t0 + k * 0.5 * beat, freq: midiToFreq(chord.bass + up), dur: 0.42 * beat, type: 'square', gain: 0.014 });
      }
      for (let k = 0; k < 4; k++) notes.push({ at: t0 + k * beat, freq: 150, dur: 0.28 * beat, type: 'sine', gain: 0.03, slideTo: 45 });
    } else {
      // ゆったり揺れるベース（1・3 拍目）
      for (const [b, n] of [
        [0, 0],
        [2, 7],
      ] as const) {
        notes.push({ at: t0 + b * beat, freq: midiToFreq(chord.bass + n), dur: 1.8 * beat, type: 'sine', gain: 0.03 });
      }
    }
    // オルゴールのような分散和音（8 分で上がっていく）
    const arp = [...chord.triad, (chord.triad[0] ?? 62) + 12];
    for (let k = 0; k < 8; k++) {
      const m = arp[k % arp.length] ?? 74;
      notes.push({ at: t0 + k * 0.5 * beat, freq: midiToFreq(m + 12), dur: 0.4 * beat, type: 'triangle', gain: 0.009 });
    }
    // メロディ（確変は 1 オクターブ上で、のこぎり波を重ねて鋭く）
    for (const [b, m, len] of MONSTER_MELODY[bar] ?? []) {
      notes.push({ at: t0 + b * beat, freq: midiToFreq(m + (kakuhen ? 12 : 0)), dur: len * beat * 0.92, type: 'sine', gain: 0.024 });
      if (kakuhen) notes.push({ at: t0 + b * beat, freq: midiToFreq(m), dur: len * beat * 0.8, type: 'sawtooth', gain: 0.008 });
    }
  });
  return notes;
}

/** 1 ループぶんの BGM（ふつうのルート。時刻は 0 〜 BGM_LOOP_DURATION 秒） */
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

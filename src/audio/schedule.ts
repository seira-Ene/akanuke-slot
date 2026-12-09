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
 * 「回す」を押してから elapsed 秒たっている。回転音（プレミアムの回はプレミアムの演出 hold 秒）が終わるのを待ってから止める。
 */
export function revealDelay(elapsed: number, hold = WHIRR_DURATION): number {
  return Math.max(0, hold - elapsed) + STOP_LEAD;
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
    case 'bad':
      // BAD：低く沈む「ズーン」（主な音より小さく）
      return [
        thunk,
        { at, freq: 150, dur: 0.28, type: 'sawtooth', gain: 0.035, slideTo: 70 },
        { at: at + 0.02, freq: 110, dur: 0.3, type: 'sine', gain: 0.05, slideTo: 55 },
      ];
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
        ...[0, 4, 7, 12, 16].map((n, k): Note => ({
          at: at + k * 0.035,
          freq: semitone(semitone(base, 12), n),
          dur: 0.12,
          type: 'triangle',
          gain: 0.055,
        })),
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

/** 演出の合図の音（予告・先告知・プレミアム・擬似連・後告知・ミッション・ステージ移行・発展ビュー・確変） */
export type Cue =
  | 'flash-blue'
  | 'flash-yellow'
  | 'flash-red'
  | 'flash-rainbow'
  | 'kyuin'
  | 'premium'
  | 'pseudo2'
  | 'pseudo3'
  | 'promote-dark'
  | 'promote'
  | 'omen'
  | 'zone'
  | 'mission-issued'
  | 'mission-success'
  | 'mission-failure'
  | 'shutter'
  | 'debut'
  | 'develop'
  | 'don'
  | 'kakuhen-enter'
  | 'kakuhen-judge'
  | 'kakuhen-continue'
  | 'kakuhen-end'
  | 'monster'
  | 'kore'
  | 'blackout'
  | 'blackout-hit'
  | 'curtain'
  | 'step-blue'
  | 'step-green'
  | 'step-red'
  | 'step-rainbow'
  | 'push'
  | 'push-hit'
  | 'freeze'
  | 'comeback'
  | 'comeback-return'
  | 'vs'
  | 'glass'
  | 'glitch'
  | 'awakening'
  | 'time-slip';

const C6 = 1046.5;
const C5 = 523.25;

/** 上がっていくアルペジオ */
function arpeggio(
  base: number,
  steps: readonly number[],
  at: number,
  step: number,
  type: OscillatorType,
  gain: number,
  dur = 0.12,
): Note[] {
  return steps.map((n, k): Note => ({ at: at + k * step, freq: semitone(base, n), dur, type, gain }));
}

/** 擬似連の「ガコン」と回り直す音。段が上がるほど高い */
function pseudoNotes(level: 2 | 3): Note[] {
  const up = level === 3 ? 7 : 0;
  return [
    { at: 0, freq: 160, dur: 0.08, type: 'square', gain: 0.06, slideTo: 70 },
    { at: 0.1, freq: semitone(220, up), dur: 0.5, type: 'sawtooth', gain: 0.025, slideTo: semitone(880, up) },
    ...arpeggio(semitone(1568, up), level === 3 ? [0, 5, 12] : [0, 5], 0.1, 0.08, 'triangle', 0.045, 0.1),
  ];
}

/** 演出の合図の楽譜。予告は青 → 黄 → 赤 → 虹 の順に音数が増えて派手になる */
export function cueNotes(cue: Cue): Note[] {
  switch (cue) {
    case 'flash-blue':
      return [
        { at: 0, freq: 1320, dur: 0.08, type: 'sine', gain: 0.05 },
        { at: 0.09, freq: 1760, dur: 0.1, type: 'sine', gain: 0.05 },
      ];
    case 'flash-yellow':
      return arpeggio(C6, [0, 4, 7], 0, 0.07, 'triangle', 0.05, 0.1);
    case 'flash-red':
      // 低い「ドン」と、警報のように鳴る高い音
      return [
        { at: 0, freq: 110, dur: 0.3, type: 'square', gain: 0.06, slideTo: 55 },
        ...[0, 1, 2, 3, 4, 5].map((k): Note => ({
          at: 0.05 + k * 0.075,
          freq: k % 2 === 0 ? 1568 : 2093,
          dur: 0.06,
          type: 'triangle',
          gain: 0.045,
        })),
      ];
    case 'flash-rainbow':
      return [
        ...arpeggio(C6, [0, 2, 4, 7, 9, 12, 16, 19], 0, 0.045, 'triangle', 0.05),
        { at: 0.36, freq: semitone(C6, 24), dur: 0.6, type: 'sine', gain: 0.03 },
      ];
    case 'kyuin':
      // キュイン！：高く滑り上がる 2 本と、きらめき
      return [
        { at: 0, freq: 600, dur: 0.35, type: 'sine', gain: 0.07, slideTo: 2600 },
        { at: 0.05, freq: 900, dur: 0.3, type: 'sine', gain: 0.04, slideTo: 3200 },
        { at: 0.36, freq: 3136, dur: 0.12, type: 'triangle', gain: 0.035 },
        { at: 0.42, freq: 3951, dur: 0.16, type: 'triangle', gain: 0.035 },
      ];
    case 'premium':
      // 確定音：爆発 → ファンファーレ → 和音ときらめき（PREMIUM_DURATION の中に収める）
      return [
        { at: 0, freq: 6000, dur: 0.9, type: 'noise', gain: 0.08, slideTo: 300 },
        { at: 0, freq: 90, dur: 0.6, type: 'sine', gain: 0.08, slideTo: 40 },
        ...arpeggio(C5, [0, 4, 7, 12], 0.15, 0.12, 'square', 0.04, 0.14),
        ...[12, 16, 19].map((n): Note => ({ at: 0.7, freq: semitone(C5, n), dur: 0.7, type: 'triangle', gain: 0.045 })),
        { at: 0.7, freq: semitone(C6, 24), dur: 0.7, type: 'sine', gain: 0.03 },
        ...arpeggio(C6, [0, 4, 7, 12, 16, 19, 24], 1.0, 0.04, 'triangle', 0.03),
      ];
    case 'pseudo2':
      return pseudoNotes(2);
    case 'pseudo3':
      return pseudoNotes(3);
    case 'promote-dark':
      // ……（低くうなる音）
      return [
        { at: 0, freq: 70, dur: 0.4, type: 'sine', gain: 0.06 },
        { at: 0.2, freq: 196, dur: 0.2, type: 'triangle', gain: 0.03, slideTo: 98 },
      ];
    case 'promote':
      // 昇格!!：はじける音と、駆け上がるアルペジオ、和音
      return [
        { at: 0, freq: 3000, dur: 0.4, type: 'noise', gain: 0.07, slideTo: 200 },
        ...arpeggio(C6, [0, 4, 7, 12, 16, 19, 24], 0.02, 0.04, 'triangle', 0.05, 0.14),
        ...[0, 4, 7].map((n): Note => ({ at: 0.35, freq: semitone(C6, n), dur: 0.5, type: 'sine', gain: 0.045 })),
      ];
    case 'omen':
      // 前兆：ザワ…（低いうなりと、かすかなきらめき）
      return [
        { at: 0, freq: 98, dur: 0.6, type: 'sine', gain: 0.05, slideTo: 110 },
        { at: 0.1, freq: 2093, dur: 0.15, type: 'triangle', gain: 0.02 },
        { at: 0.3, freq: 2637, dur: 0.2, type: 'triangle', gain: 0.02 },
      ];
    case 'zone':
      // チャンスゾーン突入：駆け上がるサイレン
      return [
        { at: 0, freq: 440, dur: 0.3, type: 'sawtooth', gain: 0.03, slideTo: 1320 },
        { at: 0.28, freq: 1320, dur: 0.12, type: 'square', gain: 0.035 },
        { at: 0.4, freq: 1760, dur: 0.16, type: 'square', gain: 0.035 },
      ];
    case 'mission-issued':
      // ミッション発生：ジャジャーン
      return [
        ...arpeggio(C5, [0, 7], 0, 0.12, 'square', 0.04, 0.1),
        ...[12, 16, 19].map((n): Note => ({ at: 0.26, freq: semitone(C5, n), dur: 0.45, type: 'triangle', gain: 0.045 })),
      ];
    case 'mission-success':
      // ミッション達成：明るいファンファーレ
      return [
        ...arpeggio(C5, [0, 4, 7, 12, 16], 0, 0.08, 'square', 0.04, 0.1),
        ...[12, 16, 19, 24].map((n): Note => ({ at: 0.45, freq: semitone(C5, n), dur: 0.6, type: 'triangle', gain: 0.045 })),
      ];
    case 'mission-failure':
      // ミッション失敗：しょんぼり下がる 2 音
      return [
        { at: 0, freq: 392, dur: 0.2, type: 'triangle', gain: 0.045 },
        { at: 0.22, freq: 330, dur: 0.35, type: 'triangle', gain: 0.045, slideTo: 300 },
      ];
    case 'shutter':
      // シャッター：閉じる「ガシャン」と、開く「シャッ」
      return [
        { at: 0, freq: 2400, dur: 0.18, type: 'noise', gain: 0.07, slideTo: 300 },
        { at: 0.22, freq: 130, dur: 0.12, type: 'square', gain: 0.06, slideTo: 60 },
        { at: 0.24, freq: 5000, dur: 0.1, type: 'noise', gain: 0.05, slideTo: 1200 },
        ...arpeggio(C6, [0, 7, 12], 0.3, 0.06, 'triangle', 0.04, 0.1),
        { at: 0.52, freq: 600, dur: 0.22, type: 'noise', gain: 0.05, slideTo: 5000 },
      ];
    case 'debut':
      // 節目のデビュー帯：シャラーン（上から下りてくる鈴の音と、やわらかい和音）
      return [
        ...arpeggio(semitone(C6, 24), [0, -3, -5, -8, -12, -15, -17, -20], 0, 0.05, 'triangle', 0.035, 0.18),
        ...[0, 4, 7, 11].map((n): Note => ({ at: 0.42, freq: semitone(C5, n + 12), dur: 0.7, type: 'sine', gain: 0.04 })),
      ];
    case 'develop':
      // 発展ビューに切り替わる：吸い込まれるような上昇音と、心臓の鼓動
      return [
        { at: 0, freq: 300, dur: 0.4, type: 'noise', gain: 0.05, slideTo: 6000 },
        { at: 0, freq: 110, dur: 0.4, type: 'sawtooth', gain: 0.03, slideTo: 440 },
        { at: 0.5, freq: 70, dur: 0.12, type: 'sine', gain: 0.08 },
        { at: 0.68, freq: 70, dur: 0.12, type: 'sine', gain: 0.08 },
        { at: 0.95, freq: 70, dur: 0.12, type: 'sine', gain: 0.08 },
        { at: 1.05, freq: 70, dur: 0.12, type: 'sine', gain: 0.08 },
      ];
    case 'don':
      // ドン！：低い爆発音と、6 マスぶんの華やかな和音
      return [
        { at: 0, freq: 3000, dur: 0.5, type: 'noise', gain: 0.09, slideTo: 120 },
        { at: 0, freq: 100, dur: 0.45, type: 'sine', gain: 0.09, slideTo: 35 },
        ...[0, 4, 7, 12, 16, 19].map((n): Note => ({ at: 0.06, freq: semitone(C5, n + 12), dur: 0.5, type: 'triangle', gain: 0.035 })),
      ];
    case 'kakuhen-enter':
      // 確変突入：炎が燃え上がる音と、駆け上がるファンファーレ
      return [
        { at: 0, freq: 200, dur: 0.6, type: 'noise', gain: 0.08, slideTo: 5000 },
        { at: 0, freq: 80, dur: 0.5, type: 'sawtooth', gain: 0.04, slideTo: 320 },
        ...arpeggio(C5, [0, 4, 7, 12, 16, 19, 24], 0.35, 0.06, 'square', 0.04, 0.1),
        ...[12, 16, 19, 24].map((n): Note => ({ at: 0.8, freq: semitone(C5, n), dur: 0.8, type: 'sawtooth', gain: 0.035 })),
      ];
    case 'kakuhen-judge':
      // 継続の抽選：だんだん速くなる太鼓
      return [0, 0.22, 0.4, 0.55, 0.67, 0.77, 0.85, 0.92, 0.98].map((at): Note => ({ at, freq: 90, dur: 0.08, type: 'sine', gain: 0.08 }));
    case 'kakuhen-continue':
      // 継続!!：明るい上昇と和音
      return [
        { at: 0, freq: 2000, dur: 0.3, type: 'noise', gain: 0.06, slideTo: 300 },
        ...arpeggio(C5, [0, 7, 12, 19], 0, 0.07, 'square', 0.04, 0.1),
        ...[12, 16, 19, 24].map((n): Note => ({ at: 0.3, freq: semitone(C5, n), dur: 0.7, type: 'triangle', gain: 0.045 })),
      ];
    case 'kakuhen-end':
      // 確変終了：火が消えていく下降音
      return [
        { at: 0, freq: 660, dur: 0.5, type: 'triangle', gain: 0.04, slideTo: 330 },
        { at: 0.1, freq: 3000, dur: 0.5, type: 'noise', gain: 0.03, slideTo: 200 },
        ...[0, 3, 7].map((n): Note => ({ at: 0.5, freq: semitone(C5, n), dur: 0.6, type: 'sine', gain: 0.04 })),
      ];
    case 'kore':
      // 「これは…？」：ゆらぐ低いうなりと、問いかけるような 2 音
      return [
        { at: 0, freq: 110, dur: 0.9, type: 'sine', gain: 0.05, slideTo: 140 },
        { at: 0.35, freq: semitone(C5, 1), dur: 0.25, type: 'triangle', gain: 0.035 },
        { at: 0.65, freq: semitone(C5, 6), dur: 0.45, type: 'triangle', gain: 0.035 },
      ];
    case 'blackout':
      // 暗転：「ドン」と沈む音のあと無音（ガセ・PREMIUM の前。明けたあとの音はそれぞれの演出が鳴らす）
      return [
        { at: 0, freq: 120, dur: 0.4, type: 'sine', gain: 0.09, slideTo: 40 },
        { at: 0, freq: 1500, dur: 0.25, type: 'noise', gain: 0.04, slideTo: 100 },
      ];
    case 'blackout-hit':
      // 暗転 → 無音 → ロゴが光る：きらめきの爆発と駆け上がる和音
      return [
        { at: 0, freq: 120, dur: 0.4, type: 'sine', gain: 0.09, slideTo: 40 },
        { at: 0, freq: 1500, dur: 0.25, type: 'noise', gain: 0.04, slideTo: 100 },
        { at: 0.9, freq: 300, dur: 0.35, type: 'noise', gain: 0.07, slideTo: 6000 },
        ...arpeggio(C5, [0, 4, 7, 12, 16], 0.9, 0.05, 'square', 0.04, 0.12),
        ...[12, 16, 19].map((n): Note => ({ at: 1.2, freq: semitone(C5, n), dur: 0.55, type: 'triangle', gain: 0.045 })),
      ];
    case 'curtain':
      // カーテン：「ザッ！」と閉まる音 → ロゴのきらめき → 開く音
      return [
        { at: 0, freq: 5000, dur: 0.3, type: 'noise', gain: 0.07, slideTo: 400 },
        { at: 0.02, freq: 90, dur: 0.25, type: 'sine', gain: 0.07 },
        ...arpeggio(C5, [7, 12, 16, 19], 0.55, 0.08, 'triangle', 0.04, 0.2),
        { at: 2.0, freq: 400, dur: 0.35, type: 'noise', gain: 0.05, slideTo: 4000 },
      ];
    case 'step-blue':
      return [{ at: 0, freq: 880, dur: 0.12, type: 'sine', gain: 0.045 }];
    case 'step-green':
      return arpeggio(C5, [7, 12], 0, 0.07, 'triangle', 0.045, 0.12);
    case 'step-red':
      // 激熱!!：低い「ドン」と警報
      return [
        { at: 0, freq: 110, dur: 0.3, type: 'square', gain: 0.06, slideTo: 55 },
        ...arpeggio(C6, [0, 3, 0, 3], 0.05, 0.08, 'square', 0.035, 0.07),
      ];
    case 'step-rainbow':
      // 鉄板!!：駆け上がるきらめきと和音
      return [
        { at: 0, freq: 300, dur: 0.3, type: 'noise', gain: 0.06, slideTo: 6000 },
        ...arpeggio(C6, [0, 4, 7, 12, 16, 19, 24], 0, 0.04, 'triangle', 0.045),
        ...[0, 4, 7].map((n): Note => ({ at: 0.3, freq: semitone(C6, n), dur: 0.5, type: 'sine', gain: 0.04 })),
      ];
    case 'push':
      // PUSH：押すたびの「カッ」
      return [
        { at: 0, freq: 1800, dur: 0.05, type: 'square', gain: 0.05, slideTo: 900 },
        { at: 0, freq: 140, dur: 0.08, type: 'sine', gain: 0.06 },
      ];
    case 'push-hit':
      // ロゴが飛び出す：爆発とファンファーレ
      return [
        { at: 0, freq: 5000, dur: 0.6, type: 'noise', gain: 0.08, slideTo: 300 },
        { at: 0, freq: 90, dur: 0.5, type: 'sine', gain: 0.08, slideTo: 40 },
        ...arpeggio(C5, [0, 4, 7, 12, 16], 0.1, 0.07, 'square', 0.04, 0.12),
        ...[12, 16, 19].map((n): Note => ({ at: 0.45, freq: semitone(C5, n), dur: 0.6, type: 'triangle', gain: 0.045 })),
      ];
    case 'freeze':
      // フリーズ：2 秒の完全な無音のあと、虹の閃光（FREEZE_HOLD と同じ時刻）
      return [
        { at: 2, freq: 200, dur: 0.5, type: 'noise', gain: 0.09, slideTo: 8000 },
        ...arpeggio(C6, [0, 2, 4, 7, 9, 12, 16, 19, 24], 2, 0.035, 'triangle', 0.05),
        { at: 2.3, freq: semitone(C6, 24), dur: 0.6, type: 'sine', gain: 0.035 },
      ];
    case 'comeback':
      // 逆転復活：ガラスが割れる音と、低いうなり
      return [
        { at: 0, freq: 7000, dur: 0.25, type: 'noise', gain: 0.08, slideTo: 2000 },
        ...[3136, 2637, 3951].map((f, k): Note => ({ at: 0.03 + k * 0.05, freq: f, dur: 0.08, type: 'triangle', gain: 0.035 })),
        { at: 0.3, freq: 70, dur: 0.6, type: 'sine', gain: 0.06, slideTo: 110 },
      ];
    case 'comeback-return':
      // RETURN：回り直すサイレン
      return [
        { at: 0, freq: 220, dur: 0.5, type: 'sawtooth', gain: 0.03, slideTo: 1760 },
        ...arpeggio(C6, [0, 7, 12], 0.45, 0.06, 'square', 0.035, 0.1),
      ];
    case 'vs':
      // VS：ぶつかり合う「ガキン！」と火花
      return [
        { at: 0, freq: 2500, dur: 0.2, type: 'noise', gain: 0.07, slideTo: 600 },
        { at: 0, freq: 196, dur: 0.25, type: 'square', gain: 0.05, slideTo: 98 },
        ...[0, 1, 2, 3].map((k): Note => ({
          at: 0.3 + k * 0.32,
          freq: 3000 - k * 300,
          dur: 0.06,
          type: 'noise',
          gain: 0.04,
          slideTo: 800,
        })),
      ];
    case 'glass':
      // 画面が割れる：「ガシャン！」（重い衝撃とノイズ）→「バリン！！」（高い破片がばらばらに散る）
      return [
        { at: 0, freq: 120, dur: 0.35, type: 'square', gain: 0.07, slideTo: 40 },
        { at: 0, freq: 6000, dur: 0.45, type: 'noise', gain: 0.1, slideTo: 1500 },
        { at: 0.32, freq: 7800, dur: 0.6, type: 'noise', gain: 0.09, slideTo: 3000 },
        ...[3951, 3136, 4699, 2637, 4186, 3520, 2960].map((f, k): Note => ({
          at: 0.34 + k * 0.055,
          freq: f,
          dur: 0.09,
          type: 'triangle',
          gain: 0.04,
        })),
      ];
    case 'glitch':
      // システムバグ：「ジジッ」というノイズと音程の狂ったビープの乱れ（1.25 秒）→「ブツッ」と電源が落ちて無音
      // →「ピッ…ピッ」と再起動 → 閃光とロゴで駆け上がる和音（timeline.ts の BUILDUP_DURATION.glitch と同じ 2.2 秒）
      return [
        ...[0, 0.18, 0.31, 0.52, 0.6, 0.79, 0.93, 1.08].map((at, k): Note => ({
          at,
          freq: 2500 + ((k * 1700) % 4200),
          dur: 0.07,
          type: 'noise',
          gain: 0.05,
          slideTo: 600,
        })),
        ...[880, 1245, 622, 1661, 740, 1109, 494, 1480, 932].map((f, k): Note => ({
          at: 0.05 + k * 0.125,
          freq: f,
          dur: 0.05,
          type: 'square',
          gain: 0.03,
        })),
        { at: 1.2, freq: 400, dur: 0.12, type: 'sawtooth', gain: 0.06, slideTo: 30 },
        { at: 1.38, freq: 1568, dur: 0.06, type: 'sine', gain: 0.04 },
        { at: 1.52, freq: 1568, dur: 0.06, type: 'sine', gain: 0.04 },
        { at: 1.62, freq: 300, dur: 0.3, type: 'noise', gain: 0.07, slideTo: 6000 },
        ...arpeggio(C5, [0, 4, 7, 12, 16, 19], 1.65, 0.04, 'square', 0.04, 0.1),
        ...[12, 16, 19].map((n): Note => ({ at: 1.9, freq: semitone(C5, n), dur: 0.5, type: 'triangle', gain: 0.045 })),
      ];
    case 'awakening':
      // 覚醒ゾーン突入：稲妻の「バチッ」と、一気に駆け上がるアルペジオ・力強い和音
      return [
        { at: 0, freq: 8000, dur: 0.18, type: 'noise', gain: 0.08, slideTo: 2000 },
        { at: 0, freq: 55, dur: 0.6, type: 'sawtooth', gain: 0.05, slideTo: 220 },
        ...arpeggio(C5, [0, 4, 7, 11, 12, 16, 19, 23, 24], 0.15, 0.045, 'square', 0.04, 0.09),
        ...[12, 16, 19, 24].map((n): Note => ({ at: 0.6, freq: semitone(C5, n), dur: 1, type: 'sawtooth', gain: 0.035 })),
      ];
    case 'time-slip':
      // タイムスリップ：時計の針が逆回りする「カチカチ」と、時空を巻き戻す下降音、着地の鐘
      return [
        ...[0, 0.12, 0.22, 0.3, 0.36, 0.41, 0.45].map((at): Note => ({ at, freq: 2200, dur: 0.04, type: 'square', gain: 0.03 })),
        { at: 0.1, freq: 1760, dur: 0.9, type: 'sine', gain: 0.045, slideTo: 110 },
        { at: 0.1, freq: 3000, dur: 0.9, type: 'noise', gain: 0.03, slideTo: 300 },
        ...[0, 7, 12, 16].map((n, k): Note => ({ at: 1.05 + k * 0.08, freq: semitone(C6, n), dur: 0.9, type: 'triangle', gain: 0.04 })),
      ];
    case 'monster':
      // 隠しルート解放：コウモリの羽音と、ちょっと妖しい短調のアルペジオ → 明るく解決
      return [
        { at: 0, freq: 4000, dur: 0.35, type: 'noise', gain: 0.05, slideTo: 600 },
        ...arpeggio(C5, [0, 3, 6, 10, 12, 15], 0.15, 0.09, 'square', 0.035, 0.12),
        ...[12, 16, 19, 24].map((n): Note => ({ at: 0.85, freq: semitone(C5, n), dur: 0.8, type: 'triangle', gain: 0.045 })),
      ];
  }
}

/** 効果音を ON にしたときの確認音 */
export function toggleOnNotes(): Note[] {
  return [
    { at: 0, freq: 880, dur: 0.06, type: 'triangle', gain: 0.05 },
    { at: 0.06, freq: 1320, dur: 0.08, type: 'triangle', gain: 0.05 },
  ];
}

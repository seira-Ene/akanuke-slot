import { describe, expect, it } from 'vitest';
import type { Rarity } from '../domain/types';
import {
  cueNotes,
  cutInNotes,
  fanfareNotes,
  revealDelay,
  revealNotes,
  spinStartNotes,
  STOP_INTERVAL,
  STOP_LEAD,
  stopNotes,
  stopTime,
  toggleOnNotes,
  WHIRR_DURATION,
  type Cue,
  type Note,
} from './schedule';
import {
  BUILDUP_DURATION,
  DEBUT_DURATION,
  DEVELOP_OPEN,
  DEVELOP_TEASE,
  KAKUHEN_ENTER,
  KAKUHEN_RESULT,
  KAKUHEN_TEASE,
  PREMIUM_DURATION,
  PSEUDO_STEP,
  SHUTTER_DURATION,
} from '../effects/timeline';

const maxFreq = (notes: readonly Note[]) => Math.max(...notes.map((n) => n.freq));
const end = (notes: readonly Note[]) => Math.max(...notes.map((n) => n.at + n.dur));

describe('音のタイミング', () => {
  it('回転音が鳴り終わってから止まり始める（保存が速くても遅くても）', () => {
    expect(revealDelay(0)).toBeCloseTo(WHIRR_DURATION + STOP_LEAD);
    expect(revealDelay(0.1)).toBeCloseTo(WHIRR_DURATION - 0.1 + STOP_LEAD);
    expect(revealDelay(2)).toBeCloseTo(STOP_LEAD);
  });

  it('プレミアムの回は、プレミアムの演出が終わるまで止め始めない', () => {
    expect(revealDelay(0.2, 1.5)).toBeCloseTo(1.3 + STOP_LEAD);
    expect(revealDelay(2, 1.5)).toBeCloseTo(STOP_LEAD);
  });

  it('6 マスは STOP_INTERVAL ごとに左から順に止まる', () => {
    const times = [0, 1, 2, 3, 4, 5].map((i) => stopTime(i, 0.2));
    expect(times[0]).toBeCloseTo(0.2);
    for (let i = 1; i < times.length; i++) {
      expect((times[i] ?? 0) - (times[i - 1] ?? 0)).toBeCloseTo(STOP_INTERVAL);
    }
  });

  it('スタート音とリール回転音は回転時間の中に収まる', () => {
    const notes = spinStartNotes();
    expect(notes.length).toBeGreaterThan(3);
    expect(end(notes)).toBeLessThanOrEqual(WHIRR_DURATION + 0.05);
  });
});

describe('停止音', () => {
  it('レアリティが高いほど音数が多く、音程が高い（ノーマル < ゴールド < レインボー）', () => {
    const normal = stopNotes('normal', 0, 0);
    const gold = stopNotes('gold', 0, 0);
    const rainbow = stopNotes('rainbow', 0, 0);
    expect(normal.length).toBeLessThan(gold.length);
    expect(gold.length).toBeLessThan(rainbow.length);
    expect(maxFreq(normal)).toBeLessThan(maxFreq(gold));
    expect(maxFreq(gold)).toBeLessThan(maxFreq(rainbow));
  });

  it('左のマスから順に音程が上がる', () => {
    const tones = [0, 1, 2, 3, 4, 5].map((i) => stopNotes('normal', i, 0)[1]?.freq ?? 0);
    for (let i = 1; i < tones.length; i++) expect(tones[i]).toBeGreaterThan(tones[i - 1] ?? Infinity);
  });

  it('結果の音は 6 マスぶんの停止音で、ランクアップのときだけ最後にファンファーレが鳴る', () => {
    const rarities: Rarity[] = ['normal', 'gold', 'normal', 'rainbow', 'normal', 'normal'];
    const plain = revealNotes(rarities, false, 0.1);
    const withFanfare = revealNotes(rarities, true, 0.1);
    const stopsOnly = rarities.flatMap((r, i) => stopNotes(r, i, stopTime(i, 0.1)));
    expect(plain).toEqual(stopsOnly);
    expect(withFanfare.length).toBe(stopsOnly.length + fanfareNotes(0).length);
    const fanfareStart = Math.min(...withFanfare.slice(stopsOnly.length).map((n) => n.at));
    expect(fanfareStart).toBeGreaterThan(stopTime(5, 0.1));
  });
});

describe('音の安全性', () => {
  it.each([
    ['スタート', spinStartNotes()],
    ['停止（レインボー）', stopNotes('rainbow', 5, 0)],
    ['ファンファーレ', fanfareNotes(0)],
    ['ON', toggleOnNotes()],
    ['カットイン', cutInNotes()],
    ...(
      [
        'flash-blue',
        'flash-yellow',
        'flash-red',
        'flash-rainbow',
        'kyuin',
        'premium',
        'pseudo2',
        'pseudo3',
        'promote-dark',
        'promote',
        'omen',
        'zone',
        'mission-issued',
        'mission-success',
        'mission-failure',
        'shutter',
        'debut',
        'develop',
        'don',
        'kakuhen-enter',
        'kakuhen-judge',
        'kakuhen-continue',
        'kakuhen-end',
        'monster',
        'kore',
        'blackout',
        'blackout-hit',
        'curtain',
        'step-blue',
        'step-green',
        'step-red',
        'step-rainbow',
        'push',
        'push-hit',
        'freeze',
        'comeback',
        'comeback-return',
        'vs',
        'glass',
        'glitch',
        'awakening',
        'time-slip',
      ] as const
    ).map((c): [string, Note[]] => [c, cueNotes(c)]),
  ])('%s：周波数は可聴域、長さは正、音量は小さめ（耳にやさしい）', (_label, notes) => {
    for (const n of notes) {
      expect(n.freq).toBeGreaterThanOrEqual(20);
      expect(n.freq).toBeLessThanOrEqual(8000);
      expect(n.dur).toBeGreaterThan(0);
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.gain).toBeGreaterThan(0);
      expect(n.gain).toBeLessThanOrEqual(0.1);
    }
  });
});

describe('ステージ移行と発展ビューの音', () => {
  it('シャッターの音はシャッターの間（0.8 秒）に、デビュー帯の音は帯の間（1.4 秒）に収まる', () => {
    expect(end(cueNotes('shutter'))).toBeLessThanOrEqual(SHUTTER_DURATION);
    expect(end(cueNotes('debut'))).toBeLessThanOrEqual(DEBUT_DURATION);
  });

  it('デビュー帯の鈴の音は上から下りてくる', () => {
    const bells = cueNotes('debut')
      .filter((n) => n.type === 'triangle')
      .map((n) => n.freq);
    expect(bells).toEqual([...bells].sort((a, b) => b - a));
  });

  it('発展ビューの音は「ドン！」まで（開く＋煽り）に収まり、「ドン！」は低い爆発音から始まる', () => {
    expect(end(cueNotes('develop'))).toBeLessThanOrEqual(DEVELOP_OPEN + DEVELOP_TEASE);
    const don = cueNotes('don');
    expect(don.some((n) => n.type === 'noise' && n.at === 0)).toBe(true);
    expect(Math.min(...don.map((n) => n.freq))).toBeLessThan(120);
  });
});

describe('カットインの音', () => {
  it('はじめにノイズの爆発音（高い音から低く下がる）、続いて音程が上がるチャイム、最後に鐘の和音', () => {
    const notes = cutInNotes();
    const boom = notes.find((n) => n.type === 'noise');
    expect(boom?.at).toBe(0);
    expect(boom?.slideTo).toBeLessThan(boom?.freq ?? 0);
    const chime = notes.filter((n) => n.type === 'triangle').map((n) => n.freq);
    expect(chime).toEqual([...chime].sort((a, b) => a - b));
    expect(Math.max(...notes.map((n) => n.at + n.dur))).toBeLessThanOrEqual(1.4);
  });
});

describe('演出の合図の音', () => {
  it('予告は 青 → 黄 → 赤 → 虹 の順に音数が増える', () => {
    const counts = (['flash-blue', 'flash-yellow', 'flash-red', 'flash-rainbow'] as const satisfies readonly Cue[]).map(
      (c) => cueNotes(c).length,
    );
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1] ?? Infinity);
  });

  it('システムバグの音は、演出の長さ（2.2 秒）に収まり、電源が落ちたあと（1.2 秒〜）に再起動とロゴの音が鳴る', () => {
    const notes = cueNotes('glitch');
    expect(Math.max(...notes.map((n) => n.at + n.dur))).toBeLessThanOrEqual(BUILDUP_DURATION.glitch + 0.2);
    // 乱れたノイズは電源が落ちる前まで
    expect(notes.filter((n) => n.type === 'noise' && n.at < 1.2).length).toBeGreaterThanOrEqual(6);
    // ロゴの和音は閃光（1.65 秒）から
    expect(notes.filter((n) => n.type === 'triangle').every((n) => n.at >= 1.65)).toBe(true);
  });

  it('キュイン音は高く滑り上がる', () => {
    const [first] = cueNotes('kyuin');
    expect(first?.slideTo).toBeGreaterThan(first?.freq ?? Infinity);
  });

  it('プレミアムの確定音は爆発音から始まり、プレミアムの演出の中に収まる', () => {
    const notes = cueNotes('premium');
    expect(notes[0]?.type).toBe('noise');
    expect(end(notes)).toBeLessThanOrEqual(PREMIUM_DURATION);
  });

  it('擬似連は ×3 のほうが高く、1 段の長さに収まる', () => {
    expect(maxFreq(cueNotes('pseudo3'))).toBeGreaterThan(maxFreq(cueNotes('pseudo2')));
    expect(end(cueNotes('pseudo3'))).toBeLessThanOrEqual(PSEUDO_STEP);
  });

  it('ミッションの音は帯の長さに収まり、失敗は下がっていく', () => {
    for (const c of ['mission-issued', 'mission-success', 'mission-failure'] as const) expect(end(cueNotes(c))).toBeLessThanOrEqual(1.4);
    const fail = cueNotes('mission-failure');
    expect(fail[1]?.freq).toBeLessThan(fail[0]?.freq ?? 0);
  });

  it('確変の音は全画面の長さに収まる。継続の抽選の太鼓はだんだん速くなり、終了は下がっていく', () => {
    expect(end(cueNotes('kakuhen-enter'))).toBeLessThanOrEqual(KAKUHEN_ENTER);
    expect(end(cueNotes('kakuhen-judge'))).toBeLessThanOrEqual(KAKUHEN_TEASE);
    expect(end(cueNotes('kakuhen-continue'))).toBeLessThanOrEqual(KAKUHEN_RESULT);
    expect(end(cueNotes('kakuhen-end'))).toBeLessThanOrEqual(KAKUHEN_RESULT);
    const beats = cueNotes('kakuhen-judge').map((n) => n.at);
    const gaps = beats.slice(1).map((at, i) => at - (beats[i] ?? 0));
    expect(gaps).toEqual([...gaps].sort((a, b) => b - a));
    const [first] = cueNotes('kakuhen-end');
    expect(first?.slideTo).toBeLessThan(first?.freq ?? 0);
  });

  it('昇格は暗転の低い音のあとに、はじける音と駆け上がるアルペジオ', () => {
    expect(maxFreq(cueNotes('promote-dark'))).toBeLessThan(300);
    const up = cueNotes('promote')
      .filter((n) => n.type === 'triangle')
      .map((n) => n.freq);
    expect(up).toEqual([...up].sort((a, b) => a - b));
  });
});

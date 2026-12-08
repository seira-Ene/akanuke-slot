import { describe, expect, it } from 'vitest';
import type { Rarity } from '../domain/types';
import {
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
  type Note,
} from './schedule';

const maxFreq = (notes: readonly Note[]) => Math.max(...notes.map((n) => n.freq));
const end = (notes: readonly Note[]) => Math.max(...notes.map((n) => n.at + n.dur));

describe('音のタイミング', () => {
  it('回転音が鳴り終わってから止まり始める（保存が速くても遅くても）', () => {
    expect(revealDelay(0)).toBeCloseTo(WHIRR_DURATION + STOP_LEAD);
    expect(revealDelay(0.1)).toBeCloseTo(WHIRR_DURATION - 0.1 + STOP_LEAD);
    expect(revealDelay(2)).toBeCloseTo(STOP_LEAD);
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

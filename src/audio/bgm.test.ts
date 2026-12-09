import { describe, expect, it } from 'vitest';
import {
  BGM_BARS,
  BGM_LOOP_DURATION,
  BGM_MAX_GAIN,
  BGM_TEMPO,
  BGM_TRACKS,
  bgmLoopDuration,
  bgmLoopNotes,
  bgmTrackNotes,
  AWAKENING_TEMPO,
  MONSTER_KAKUHEN_TEMPO,
  MONSTER_TEMPO,
  midiToFreq,
} from './bgm';
import { fanfareNotes, spinStartNotes, stopNotes } from './schedule';

const loop = bgmLoopNotes();

describe('BGM', () => {
  it('ループの長さは 8 小節ぶんで、すべての音がループの中に収まる（つなぎ目で音が重ならない）', () => {
    expect(BGM_LOOP_DURATION).toBeCloseTo((BGM_BARS * 4 * 60) / BGM_TEMPO);
    for (const n of loop) {
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.at + n.dur).toBeLessThanOrEqual(BGM_LOOP_DURATION + 1e-9);
    }
  });

  it('毎小節、頭でベースとキックが鳴る（ループしてもリズムが途切れない）', () => {
    const beat = 60 / BGM_TEMPO;
    for (let bar = 0; bar < BGM_BARS; bar++) {
      const atBarStart = loop.filter((n) => Math.abs(n.at - bar * 4 * beat) < 1e-9);
      expect(atBarStart.length).toBeGreaterThanOrEqual(3); // ベース・キック・メロディ
    }
  });

  it('効果音の邪魔にならない：1 音の音量は BGM_MAX_GAIN 以下で、停止音やファンファーレの主な音より小さい', () => {
    const maxBgm = Math.max(...loop.map((n) => n.gain));
    expect(maxBgm).toBeLessThanOrEqual(BGM_MAX_GAIN);
    const seMain = [...stopNotes('normal', 0, 0), ...fanfareNotes(0), ...spinStartNotes().slice(0, 2)];
    expect(maxBgm).toBeLessThan(Math.min(...seMain.map((n) => n.gain)));
  });

  it('周波数は可聴域、長さは正', () => {
    for (const n of loop) {
      expect(n.freq).toBeGreaterThanOrEqual(20);
      expect(n.freq).toBeLessThanOrEqual(8000);
      expect(n.dur).toBeGreaterThan(0);
    }
  });

  it('midiToFreq：69 = 440Hz、1 オクターブ上で 2 倍', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });
});

describe('BGM の曲（モンスター娘ルート）', () => {
  const seMain = [...stopNotes('normal', 0, 0), ...fanfareNotes(0), ...spinStartNotes().slice(0, 2)];

  it('normal は今までの曲のまま、モンスター娘の 2 曲は通常と別の曲', () => {
    expect(bgmTrackNotes('normal')).toEqual(loop);
    expect(bgmLoopDuration('normal')).toBeCloseTo(BGM_LOOP_DURATION);
    expect(bgmTrackNotes('monster')).not.toEqual(loop);
    expect(bgmTrackNotes('monster-kakuhen')).not.toEqual(bgmTrackNotes('monster'));
  });

  it('モンスター娘の曲はゆったり、確変アレンジは通常の曲より速い（どちらも 8 小節）', () => {
    expect(MONSTER_TEMPO).toBeLessThan(BGM_TEMPO);
    expect(MONSTER_KAKUHEN_TEMPO).toBeGreaterThan(BGM_TEMPO);
    expect(bgmLoopDuration('monster')).toBeCloseTo((BGM_BARS * 4 * 60) / MONSTER_TEMPO);
    expect(bgmLoopDuration('monster-kakuhen')).toBeCloseTo((BGM_BARS * 4 * 60) / MONSTER_KAKUHEN_TEMPO);
  });

  it.each(BGM_TRACKS)('%s：すべての音がループの中に収まり、可聴域で、効果音の主な音より小さい', (track) => {
    const notes = bgmTrackNotes(track);
    const end = bgmLoopDuration(track);
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) {
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.at + n.dur).toBeLessThanOrEqual(end + 1e-9);
      expect(n.freq).toBeGreaterThanOrEqual(20);
      expect(n.freq).toBeLessThanOrEqual(8000);
      expect(n.dur).toBeGreaterThan(0);
    }
    const maxBgm = Math.max(...notes.map((n) => n.gain));
    expect(maxBgm).toBeLessThanOrEqual(BGM_MAX_GAIN);
    expect(maxBgm).toBeLessThan(Math.min(...seMain.map((n) => n.gain)));
  });

  it('覚醒ゾーンの曲はほかの曲と別で、いちばん速い（8 小節）', () => {
    const others = (['normal', 'monster', 'monster-kakuhen'] as const).map((t) => bgmTrackNotes(t));
    for (const o of others) expect(bgmTrackNotes('awakening')).not.toEqual(o);
    expect(AWAKENING_TEMPO).toBeGreaterThan(MONSTER_KAKUHEN_TEMPO);
    expect(bgmLoopDuration('awakening')).toBeCloseTo((BGM_BARS * 4 * 60) / AWAKENING_TEMPO);
  });

  it.each(['monster', 'monster-kakuhen', 'awakening'] as const)('%s：毎小節、頭でベースとメロディが鳴る（ループしても途切れない）', (track) => {
    const notes = bgmTrackNotes(track);
    const bar = bgmLoopDuration(track) / BGM_BARS;
    for (let b = 0; b < BGM_BARS; b++) {
      const atBarStart = notes.filter((n) => Math.abs(n.at - b * bar) < 1e-9);
      // ベース・分散和音・メロディ
      expect(atBarStart.length).toBeGreaterThanOrEqual(3);
      expect(Math.min(...atBarStart.map((n) => n.freq))).toBeLessThan(120);
    }
  });
});

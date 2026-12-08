import { describe, expect, it } from 'vitest';
import { BGM_BARS, BGM_LOOP_DURATION, BGM_MAX_GAIN, BGM_TEMPO, bgmLoopNotes, midiToFreq } from './bgm';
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

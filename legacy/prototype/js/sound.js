/*
 * 効果音（Web Audio API で合成。音声ファイルは使わない）
 * ブラウザの自動再生制限があるため、最初のユーザー操作で Sound.unlock() を呼ぶ。
 */
(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, opt) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    opt = opt || {};
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = opt.type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(opt.slide, t0 + dur);
    const vol = opt.vol == null ? 0.06 : opt.vol;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function seq(notes, step, opt) {
    notes.forEach(function (f, i) { if (f) tone(f, i * step, step * 1.6, opt); });
  }

  root.Sound = {
    unlock: ensure,
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    lever: function () {
      tone(180, 0, 0.07, { vol: 0.05 });
      tone(520, 0.04, 0.12, { type: 'triangle', vol: 0.05 });
    },
    stop: function () { tone(140, 0, 0.07, { vol: 0.07 }); },
    reach: function () { seq([523, 659, 784, 1047], 0.07, { type: 'triangle', vol: 0.07 }); },
    chance: function () {
      tone(880, 0, 0.5, { type: 'sawtooth', vol: 0.04, slide: 1760 });
      tone(1320, 0.1, 0.4, { type: 'triangle', vol: 0.04 });
    },
    small: function () { seq([784, 988], 0.06, { type: 'triangle', vol: 0.06 }); },
    win: function () { seq([659, 784, 988, 1319], 0.08, { type: 'triangle', vol: 0.07 }); },
    big: function () {
      seq([523, 659, 784, 1047, 0, 784, 1047, 1319, 1568], 0.09, { type: 'square', vol: 0.05 });
      seq([262, 0, 330, 0, 392, 0, 523], 0.12, { type: 'triangle', vol: 0.06 });
    },
    lose: function () { seq([392, 330, 262, 196], 0.12, { type: 'sawtooth', vol: 0.04 }); },
    coin: function () { seq([1319, 1760], 0.05, { type: 'square', vol: 0.04 }); },
  };
})(typeof self !== 'undefined' ? self : this);

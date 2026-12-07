/*
 * 画面・リール・演出の制御
 */
(function () {
  'use strict';

  const L = window.SlotLogic;
  const Character = window.Character;
  const Sound = window.Sound;

  const SAVE_KEY = 'akanuke-slot:v1';
  const MUTE_KEY = 'akanuke-slot:muted';
  const SITE_URL = 'https://akanuke-slot.vercel.app';
  const REEL_SPEED = 15; // コマ/秒
  const MIN_SPIN_MS = 260; // STOP を受け付けるまでの最低回転時間

  const LINES = {
    start: ['どうせ私なんて…芋だし…', '垢抜けたいけど、何からすればいいの…？'],
    up: {
      hair: ['髪型変えただけで印象ちがう…！', '美容院、勇気出して行ってよかった！'],
      eyes: ['メガネ外したら世界が変わった…！', '目元ってこんなに大事なんだ…'],
      makeup: ['メイクって魔法みたい…！', '鏡見るのが楽しくなってきた！'],
      fashion: ['服が変わると気分もアガる！', 'このコーデ、ちょっと自信ある…！'],
      acc: ['小物ひとつで垢抜けるってほんとだ！', 'キラキラしてて可愛い…！'],
    },
    down: ['うう…芋に戻っちゃった…', '寝坊して全部台無し…', '油断したら芋の気配が…'],
    jackpot: ['全部キマった…！今日の私、最強！'],
    maxed: ['これはもう完璧！', 'ふふ、もう極めちゃった♪'],
    floor: ['これ以上芋にはなれないよ！？'],
    reach: ['お願い…揃って…！', 'ドキドキ…！'],
    imoReach: ['えっ、芋はやめて…！'],
    broke: ['お金ない…バイトしよ'],
    baito: ['バイト終わり！また頑張る！'],
    clear: ['これが…私…？'],
    miss: ['はずれ…', 'ざんねん！', 'もう一回！', 'つぎこそ…！'],
  };

  const $ = function (s) { return document.querySelector(s); };
  const $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  const pickLine = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  const mod = function (n, m) { return ((n % m) + m) % m; };

  /* ---------- 保存 ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return L.normalizeState(JSON.parse(raw));
    } catch (e) { /* 壊れたデータは無視して初期化 */ }
    return L.defaultState();
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* 保存不可でも遊べる */ }
  }

  /* ---------- リール ---------- */
  let cellH = 60;

  function easeOutBack(t) {
    const c1 = 1.0, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  // pos = 中段に来ているコマの番号（連続値）。回転中は減り続け、絵柄は下方向に流れる。
  function Reel(el, strip) {
    this.el = el;
    this.stripEl = el.querySelector('.strip');
    this.strip = strip;
    this.N = strip.length;
    this.pos = Math.floor(Math.random() * this.N);
    this.state = 'stopped';
    this.startedAt = 0;
    this.cells = [];
    // 表示用に [N-1, 0..N-1, 0, 1] を並べてループさせる
    const frag = document.createDocumentFragment();
    for (let j = 0; j < this.N + 3; j++) {
      const sym = strip[mod(j - 1, this.N)];
      const d = document.createElement('div');
      d.className = 'cell';
      d.dataset.sym = sym;
      d.innerHTML = '<span class="emo">' + L.SYMBOLS[sym].emoji + '</span><span class="lbl">' + L.SYMBOLS[sym].label + '</span>';
      frag.appendChild(d);
      this.cells.push(d);
    }
    this.stripEl.appendChild(frag);
    this.render();
  }

  Reel.prototype.start = function () {
    this.state = 'spinning';
    this.startedAt = performance.now();
    this.el.classList.add('spinning');
  };

  Reel.prototype.isReady = function () {
    return this.state === 'spinning' && performance.now() - this.startedAt >= MIN_SPIN_MS;
  };

  // 狙いの絵柄が中段に来る位置まで滑らせて止める（最大 MAX_SLIP コマ）
  Reel.prototype.requestStop = function (target, done) {
    if (this.state !== 'spinning') return false;
    const ci = Math.floor(this.pos);
    let dest = ci;
    for (let k = 0; k <= L.MAX_SLIP; k++) {
      if (this.strip[mod(ci - k, this.N)] === target) { dest = ci - k; break; }
    }
    const dist = this.pos - dest;
    this.from = this.pos;
    this.dest = dest;
    this.dur = Math.min(1.4, Math.max(0.22, (4 * dist) / REEL_SPEED));
    this.t = 0;
    this.state = 'stopping';
    this.done = done;
    return true;
  };

  Reel.prototype.update = function (dt) {
    if (this.state === 'spinning') {
      this.pos -= REEL_SPEED * dt;
      this.render();
    } else if (this.state === 'stopping') {
      this.t += dt / this.dur;
      if (this.t >= 1) {
        this.pos = mod(this.dest, this.N);
        this.state = 'stopped';
        this.el.classList.remove('spinning');
        this.render();
        const cb = this.done;
        this.done = null;
        if (cb) cb();
      } else {
        this.pos = this.from + (this.dest - this.from) * easeOutBack(this.t);
        this.render();
      }
    }
  };

  Reel.prototype.render = function () {
    const cm = mod(this.pos, this.N);
    this.stripEl.style.transform = 'translate3d(0,' + (-cm * cellH).toFixed(2) + 'px,0)';
  };

  Reel.prototype.center = function () {
    return this.strip[mod(Math.round(this.pos), this.N)];
  };

  Reel.prototype.centerCell = function () {
    return this.cells[mod(Math.round(this.pos), this.N) + 1];
  };

  /* ---------- 状態 ---------- */
  let state = load();
  let phase = 'idle'; // idle | spinning
  let outcome = null;
  let stoppedCount = 0;
  let auto = false;
  let autoTimers = [];
  let bubbleTimer = null;

  const el = {
    coins: $('#coins'),
    spins: $('#spins'),
    rank: $('#rank-title'),
    meter: $('#meter-fill'),
    scoreText: $('#score-text'),
    girl: $('#girl'),
    bubble: $('#bubble'),
    parts: $('#parts'),
    message: $('#message'),
    spinBtn: $('#spin-btn'),
    autoBtn: $('#auto-btn'),
    soundBtn: $('#sound-btn'),
    baitoBtn: $('#baito-btn'),
    resetBtn: $('#reset-btn'),
    shareBtn: $('#share-now-btn'),
    chance: $('#chance'),
    reach: $('#reach'),
    stage: $('#girl-stage'),
    ending: $('#ending'),
    endingGirl: $('#ending-girl'),
    endingText: $('#ending-text'),
    endingShare: $('#share-btn'),
    continueBtn: $('#continue-btn'),
    restartBtn: $('#restart-btn'),
    confetti: $('#confetti'),
  };
  const stopBtns = $$('.stop-btn');
  const reels = $$('.reel').map(function (r, i) { return new Reel(r, L.REEL_STRIPS[i]); });

  function measure() {
    cellH = reels[0].el.clientHeight / 3;
    reels.forEach(function (r) { r.render(); });
  }

  /* ---------- 表示更新 ---------- */
  function renderGirl(effect) {
    el.girl.innerHTML = Character.render(state.parts, { maxScore: L.MAX_SCORE });
    if (effect) {
      el.girl.classList.remove('glowup', 'shake');
      void el.girl.offsetWidth; // アニメーション再始動
      el.girl.classList.add(effect);
    }
  }

  function renderParts(changedCats) {
    el.parts.innerHTML = L.CATS.map(function (c) {
      const st = state.parts[c];
      const stars = '★'.repeat(st) + '☆'.repeat(L.MAX_STAGE - st);
      const cls = changedCats && changedCats.indexOf(c) >= 0 ? ' class="changed"' : '';
      return '<li' + cls + '><span class="p-icon">' + L.SYMBOLS[c].emoji + '</span>' +
        '<span class="p-label">' + L.SYMBOLS[c].label + '</span>' +
        '<span class="p-name">' + L.STAGE_NAMES[c][st] + '</span>' +
        '<span class="p-stars' + (st === L.MAX_STAGE ? ' max' : '') + '">' + stars + '</span></li>';
    }).join('');
  }

  function updateHud() {
    const sc = L.score(state.parts);
    el.coins.textContent = state.coins;
    el.spins.textContent = state.spins;
    el.rank.textContent = L.titleFor(sc);
    el.meter.style.width = (sc / L.MAX_SCORE) * 100 + '%';
    el.scoreText.textContent = sc + ' / ' + L.MAX_SCORE;
    document.body.dataset.rank = Math.min(5, Math.floor(sc / 3));
    el.baitoBtn.hidden = !(phase === 'idle' && !L.canBet(state));
    el.spinBtn.disabled = phase !== 'idle';
  }

  function say(text, ms) {
    el.bubble.textContent = text;
    el.bubble.classList.remove('pop', 'hide');
    void el.bubble.offsetWidth;
    el.bubble.classList.add('pop');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { el.bubble.classList.add('hide'); }, ms || 4000);
  }

  function message(html, cls) {
    el.message.innerHTML = html;
    el.message.className = 'message' + (cls ? ' ' + cls : '');
  }

  function toast(text, cls) {
    const t = document.createElement('div');
    t.className = 'toast' + (cls ? ' ' + cls : '');
    t.textContent = text;
    el.stage.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  function coinPop(n) {
    if (!n) return;
    const p = document.createElement('span');
    p.className = 'coin-pop';
    p.textContent = '+' + n;
    el.coins.parentElement.appendChild(p);
    setTimeout(function () { p.remove(); }, 1200);
  }

  function confetti(count) {
    const colors = ['#ff5c9a', '#ffc93c', '#b58cff', '#6fd3ff', '#ffffff', '#ff9ec0'];
    for (let i = 0; i < count; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = 1.8 + Math.random() * 1.6 + 's';
      c.style.animationDelay = Math.random() * 0.5 + 's';
      c.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      el.confetti.appendChild(c);
      setTimeout(function () { c.remove(); }, 4200);
    }
  }

  function clearHighlights() {
    $$('.cell.win').forEach(function (c) { c.classList.remove('win'); });
    reels.forEach(function (r) { r.el.classList.remove('reach'); });
    el.reach.classList.remove('show');
  }

  function setStopButtons() {
    stopBtns.forEach(function (b, i) {
      b.disabled = !(phase === 'spinning' && reels[i].state === 'spinning');
    });
  }

  /* ---------- 進行 ---------- */
  function spin() {
    if (phase !== 'idle' || !el.ending.hidden) return;
    Sound.unlock();
    if (!L.canBet(state)) {
      say(pickLine(LINES.broke));
      message('コインが足りない！バイトしてこよう💼');
      stopAuto();
      updateHud();
      return;
    }
    clearHighlights();
    state = L.placeBet(state);
    outcome = L.drawOutcome(state.parts);
    phase = 'spinning';
    stoppedCount = 0;
    save();
    updateHud();
    Sound.lever();

    reels.forEach(function (r, i) {
      setTimeout(function () { r.start(); setStopButtons(); }, i * 70);
    });
    message(auto ? 'AUTO 回転中…' : 'STOP を押してね！');

    if (isPremonition(outcome)) {
      el.chance.classList.remove('show');
      void el.chance.offsetWidth;
      el.chance.classList.add('show');
      Sound.chance();
    }
    if (auto) scheduleAutoStops();
  }

  // レバーON時の「チャンス」予告（当たりほど出やすい）
  function isPremonition(o) {
    const r = Math.random();
    if (o.kind === 'crown3') return r < 0.5;
    if (o.kind === 'cat3') return r < 0.08;
    if (o.kind === 'none') return r < 0.015;
    return false;
  }

  function stopReel(i) {
    const r = reels[i];
    if (phase !== 'spinning' || !r.isReady()) return;
    if (r.requestStop(outcome.symbols[i], function () { onReelStopped(i); })) {
      stopBtns[i].disabled = true;
    }
  }

  function stopNext() {
    for (let i = 0; i < reels.length; i++) {
      if (reels[i].state === 'spinning') { stopReel(i); return; }
    }
  }

  function onReelStopped() {
    Sound.stop();
    stoppedCount++;
    if (stoppedCount === 2) {
      const stopped = reels.filter(function (r) { return r.state === 'stopped'; });
      const a = stopped[0].center();
      if (stopped.length === 2 && a === stopped[1].center()) {
        const rest = reels.filter(function (r) { return r.state !== 'stopped'; })[0];
        showReach(a, rest);
      }
    }
    if (stoppedCount === reels.length) resolve();
  }

  function showReach(sym, restReel) {
    if (restReel) restReel.el.classList.add('reach');
    el.reach.textContent = sym === 'crown' ? '👑 女神リーチ！！' : sym === 'imo' ? '🥔 芋リーチ…' : 'リーチ！';
    el.reach.className = 'reach-banner show' + (sym === 'crown' ? ' crown' : sym === 'imo' ? ' imo' : '');
    Sound.reach();
    if (!auto) say(pickLine(sym === 'imo' ? LINES.imoReach : LINES.reach), 2000);
  }

  function resolve() {
    el.reach.classList.remove('show');
    reels.forEach(function (r) { r.el.classList.remove('reach'); });

    const symbols = reels.map(function (r) { return r.center(); });
    const res = L.applyResult(state, symbols);
    const before = L.score(state.parts);
    state = res.state;
    phase = 'idle';

    res.winIdx.forEach(function (i) { reels[i].centerCell().classList.add('win'); });
    present(res);
    renderParts(res.changes.map(function (c) { return c.cat; }));
    updateHud();
    setStopButtons();
    coinPop(res.coinsWon);

    const after = L.score(state.parts);
    if (after >= L.MAX_SCORE && !state.cleared) {
      state.cleared = true;
      save();
      stopAuto();
      setTimeout(showEnding, 1400);
      return;
    }
    save();
    if (before !== after && after < L.MAX_SCORE && Math.floor(after / 3) > Math.floor(before / 3)) {
      toast('称号UP！「' + L.titleFor(after) + '」', 'rank');
    }

    if (auto) {
      const wait = res.kind === 'none' ? 650 : res.kind === 'pair' ? 900 : 1700;
      autoTimers.push(setTimeout(function () { if (auto) spin(); }, wait));
    }
  }

  function stageText(cat, st) {
    return L.STAGE_NAMES[cat][st];
  }

  function present(res) {
    const sym = res.sym ? L.SYMBOLS[res.sym] : null;
    switch (res.kind) {
      case 'crown3':
        Sound.big();
        confetti(80);
        renderGirl('glowup');
        message('👑 女神降臨！！ 全パーツ垢抜け ＋' + res.coinsWon + '枚', 'big');
        say(pickLine(LINES.jackpot));
        toast('👑 ALL UP!!', 'big');
        break;
      case 'cat3': {
        if (res.changes.length) {
          const ch = res.changes[0];
          Sound.win();
          renderGirl('glowup');
          message(sym.emoji + sym.label + '揃い！ ' + stageText(ch.cat, ch.from) + ' → <b>' + stageText(ch.cat, ch.to) + '</b>　＋' + res.coinsWon + '枚', 'win');
          say(pickLine(LINES.up[ch.cat]));
          toast(sym.emoji + ' ' + sym.label + ' UP!');
        } else {
          Sound.small();
          message(sym.emoji + sym.label + 'はもう完璧！ボーナス ＋' + res.coinsWon + '枚', 'win');
          say(pickLine(LINES.maxed));
        }
        break;
      }
      case 'imo3': {
        Sound.lose();
        if (res.changes.length) {
          const ch = res.changes[0];
          renderGirl('shake');
          message('🥔 芋揃い… ' + L.SYMBOLS[ch.cat].label + 'が「' + stageText(ch.cat, ch.to) + '」に戻った', 'imo');
          say(pickLine(LINES.down));
          toast('🥔 ' + L.SYMBOLS[ch.cat].label + ' DOWN…', 'imo');
        } else {
          renderGirl('shake');
          message('🥔 これ以上芋にはなれない！なぐさめ ＋' + res.coinsWon + '枚', 'imo');
          say(pickLine(LINES.floor));
        }
        break;
      }
      case 'pair':
        if (res.coinsWon > 0) {
          Sound.small();
          message(sym.emoji + sym.emoji + ' 2つ揃い！ ＋' + res.coinsWon + '枚');
        } else {
          message('🥔🥔 …なんか芋っぽい');
        }
        break;
      default:
        message(pickLine(LINES.miss));
    }
  }

  /* ---------- AUTO ---------- */
  function scheduleAutoStops() {
    reels.forEach(function (r, i) {
      autoTimers.push(setTimeout(function () { stopReel(i); }, 480 + i * 300));
    });
  }

  function setAuto(on) {
    auto = on;
    el.autoBtn.classList.toggle('on', on);
    el.autoBtn.querySelector('small').textContent = on ? 'ON' : 'OFF';
    el.autoBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function stopAuto() {
    setAuto(false);
    autoTimers.forEach(clearTimeout);
    autoTimers = [];
  }

  function toggleAuto() {
    Sound.unlock();
    if (auto) { stopAuto(); return; }
    setAuto(true);
    if (phase === 'idle') spin();
    else {
      reels.forEach(function (r, i) {
        if (r.state === 'spinning') autoTimers.push(setTimeout(function () { stopReel(i); }, 300 + i * 300));
      });
    }
  }

  /* ---------- エンディング・シェア ---------- */
  function shareUrl(text) {
    return 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(SITE_URL);
  }

  function showEnding() {
    Sound.big();
    confetti(120);
    el.endingGirl.innerHTML = Character.render(state.parts, { maxScore: L.MAX_SCORE });
    el.endingText.innerHTML = '<b>' + state.spins + '回転</b>で「垢抜け女神」になった！' +
      (state.baito ? '<br><small>（バイト ' + state.baito + '回）</small>' : '');
    el.endingShare.href = shareUrl(state.spins + '回転で芋女子から垢抜け女神になれた👑✨ #垢抜ける女の子スロット');
    el.ending.hidden = false;
    say(pickLine(LINES.clear));
  }

  function hideEnding() {
    el.ending.hidden = true;
  }

  function reset() {
    stopAuto();
    state = L.defaultState();
    phase = 'idle';
    clearHighlights();
    save();
    renderGirl();
    renderParts();
    updateHud();
    message('BET 10枚でスピン！');
    say(pickLine(LINES.start));
  }

  /* ---------- イベント ---------- */
  el.spinBtn.addEventListener('click', spin);
  stopBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { Sound.unlock(); stopReel(i); });
  });
  el.autoBtn.addEventListener('click', toggleAuto);

  el.soundBtn.addEventListener('click', function () {
    const m = !Sound.isMuted();
    Sound.setMuted(m);
    el.soundBtn.textContent = m ? '🔇' : '🔊';
    el.soundBtn.setAttribute('aria-label', m ? '音を出す' : 'ミュート');
    try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch (e) { /* noop */ }
  });

  el.baitoBtn.addEventListener('click', function () {
    state = L.doBaito(state);
    save();
    Sound.coin();
    coinPop(L.BAITO_COINS);
    message('💼 コンビニバイトで ' + L.BAITO_COINS + '枚 稼いだ！');
    say(pickLine(LINES.baito));
    updateHud();
  });

  el.resetBtn.addEventListener('click', function () {
    if (phase !== 'idle') return;
    if (window.confirm('最初からやり直しますか？\nコインと垢抜け度がリセットされます。')) reset();
  });

  el.shareBtn.addEventListener('click', function () {
    const sc = L.score(state.parts);
    const text = '今の私は「' + L.titleFor(sc) + '」（垢抜け度 ' + sc + '/' + L.MAX_SCORE + '）✨ #垢抜ける女の子スロット';
    window.open(shareUrl(text), '_blank', 'noopener');
  });

  el.continueBtn.addEventListener('click', hideEnding);
  el.restartBtn.addEventListener('click', function () { hideEnding(); reset(); });

  document.addEventListener('keydown', function (e) {
    if (!el.ending.hidden || e.repeat) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || tag === 'INPUT') return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (phase === 'idle') spin(); else stopNext();
    } else if (e.key === '1' || e.key === '2' || e.key === '3') {
      stopReel(Number(e.key) - 1);
    }
  });

  window.addEventListener('resize', measure);

  /* ---------- メインループ ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (let i = 0; i < reels.length; i++) reels[i].update(dt);
    requestAnimationFrame(frame);
  }

  /* ---------- 初期化 ---------- */
  try {
    if (localStorage.getItem(MUTE_KEY) === '1') {
      Sound.setMuted(true);
      el.soundBtn.textContent = '🔇';
    }
  } catch (e) { /* noop */ }

  measure();
  renderGirl();
  renderParts();
  updateHud();
  setStopButtons();
  if (state.spins === 0) say(pickLine(LINES.start), 6000);
  else say('おかえり！続きから垢抜けよ✨');
  requestAnimationFrame(frame);
})();

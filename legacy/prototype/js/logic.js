/*
 * ゲームロジック（DOM に依存しない純粋な処理）
 * ブラウザでは window.SlotLogic、Node では require() で読み込める。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SlotLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BET = 10;
  const START_COINS = 100;
  const BAITO_COINS = 50;
  const MAX_STAGE = 3;

  // 垢抜けパーツ（スロットの「カテゴリ絵柄」と 1:1 対応）
  const CATS = ['hair', 'eyes', 'makeup', 'fashion', 'acc'];
  const MAX_SCORE = CATS.length * MAX_STAGE;

  const SYMBOLS = {
    hair: { emoji: '💇', label: 'ヘア' },
    eyes: { emoji: '👀', label: '目元' },
    makeup: { emoji: '💄', label: 'メイク' },
    fashion: { emoji: '👗', label: '服' },
    acc: { emoji: '💍', label: 'アクセ' },
    imo: { emoji: '🥔', label: '芋' },
    crown: { emoji: '👑', label: '女神' },
  };
  const SYMBOL_KEYS = Object.keys(SYMBOLS);

  const STAGE_NAMES = {
    hair: ['ボサボサ黒髪', 'すっきりまとめ髪', 'ゆるふわ茶髪', 'ミルクティー巻き髪'],
    eyes: ['瓶底メガネ', '細フレームメガネ', 'コンタクトデビュー', 'カラコン×まつげ'],
    makeup: ['すっぴん', 'ほんのりチーク', 'うるちゅるリップ', 'フルメイク'],
    fashion: ['くたびれジャージ', '無地Tシャツ', 'フリルブラウス', 'きれいめワンピ'],
    acc: ['なし', 'ヘアピン', 'リボン×ピアス', 'パール全部のせ'],
  };

  // [必要な垢抜け度, 称号]
  const TITLES = [
    [0, '芋女子'],
    [3, 'ちょっと垢抜け'],
    [6, 'クラスで噂の子'],
    [9, 'インスタ映え女子'],
    [12, '読モ級美少女'],
    [15, '垢抜け女神'],
  ];

  // リール配列：7種を 3 周。どの連続 7 コマにも全絵柄が 1 つずつ入るので、
  // 最大 6 コマの「滑り」で必ず狙った絵柄を中段に止められる。
  const REEL_BASE = [
    ['hair', 'makeup', 'imo', 'fashion', 'eyes', 'acc', 'crown'],
    ['makeup', 'eyes', 'crown', 'hair', 'imo', 'acc', 'fashion'],
    ['fashion', 'crown', 'hair', 'acc', 'makeup', 'imo', 'eyes'],
  ];
  const REEL_STRIPS = REEL_BASE.map(function (b) { return b.concat(b, b); });
  const MAX_SLIP = 6;

  // レバーON時の抽選確率（残りはハズレ）
  const ODDS = {
    crown3: 0.015, // 👑👑👑 女神降臨
    imo3: 0.04, // 🥔🥔🥔 芋化
    cat3: 0.30, // パーツ 3 つ揃い
    pair: 0.18, // 2 つ揃い
  };

  const PAY = {
    crown3: 150,
    cat3: 20,
    cat3Maxed: 50, // MAX 済みパーツが揃ったときのボーナス
    imo3Floor: 30, // 芋揃いだが既に全パーツ 0 のときのなぐさめ
    crownPair: 20,
    catPair: 10,
    imoPair: 0,
  };

  function defaultParts() {
    return { hair: 0, eyes: 0, makeup: 0, fashion: 0, acc: 0 };
  }

  function defaultState() {
    return { coins: START_COINS, parts: defaultParts(), spins: 0, baito: 0, cleared: false };
  }

  function toInt(v, min, max, fallback) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(v)));
  }

  // localStorage から読んだ値を検証して安全な state にする
  function normalizeState(raw) {
    const s = defaultState();
    if (!raw || typeof raw !== 'object') return s;
    s.coins = toInt(raw.coins, 0, 1e9, s.coins);
    s.spins = toInt(raw.spins, 0, 1e9, 0);
    s.baito = toInt(raw.baito, 0, 1e9, 0);
    s.cleared = !!raw.cleared;
    if (raw.parts && typeof raw.parts === 'object') {
      CATS.forEach(function (c) { s.parts[c] = toInt(raw.parts[c], 0, MAX_STAGE, 0); });
    }
    return s;
  }

  function clone(s) {
    return Object.assign({}, s, { parts: Object.assign({}, s.parts) });
  }

  function score(parts) {
    return CATS.reduce(function (sum, c) { return sum + parts[c]; }, 0);
  }

  function titleFor(sc) {
    let t = TITLES[0][1];
    TITLES.forEach(function (row) { if (sc >= row[0]) t = row[1]; });
    return t;
  }

  function pick(arr, rng) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function canBet(state) {
    return state.coins >= BET;
  }

  function placeBet(state) {
    const s = clone(state);
    s.coins -= BET;
    s.spins += 1;
    return s;
  }

  function doBaito(state) {
    const s = clone(state);
    s.coins += BAITO_COINS;
    s.baito += 1;
    return s;
  }

  // レバーON時の内部抽選。各リールの中段に止める絵柄を決める。
  function drawOutcome(parts, rng) {
    rng = rng || Math.random;
    const r = rng();
    let acc = 0;
    if (r < (acc += ODDS.crown3)) return { kind: 'crown3', symbols: ['crown', 'crown', 'crown'] };
    if (r < (acc += ODDS.imo3)) return { kind: 'imo3', symbols: ['imo', 'imo', 'imo'] };
    if (r < (acc += ODDS.cat3)) {
      // まだ MAX でないパーツを優先して揃える
      const open = CATS.filter(function (c) { return parts[c] < MAX_STAGE; });
      const cat = pick(open.length ? open : CATS, rng);
      return { kind: 'cat3', symbols: [cat, cat, cat], cat: cat };
    }
    if (r < (acc += ODDS.pair)) {
      const s = pick(SYMBOL_KEYS, rng);
      const odd = pick(SYMBOL_KEYS.filter(function (k) { return k !== s; }), rng);
      // 右リールだけ外れる「リーチハズレ」を多めに
      const oddIdx = rng() < 0.6 ? 2 : (rng() < 0.5 ? 0 : 1);
      const symbols = [s, s, s];
      symbols[oddIdx] = odd;
      return { kind: 'pair', symbols: symbols };
    }
    return { kind: 'none', symbols: shuffle(SYMBOL_KEYS.slice(), rng).slice(0, 3) };
  }

  // 中段に並んだ絵柄から役を判定する
  function evaluate(symbols) {
    const a = symbols[0], b = symbols[1], c = symbols[2];
    if (a === b && b === c) {
      const kind = a === 'crown' ? 'crown3' : a === 'imo' ? 'imo3' : 'cat3';
      return { kind: kind, sym: a, winIdx: [0, 1, 2] };
    }
    if (a === b) return { kind: 'pair', sym: a, winIdx: [0, 1] };
    if (a === c) return { kind: 'pair', sym: a, winIdx: [0, 2] };
    if (b === c) return { kind: 'pair', sym: b, winIdx: [1, 2] };
    return { kind: 'none', sym: null, winIdx: [] };
  }

  // 役の効果を state に反映した新しい state と、演出用の情報を返す
  function applyResult(state, symbols, rng) {
    rng = rng || Math.random;
    const s = clone(state);
    const ev = evaluate(symbols);
    const changes = [];
    let coinsWon = 0;
    let note = '';

    switch (ev.kind) {
      case 'crown3':
        coinsWon = PAY.crown3;
        CATS.forEach(function (c) {
          if (s.parts[c] < MAX_STAGE) {
            changes.push({ cat: c, from: s.parts[c], to: s.parts[c] + 1 });
            s.parts[c] += 1;
          }
        });
        break;
      case 'cat3':
        if (s.parts[ev.sym] < MAX_STAGE) {
          changes.push({ cat: ev.sym, from: s.parts[ev.sym], to: s.parts[ev.sym] + 1 });
          s.parts[ev.sym] += 1;
          coinsWon = PAY.cat3;
        } else {
          coinsWon = PAY.cat3Maxed;
          note = 'maxed';
        }
        break;
      case 'imo3': {
        const down = CATS.filter(function (c) { return s.parts[c] > 0; });
        if (down.length) {
          const c = pick(down, rng);
          changes.push({ cat: c, from: s.parts[c], to: s.parts[c] - 1 });
          s.parts[c] -= 1;
        } else {
          coinsWon = PAY.imo3Floor;
          note = 'floor';
        }
        break;
      }
      case 'pair':
        coinsWon = ev.sym === 'crown' ? PAY.crownPair : ev.sym === 'imo' ? PAY.imoPair : PAY.catPair;
        break;
      default:
        break;
    }

    s.coins += coinsWon;
    return { state: s, kind: ev.kind, sym: ev.sym, winIdx: ev.winIdx, coinsWon: coinsWon, changes: changes, note: note };
  }

  return {
    BET: BET,
    START_COINS: START_COINS,
    BAITO_COINS: BAITO_COINS,
    MAX_STAGE: MAX_STAGE,
    MAX_SCORE: MAX_SCORE,
    CATS: CATS,
    SYMBOLS: SYMBOLS,
    SYMBOL_KEYS: SYMBOL_KEYS,
    STAGE_NAMES: STAGE_NAMES,
    TITLES: TITLES,
    REEL_STRIPS: REEL_STRIPS,
    MAX_SLIP: MAX_SLIP,
    ODDS: ODDS,
    PAY: PAY,
    defaultState: defaultState,
    normalizeState: normalizeState,
    score: score,
    titleFor: titleFor,
    canBet: canBet,
    placeBet: placeBet,
    doBaito: doBaito,
    drawOutcome: drawOutcome,
    evaluate: evaluate,
    applyResult: applyResult,
  };
});

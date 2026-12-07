/*
 * ロジックの整合性チェック（npm test）
 * - リール配列：どの連続 (MAX_SLIP+1) コマにも全絵柄があるか（＝抽選結果を必ず中段に止められるか）
 * - drawOutcome の結果を evaluate すると同じ役になるか
 * - applyResult がパーツ段階・コインを壊さないか
 */
const assert = require('assert');
const L = require('../js/logic.js');

const win = L.MAX_SLIP + 1;
L.REEL_STRIPS.forEach((strip, r) => {
  for (let i = 0; i < strip.length; i++) {
    const seen = new Set();
    for (let k = 0; k < win; k++) seen.add(strip[(i - k + strip.length) % strip.length]);
    L.SYMBOL_KEYS.forEach((s) => assert(seen.has(s), `reel ${r} pos ${i}: ${s} が ${win} コマ以内にない`));
  }
});

let state = L.defaultState();
for (let i = 0; i < 200000; i++) {
  if (!L.canBet(state)) state = L.doBaito(state);
  state = L.placeBet(state);
  const o = L.drawOutcome(state.parts);
  const ev = L.evaluate(o.symbols);
  assert.strictEqual(ev.kind, o.kind, `outcome ${o.kind} が ${ev.kind} と判定された: ${o.symbols}`);
  const res = L.applyResult(state, o.symbols);
  state = res.state;
  L.CATS.forEach((c) => assert(state.parts[c] >= 0 && state.parts[c] <= L.MAX_STAGE));
  assert(state.coins >= 0);
  if (i % 5000 === 0) state = L.defaultState();
}

const n = L.normalizeState({ coins: -5, parts: { hair: 9, eyes: 'x' }, spins: 3.7 });
assert.deepStrictEqual(n.parts, { hair: 3, eyes: 0, makeup: 0, fashion: 0, acc: 0 });
assert.strictEqual(n.coins, 0);
assert.strictEqual(n.spins, 3);

console.log('OK: all checks passed');

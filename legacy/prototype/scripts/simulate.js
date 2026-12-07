/*
 * バランス確認用シミュレーション（npm run sim [人数]）
 * 垢抜け度 MAX までの回転数・バイト回数・機械割を出す。
 */
const L = require('../js/logic.js');
const players = Number(process.argv[2]) || 20000;

const spinsList = [];
const baitoList = [];
let bet = 0;
let paid = 0;
const kinds = {};

for (let p = 0; p < players; p++) {
  let s = L.defaultState();
  while (L.score(s.parts) < L.MAX_SCORE && s.spins < 10000) {
    if (!L.canBet(s)) s = L.doBaito(s);
    s = L.placeBet(s);
    bet += L.BET;
    const o = L.drawOutcome(s.parts);
    const res = L.applyResult(s, o.symbols);
    paid += res.coinsWon;
    kinds[res.kind] = (kinds[res.kind] || 0) + 1;
    s = res.state;
  }
  spinsList.push(s.spins);
  baitoList.push(s.baito);
}

const q = (arr, r) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.floor((a.length - 1) * r)]; };
const mean = (arr) => arr.reduce((x, y) => x + y, 0) / arr.length;
const total = Object.values(kinds).reduce((x, y) => x + y, 0);

console.log(`players: ${players}`);
console.log(`クリアまでの回転数  平均 ${mean(spinsList).toFixed(1)} / 中央値 ${q(spinsList, 0.5)} / 90% ${q(spinsList, 0.9)} / 最大 ${Math.max(...spinsList)}`);
console.log(`バイト回数        平均 ${mean(baitoList).toFixed(2)} / 0回の割合 ${(baitoList.filter((b) => b === 0).length / players * 100).toFixed(1)}%`);
console.log(`機械割            ${(paid / bet * 100).toFixed(1)}%`);
console.log('役の出現率        ' + Object.entries(kinds).map(([k, v]) => `${k} ${(v / total * 100).toFixed(2)}%`).join(' / '));

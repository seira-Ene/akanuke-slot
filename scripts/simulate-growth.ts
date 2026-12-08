// バランス確認（npm run sim [人数]）：入学から卒業（4 回）までの成長・ランク・同世代順位を表示する
import { RANKS } from '../src/domain/rank';
import { peerRank } from '../src/domain/ranking';
import { median, quantile, simulatePlayer } from '../src/domain/simulate';
import { STAT_IDS } from '../src/domain/types';

const players = Number(process.argv[2]) || 2000;
const runs = Array.from({ length: players }, () => simulatePlayer(Math.random));
const years = [0, 1, 2, 3];

console.log(`players: ${players}\n`);
console.log(`年末の総合値（中央値）: ${years.map((y) => median(runs.map((r) => r.totalsByYear[y] ?? 0))).join(' → ')}`);
console.log(`年末の順位（中央値）: ${peerRank(60, 0)} → ${years.map((y) => median(runs.map((r) => r.peerRanksByYear[y] ?? 0))).join(' → ')} 位`);
const ranks = runs.map((r) => r.finalPeerRank);
console.log(`卒業時の順位: 上位10%の人 ${quantile(ranks, 0.1)} 位 / 中央値 ${median(ranks)} 位 / 下位10%の人 ${quantile(ranks, 0.9)} 位`);
console.log(`卒業時のステータス数（中央値）: ${RANKS.map((rank) => `${rank}以上 ${median(runs.map((r) => r.countAtLeast(rank)))}`).join(' / ')}`);
const strongValues = runs.map((r) => r.final.stats[r.final.strong]);
const weakValues = runs.map((r) => r.final.stats[r.final.weak]);
const plainValues = runs.flatMap((r) => STAT_IDS.filter((id) => id !== r.final.strong && id !== r.final.weak).map((id) => r.final.stats[id]));
console.log(`卒業時の値（中央値）: 得意 ${median(strongValues)} / ふつう ${median(plainValues)} / 苦手 ${median(weakValues)}`);
const spins = runs.flatMap((r) => r.rankUpsBySpin);
console.log(`ランクアップのあるスピンの割合: ${((spins.filter((n) => n > 0).length / spins.length) * 100).toFixed(1)}%`);
console.log(`全部 S で卒業した人: ${runs.filter((r) => r.countAtLeast('S') === 6).length} 人`);

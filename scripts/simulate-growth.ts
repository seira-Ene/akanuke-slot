// バランス確認（npm run sim [人数]）：0 歳から 30 歳（15 回）までの成長・ランク・同世代順位を表示する
import { ageOf, GOAL_TURN, MILESTONE_AGES } from '../src/domain/life';
import { RANKS } from '../src/domain/rank';
import { peerRank } from '../src/domain/ranking';
import { median, quantile, simulatePlayer } from '../src/domain/simulate';
import { STAT_IDS } from '../src/domain/types';

const players = Number(process.argv[2]) || 2000;
const runs = Array.from({ length: players }, () => simulatePlayer(Math.random));
const spins = Array.from({ length: GOAL_TURN }, (_, i) => i);
const atAge = (age: number) => age / 2 - 1; // その年齢になったスピンの番号

console.log(`players: ${players}\n`);
const milestones = MILESTONE_AGES.filter((a) => a > 0);
console.log(`節目の総合値（中央値）: ${milestones.map((a) => `${a}歳 ${median(runs.map((r) => r.totalsBySpin[atAge(a)] ?? 0))}`).join(' / ')}`);
console.log(
  `節目の順位（中央値）: 0歳 ${peerRank(60, 0)} / ${milestones.map((a) => `${a}歳 ${median(runs.map((r) => r.peerRanksBySpin[atAge(a)] ?? 0))}`).join(' / ')} 位`,
);
console.log(`年齢ごとの順位（中央値）: ${spins.map((i) => `${ageOf(i + 1)}:${median(runs.map((r) => r.peerRanksBySpin[i] ?? 0))}`).join(' ')}`);
const ranks = runs.map((r) => r.finalPeerRank);
console.log(`30歳の順位: 上位10%の人 ${quantile(ranks, 0.1)} 位 / 中央値 ${median(ranks)} 位 / 下位10%の人 ${quantile(ranks, 0.9)} 位`);
console.log(`30歳のステータス数（中央値）: ${RANKS.map((rank) => `${rank}以上 ${median(runs.map((r) => r.countAtLeast(rank)))}`).join(' / ')}`);
const strongValues = runs.map((r) => r.final.stats[r.final.strong]);
const weakValues = runs.map((r) => r.final.stats[r.final.weak]);
const plainValues = runs.flatMap((r) => STAT_IDS.filter((id) => id !== r.final.strong && id !== r.final.weak).map((id) => r.final.stats[id]));
console.log(`30歳の値（中央値）: 得意 ${median(strongValues)} / ふつう ${median(plainValues)} / 苦手 ${median(weakValues)}`);
console.log(`A以上の数の分布: ${[0, 1, 2, 3, 4, 5, 6].map((n) => `${n}個 ${runs.filter((r) => r.countAtLeast('A') === n).length}`).join(' / ')}`);
const rankUps = runs.flatMap((r) => r.rankUpsBySpin);
console.log(`ランクアップのあるスピンの割合: ${((rankUps.filter((n) => n > 0).length / rankUps.length) * 100).toFixed(1)}%`);
console.log(`全部 S でゴールした人: ${runs.filter((r) => r.countAtLeast('S') === 6).length} 人`);

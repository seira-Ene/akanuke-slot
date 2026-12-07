// バランス確認（npm run sim [人数]）：卒業までの成長・ランク・同世代順位を、アクションの完了率ごとに表示する
import { SAMPLE_CATEGORIES } from '../src/data/sampleData';
import { RANKS } from '../src/domain/rank';
import { median, simulatePlayer } from '../src/domain/simulate';
import { peerRank } from '../src/domain/ranking';

const players = Number(process.argv[2]) || 2000;
const categories = SAMPLE_CATEGORIES;

console.log(`players: ${players}\n`);
for (const rate of [0, 0.3, 0.7, 1]) {
  const runs = Array.from({ length: players }, () => simulatePlayer(categories, rate, Math.random));
  const byYear = [0, 1, 2, 3].map((y) => median(runs.map((r) => r.totalsByYear[y] ?? 0)));
  const rankCounts = RANKS.map((rank) => `${rank}以上 ${median(runs.map((r) => r.countAtLeast(rank)))}`).join(' / ');
  console.log(`完了率 ${rate * 100}%`);
  console.log(`  学年末の総合値（中央値）: ${byYear.join(' → ')}`);
  console.log(`  卒業時の順位（中央値）: ${median(runs.map((r) => r.finalPeerRank))} 位`);
  console.log(`  卒業時のステータス数（中央値）: ${rankCounts}`);
  const yearRanks = [12, 24, 36, 48].map((turn, i) => peerRank(byYear[i] ?? 0, turn));
  console.log(`  学年末の順位（中央値の総合値で）: ${yearRanks.join(' → ')} 位\n`);
}
console.log(`初期状態（総合値 60, turn 0）の順位: ${peerRank(60, 0)} 位`);

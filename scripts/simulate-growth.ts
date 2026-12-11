// バランス確認（npm run sim [人数]）：0 歳から 30 歳（15 回）までの成長・ランク・同世代順位を表示する
import { newGame, spin } from '../src/domain/game';
import { ageOf, GOAL_TURN, MILESTONE_AGES } from '../src/domain/life';
import { FLASH_COLORS, hasPromotion, presentationOf, type Presentation } from '../src/domain/presentation';
import { RANKS } from '../src/domain/rank';
import { peerRank } from '../src/domain/ranking';
import { median, quantile, simulatePlayer } from '../src/domain/simulate';
import { kakuhenEventOf, type KakuhenEvent } from '../src/domain/kakuhen';
import { isJackpotSpin } from '../src/domain/jackpot';
import { fullScreenOf } from '../src/domain/stage';
import { STAT_IDS, type ChanceLevel } from '../src/domain/types';

const players = Number(process.argv[2]) || 2000;
const runs = Array.from({ length: players }, () => simulatePlayer(Math.random));
const spins = Array.from({ length: GOAL_TURN }, (_, i) => i);
const atAge = (age: number) => age / 2 - 1; // その年齢になったスピンの番号

console.log(`players: ${players}\n`);
const milestones = MILESTONE_AGES.filter((a) => a > 0);
console.log(
  `節目の総合値（中央値）: ${milestones.map((a) => `${a}歳 ${median(runs.map((r) => r.totalsBySpin[atAge(a)] ?? 0))}`).join(' / ')}`,
);
console.log(
  `節目の順位（中央値）: 0歳 ${peerRank(60, 0)} / ${milestones.map((a) => `${a}歳 ${median(runs.map((r) => r.peerRanksBySpin[atAge(a)] ?? 0))}`).join(' / ')} 位`,
);
console.log(
  `年齢ごとの順位（中央値）: ${spins.map((i) => `${ageOf(i + 1)}:${median(runs.map((r) => r.peerRanksBySpin[i] ?? 0))}`).join(' ')}`,
);
const ranks = runs.map((r) => r.finalPeerRank);
console.log(
  `30歳の順位: 上位1%の人 ${quantile(ranks, 0.01).toLocaleString('ja-JP')} 位 / 上位10%の人 ${quantile(ranks, 0.1).toLocaleString('ja-JP')} 位 / 中央値 ${median(ranks).toLocaleString('ja-JP')} 位 / 下位10%の人 ${quantile(ranks, 0.9).toLocaleString('ja-JP')} 位 / 1位の人 ${((ranks.filter((r) => r === 1).length / ranks.length) * 100).toFixed(2)}%`,
);
console.log(
  `30歳のステータス数（中央値）: ${RANKS.map((rank) => `${rank}以上 ${median(runs.map((r) => r.countAtLeast(rank)))}`).join(' / ')}`,
);
const strongValues = runs.map((r) => r.final.stats[r.final.strong]);
const weakValues = runs.map((r) => r.final.stats[r.final.weak]);
const plainValues = runs.flatMap((r) =>
  STAT_IDS.filter((id) => id !== r.final.strong && id !== r.final.weak).map((id) => r.final.stats[id]),
);
console.log(`30歳の値（中央値）: 得意 ${median(strongValues)} / ふつう ${median(plainValues)} / 苦手 ${median(weakValues)}`);
console.log(
  `A以上の数の分布: ${[0, 1, 2, 3, 4, 5, 6].map((n) => `${n}個 ${runs.filter((r) => r.countAtLeast('A') === n).length}`).join(' / ')}`,
);
const rankUps = runs.flatMap((r) => r.rankUpsBySpin);
console.log(`ランクアップのあるスピンの割合: ${((rankUps.filter((n) => n > 0).length / rankUps.length) * 100).toFixed(1)}%`);
console.log(`全部 S でゴールした人: ${runs.filter((r) => r.countAtLeast('S') === 6).length} 人`);
const cutInCounts = runs.map((r) => r.cutIns.filter((k) => k !== null && k !== 'goal').length);
console.log(
  `カットイン（ゴール以外）の回数/周: 中央値 ${median(cutInCounts)} / 上位10% ${quantile(cutInCounts, 0.9)} / 0回の人 ${cutInCounts.filter((n) => n === 0).length} 人`,
);
for (const kind of ['rankS', 'rainbow', 'bigGain'] as const) {
  console.log(
    `  ${kind}: 1周あたり平均 ${(runs.reduce((n, r) => n + r.cutIns.filter((k) => k === kind).length, 0) / players).toFixed(2)} 回`,
  );
}
console.log(
  `★の分布: ${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((s) => `★${s} ${((runs.filter((r) => r.stars === s).length / runs.length) * 100).toFixed(2)}%`).join(' / ')}（中央値 ★${median(runs.map((r) => r.stars ?? 0))}）`,
);

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
/** タイムスリップで戻った分も含めた、全員のスピンの数 */
const allSpins = sum(runs.map((r) => r.spins));
console.log(
  `チャンスゾーン: 1 周あたり平均 ${(sum(runs.map((r) => r.zones)) / players).toFixed(2)} 回（0 回の人 ${runs.filter((r) => r.zones === 0).length} 人）`,
);
{
  const entries = sum(runs.map((r) => r.kakuhenEntries));
  const kSpins = sum(runs.map((r) => r.kakuhenSpins));
  console.log(
    `確変: 1 回以上突入した人生 ${((runs.filter((r) => r.kakuhenEntries > 0).length / players) * 100).toFixed(1)}% / 1 周あたり突入 ${(entries / players).toFixed(2)} 回 / 1 回の突入で平均 ${(kSpins / Math.max(1, entries)).toFixed(2)} 回 / 確変で回したスピン ${((kSpins / allSpins) * 100).toFixed(1)}%`,
  );
}
{
  const entries = sum(runs.map((r) => r.awakeningEntries));
  const zSpins = sum(runs.map((r) => r.awakeningSpins));
  console.log(
    `覚醒ゾーン: 画面が割れたスピン ${((entries / allSpins) * 100).toFixed(2)}% / 1 回以上入った人生 ${((runs.filter((r) => r.awakeningEntries > 0).length / players) * 100).toFixed(1)}% / ゾーンで回したスピン ${((zSpins / allSpins) * 100).toFixed(1)}%`,
  );
}
{
  const slips = { red: 0, gold: 0, rainbow: 0 };
  for (const r of runs) if (r.slip) slips[r.slip]++;
  const pct = (n: number) => `${((n / players) * 100).toFixed(1)}%`;
  const medianOf = (grade: 'red' | 'gold' | 'rainbow') => median(runs.filter((r) => r.slip === grade).map((r) => r.finalTotal));
  console.log(
    `タイムスリップ抽選（30 歳）: 赤 ${pct(slips.red)} / 金（24 歳へ）${pct(slips.gold)} / 虹（20 歳へ）${pct(slips.rainbow)}。30 歳の総合値の中央値 赤 ${medianOf('red')} / 金 ${medianOf('gold')} / 虹 ${medianOf('rainbow')}`,
  );
}
const issued = sum(runs.map((r) => r.missionsIssued));
console.log(
  `特別ミッション: 1 周あたり発生 ${(issued / players).toFixed(2)} 回 / 成功率 ${((sum(runs.map((r) => r.missionsSucceeded)) / issued) * 100).toFixed(1)}%`,
);
for (const kind of ['weakRankUp', 'rainbows', 'totalGain', 'newA', 'newS'] as const) {
  const rs = runs.flatMap((r) => r.missionResults.filter((m) => m.kind === kind));
  if (rs.length === 0) continue;
  console.log(`  ${kind}: 成功率 ${((rs.filter((m) => m.success).length / Math.max(1, rs.length)) * 100).toFixed(1)}%`);
}

// スロットの期待度演出：出現率と信頼度（虹 2 マス以上だった割合）
{
  const lives = players;
  const samples: { p: Presentation; rainbows: number; bads: number; zone: ChanceLevel | null; kakuhen: KakuhenEvent | null; jackpot: boolean }[] = [];
  for (let n = 0; n < lives; n++) {
    let state = newGame(Math.random);
    while (state.turn < GOAL_TURN) {
      const next = spin(state, Math.random);
      const gains = next.lastSpin?.gains;
      samples.push({
        p: presentationOf(state, next, Math.random),
        rainbows: gains ? STAT_IDS.filter((id) => gains[id].rarity === 'rainbow').length : 0,
        bads: gains ? STAT_IDS.filter((id) => gains[id].rarity === 'bad').length : 0,
        zone: state.chance,
        kakuhen: kakuhenEventOf(state, next),
        jackpot: isJackpotSpin(state, next),
      });
      state = next;
    }
  }
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const of = (f: (s: (typeof samples)[number]) => boolean) => samples.filter(f);
  const report = (label: string, xs: typeof samples) =>
    `${label} ${pct(xs.length / samples.length)}（信頼度 ${xs.length ? pct(xs.filter((s) => s.rainbows >= 2).length / xs.length) : '-'}）`;
  console.log(`\n演出（${samples.length} スピン）`);
  console.log(
    `  予告: ${FLASH_COLORS.map((c) =>
      report(
        c,
        of((s) => s.p.flash === c),
      ),
    ).join(' / ')}`,
  );
  console.log(
    `  擬似連: ${report(
      '×2',
      of((s) => s.p.pseudo === 2),
    )} / ${report(
      '×3',
      of((s) => s.p.pseudo === 3),
    )}`,
  );
  console.log(
    `  ${report(
      '先告知',
      of((s) => s.p.lamp),
    )} / ${report(
      '後告知',
      of((s) => hasPromotion(s.p)),
    )} / ${report(
      'プレミアム',
      of((s) => s.p.premium),
    )}`,
  );
  console.log(`  1 人生あたり: プレミアム ${(of((s) => s.p.premium).length / lives).toFixed(3)} 回`);
  console.log(
    `  BAD のマス: どこかに出るスピン ${pct(of((s) => s.bads > 0).length / samples.length)} / 1 人生あたり ${(sum(samples.map((s) => s.bads)) / lives).toFixed(2)} マス`,
  );
  console.log(
    `  画面全体が切り替わる回（シャッター・発展ビュー・確変の突入と継続の抽選）: ${pct(of((s) => fullScreenOf(s.zone, s.p, s.kakuhen, s.jackpot)).length / samples.length)}`,
  );
}

import { CUT_IN_RULES, totalGain } from './effects';
import { kakuhenEventOf } from './kakuhen';
import { toRank } from './rank';
import { STAT_IDS, type GameState } from './types';

/**
 * 大当たり級の目（いい目）。押した瞬間〜止まるまでの演出（予告・ナビ・擬似連・先告知・後告知・溜め・シャッター）は
 * この回にだけ出し、この回には必ず 1 つ以上出す（ガセなし。presentation.test.ts・buildup.test.ts の 10 万回の抽選で保証）。
 * PREMIUM・確変突入・虹 2 マス以上・S 到達・6 マスの合計 +160 以上（30 歳のゴールの回も、これを満たせば）。
 * 金・虹 1 マスだけの回（全スピンの 6 割ほど）はマスの色とランクアップで見せ、演出は出さない
 */
export function isJackpotSpin(before: GameState, after: GameState): boolean {
  const last = after.lastSpin;
  if (last === null || after.turn !== before.turn + 1) return false;
  if (last.premium) return true;
  if (kakuhenEventOf(before, after)?.kind === 'enter') return true;
  const rainbows = STAT_IDS.filter((id) => last.gains[id].rarity === 'rainbow').length;
  if (rainbows >= CUT_IN_RULES.minRainbows) return true;
  if (STAT_IDS.some((id) => toRank(before.stats[id]) !== 'S' && toRank(after.stats[id]) === 'S')) return true;
  return totalGain(after) >= CUT_IN_RULES.minTotalGain;
}

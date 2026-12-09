import { randomInt } from './random';
import { mapStatIds, type GameState, type Rarity, type Rng, type SpinGains, type StatGain, type StatId } from './types';

/** ステータスの上限 */
export const STAT_MAX = 999;
/** ステータスの下限（BAD のマスで下がっても 0 で止まる） */
export const STAT_MIN = 0;

/** 成長値の表示（「+14」、BAD は「−9」。数学のマイナス記号） */
export function formatDelta(delta: number): string {
  return delta < 0 ? `−${-delta}` : `+${delta}`;
}

/** ステータスに足す（下限 0・上限 999） */
export function addStat(value: number, delta: number): number {
  return Math.max(STAT_MIN, Math.min(STAT_MAX, value + delta));
}

/**
 * レアリティごとの成長値の範囲（得意・苦手の補正前）。1 回のスピン = 2 年ぶんの成長。
 * BAD は下がる量（−min〜−max。得意・苦手の倍率はかけない。得意のステータスだけは半分（切り上げ）で −3〜−8）。
 * 目安（npm run sim）：15 回（0〜30 歳）で、ふつうのステータスは B〜A、得意は S に届く。
 */
export const RARITY_RANGE: Readonly<Record<Rarity, { min: number; max: number }>> = {
  bad: { min: 5, max: 15 },
  normal: { min: 9, max: 15 },
  gold: { min: 20, max: 26 },
  rainbow: { min: 32, max: 38 },
};

/** レアリティの確率（虹・金・BAD。ノーマルは残り） */
export interface RarityOdds {
  readonly rainbow: number;
  readonly gold: number;
  readonly bad: number;
}

/** ふだんのレアリティの確率（チャンスゾーンの確率は chance.ts）。BAD は 1 マス 10%（スピンの約 37% で、どこかのマスに出る。1 人生で約 7 マス） */
export const RARITY_ODDS: RarityOdds = { rainbow: 0.05, gold: 0.25, bad: 0.1 };

export const STRONG_MULTIPLIER = 1.5;
export const WEAK_MULTIPLIER = 0.7;

/**
 * マスの色は最後の値で決める（得意 ×1.5・苦手 ×0.7・覚醒 ×1.2 をかけたあと）：
 * マイナスは BAD、+30 以上は虹、+20〜29 はゴールド、+19 以下はノーマル（+0〜9 は青、+10〜19 は赤）。
 * 抽選したレアリティは値の範囲を決めるだけで、マスのレアリティは値から決め直す（虹の予告・カットイン・ミッション・確変突入と色が必ず一致する）
 */
export const RAINBOW_MIN = 30;
export const GOLD_MIN = 20;
export const RED_MIN = 10;

/** 値からマスのレアリティを決める */
export function rarityOfDelta(delta: number): Rarity {
  if (delta < 0) return 'bad';
  if (delta >= RAINBOW_MIN) return 'rainbow';
  if (delta >= GOLD_MIN) return 'gold';
  return 'normal';
}

/** マスの色：BAD・青（+0〜9）・赤（+10〜19）・ゴールド・虹 */
export type GainTone = 'bad' | 'blue' | 'red' | 'gold' | 'rainbow';

/** マスの色（ノーマルは値で青と赤に分ける。後告知で化けているマスは見せかけのレアリティで塗る） */
export function toneOf(gain: StatGain): GainTone {
  if (gain.rarity === 'normal') return gain.delta >= RED_MIN ? 'red' : 'blue';
  return gain.rarity;
}

/** 1 マスぶんのレアリティを抽選する（0 に近いほど虹、1 に近い端の bad の幅が BAD） */
export function rollRarity(rng: Rng, odds: RarityOdds = RARITY_ODDS): Rarity {
  const r = rng();
  if (r < odds.rainbow) return 'rainbow';
  if (r < odds.rainbow + odds.gold) return 'gold';
  if (r >= 1 - odds.bad) return 'bad';
  return 'normal';
}

/** 得意・苦手の補正をかける（端数切り捨て、最低 +1） */
export function applyAffinity(base: number, id: StatId, strong: StatId, weak: StatId): number {
  if (id === strong) return Math.floor(base * STRONG_MULTIPLIER);
  if (id === weak) return Math.max(1, Math.floor(base * WEAK_MULTIPLIER));
  return base;
}

/**
 * 6 マスの成長を抽選する（抽選したレアリティで値の範囲を決め、マスのレアリティは最後の値で決める）。
 * 乱数は STAT_IDS の順に「レアリティ → 値」の順で使う（テストで結果を固定できるように順番を固定）。
 * multiplier：伸びの倍率（覚醒ゾーンは ×1.2。得意・苦手の補正のあとにかけて端数は切り捨て。BAD にはかけない）
 */
export function rollGains(
  state: Pick<GameState, 'strong' | 'weak'>,
  rng: Rng,
  odds: RarityOdds = RARITY_ODDS,
  multiplier = 1,
): SpinGains {
  return mapStatIds((id) => {
    const rarity = rollRarity(rng, odds);
    const { min, max } = RARITY_RANGE[rarity];
    const value = randomInt(min, max, rng);
    // BAD は倍率をかけずに下げる。得意のステータスは崩れにくいので、下がる量は半分（切り上げ）
    const delta =
      rarity === 'bad'
        ? -(id === state.strong ? Math.ceil(value / 2) : value)
        : Math.floor(applyAffinity(value, id, state.strong, state.weak) * multiplier);
    // マスのレアリティは最後の値で決め直す（得意のゴールドが +30 を超えたら虹、苦手の虹が +30 に届かなければゴールド）
    return { delta, rarity: rarityOfDelta(delta) };
  });
}

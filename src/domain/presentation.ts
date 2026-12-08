import { RANKS, toRank } from './rank';
import { mapStatIds, STAT_IDS, type GameState, type Rarity, type Rng, type SpinGains, type StatId } from './types';

/**
 * スピンの演出の抽選（先に結果、あとから演出）。
 * 結果（6 マスのレアリティと成長値）は spin() で決まっている。ここでは結果を見て、どの演出で見せるかを選ぶだけ。
 * - 確定演出はうそをつかない：虹の予告・先告知・プレミアムは、条件を満たす回にしか出ない。後告知で化けるマスは本当にレインボー
 * - 煽りのガセ（青や「注目！」なのにノーマル）はあってよい
 * 演出の抽選は結果の抽選とは別の乱数（effectRng）を使うので、結果には影響しない。
 */

/** 結果の格（当たりの大きさ）。0 通常／1 チャンス／2 激アツ／3 大当たり */
export type Grade = 0 | 1 | 2 | 3;

/** 予告フラッシュの色（弱い順） */
export const FLASH_COLORS = ['blue', 'yellow', 'red', 'rainbow'] as const;
export type FlashColor = (typeof FLASH_COLORS)[number];

/** ターゲットナビ。focus：注目！／hot：激アツ！ */
export type Navi = 'focus' | 'hot';

/** 擬似連の段数。1 = なし、2 = ×2、3 = ×3 */
export type Pseudo = 1 | 2 | 3;

/** 抽選表（重みは足して 1。左から弱い順） */
type Table<T> = readonly (readonly [T, number])[];

/** 予告フラッシュ（格ごと） */
export const FLASH_TABLE: Readonly<Record<Grade, Table<FlashColor | null>>> = {
  0: [
    [null, 0.8],
    ['blue', 0.17],
    ['yellow', 0.03],
  ],
  1: [
    [null, 0.4],
    ['blue', 0.3],
    ['yellow', 0.22],
    ['red', 0.08],
  ],
  2: [
    [null, 0.1],
    ['blue', 0.15],
    ['yellow', 0.3],
    ['red', 0.4],
    ['rainbow', 0.05],
  ],
  3: [
    ['blue', 0.05],
    ['yellow', 0.2],
    ['red', 0.5],
    ['rainbow', 0.25],
  ],
};

/** 擬似連（格ごと） */
export const PSEUDO_TABLE: Readonly<Record<Grade, Table<Pseudo>>> = {
  0: [
    [1, 0.97],
    [2, 0.03],
  ],
  1: [
    [1, 0.7],
    [2, 0.25],
    [3, 0.05],
  ],
  2: [
    [1, 0.25],
    [2, 0.45],
    [3, 0.3],
  ],
  3: [
    [1, 0.1],
    [2, 0.3],
    [3, 0.6],
  ],
};

/** ターゲットナビ（そのマスのレアリティごと） */
export const NAVI_TABLE: Readonly<Record<Rarity, Table<Navi | null>>> = {
  // BAD のマスには「激アツ！」を出さない（「注目！」のガセはまれにある）
  bad: [
    [null, 0.98],
    ['focus', 0.02],
  ],
  normal: [
    [null, 0.97],
    ['focus', 0.03],
  ],
  gold: [
    [null, 0.77],
    ['focus', 0.2],
    ['hot', 0.03],
  ],
  rainbow: [
    [null, 0.35],
    ['focus', 0.25],
    ['hot', 0.4],
  ],
};

/** 先告知（ハートランプ）の確率：虹のマス数ごと（0 なら出ない） */
export function lampRate(rainbows: number): number {
  if (rainbows >= 3) return 0.25;
  if (rainbows === 2) return 0.15;
  if (rainbows === 1) return 0.06;
  return 0;
}

/** 後告知（昇格）の確率（虹 1 マス以上で、先告知もプレミアムもない回） */
export const PROMOTE_RATE = 0.12;
/** 後告知で、虹のマスをそれぞれ化けさせる確率（最低 1 マス） */
export const DISGUISE_RATE = 0.5;
/** 化けさせるとき、ゴールドに見せる確率（残りはノーマル） */
export const DISGUISE_GOLD_RATE = 0.6;
/** プレミアムの確率（条件を満たす回のうち） */
export const PREMIUM_RATE = 0.04;

export interface Presentation {
  /** 👑 PREMIUM 確定!!（虹 2 マス以上か、2 ランク以上上がるステータスがある回だけ） */
  readonly premium: boolean;
  /** 先告知：ハートランプが光る（虹 1 マス以上が確定） */
  readonly lamp: boolean;
  /** 予告フラッシュの色（なしは null） */
  readonly flash: FlashColor | null;
  /** 擬似連の段数 */
  readonly pseudo: Pseudo;
  /** ターゲットナビ（マスごと） */
  readonly navi: Readonly<Record<StatId, Navi | null>>;
  /** 後告知：止まった時点で見せるレアリティ（化けさせないマスは null）。1 つでもあれば昇格演出 */
  readonly disguise: Readonly<Record<StatId, Rarity | null>>;
}

/** 演出なし（演出を選ぶ前・保存データから表示するとき） */
export const NO_PRESENTATION: Presentation = {
  premium: false,
  lamp: false,
  flash: null,
  pseudo: 1,
  navi: mapStatIds(() => null),
  disguise: mapStatIds(() => null),
};

const countOf = (gains: SpinGains, rarity: Rarity) => STAT_IDS.filter((id) => gains[id].rarity === rarity).length;

/** 結果の格 */
export function gradeOf(gains: SpinGains): Grade {
  const rainbows = countOf(gains, 'rainbow');
  if (rainbows >= 3) return 3;
  if (rainbows === 2) return 2;
  if (rainbows === 1 || countOf(gains, 'gold') >= 3) return 1;
  return 0;
}

/** プレミアムを出してよい回か（虹 2 マス以上、または 1 回で 2 ランク以上上がるステータスがある） */
export function premiumEligible(before: GameState, after: GameState): boolean {
  const last = after.lastSpin;
  if (last === null) return false;
  if (countOf(last.gains, 'rainbow') >= 2) return true;
  return STAT_IDS.some((id) => RANKS.indexOf(toRank(after.stats[id])) - RANKS.indexOf(toRank(before.stats[id])) >= 2);
}

/** 表から 1 つ選ぶ（r は 0 以上 1 未満） */
export function pick<T>(table: Table<T>, r: number): T {
  let acc = 0;
  for (const [value, weight] of table) {
    acc += weight;
    if (r < acc) return value;
  }
  const last = table.at(-1);
  if (last === undefined) throw new Error('抽選表が空です');
  return last[0];
}

/**
 * 結果（before → after）に合わせて演出を選ぶ。
 * 乱数は常に同じ数（23 個）を同じ順で使う：
 * プレミアム → 先告知 → 後告知 → 化けさせるか・見せる色（STAT_IDS の順に 2 個ずつ） → 予告 → 擬似連 → ナビ（STAT_IDS の順）
 */
export function presentationOf(before: GameState, after: GameState, rng: Rng): Presentation {
  const last = after.lastSpin;
  const rPremium = rng();
  const rLamp = rng();
  const rPromote = rng();
  const rDisguise = STAT_IDS.map((): readonly [number, number] => [rng(), rng()]);
  const rFlash = rng();
  const rPseudo = rng();
  const rNavi = STAT_IDS.map(() => rng());
  if (last === null) return NO_PRESENTATION;

  const gains = last.gains;
  const rainbows = countOf(gains, 'rainbow');

  // プレミアム：それだけで見せる（ほかの予告・告知は出さない）
  if (premiumEligible(before, after) && rPremium < PREMIUM_RATE) {
    return { ...NO_PRESENTATION, premium: true };
  }
  // 先告知：ランプが光るだけ（予告・ナビ・擬似連は出さない）
  if (rLamp < lampRate(rainbows)) {
    return { ...NO_PRESENTATION, lamp: true };
  }

  // 後告知：虹のマスの一部を、止まった時点ではゴールドかノーマルに見せる
  let disguise: Record<StatId, Rarity | null> = mapStatIds(() => null);
  if (rainbows > 0 && rPromote < PROMOTE_RATE) {
    disguise = mapStatIds((id) => {
      const [rWhether, rColor] = rDisguise[STAT_IDS.indexOf(id)] ?? [1, 1];
      if (gains[id].rarity !== 'rainbow' || rWhether >= DISGUISE_RATE) return null;
      return rColor < DISGUISE_GOLD_RATE ? 'gold' : 'normal';
    });
    // 1 つも選ばれなかったら、最初の虹のマスを化けさせる
    const first = STAT_IDS.find((id) => gains[id].rarity === 'rainbow');
    if (first !== undefined && STAT_IDS.every((id) => disguise[id] === null)) {
      const rColor = rDisguise[STAT_IDS.indexOf(first)]?.[1] ?? 1;
      disguise = { ...disguise, [first]: rColor < DISGUISE_GOLD_RATE ? 'gold' : 'normal' };
    }
  }

  // 予告・擬似連・ナビは「止まった時点で見せる結果」で選ぶ（昇格をネタばらししないように）
  const shown: SpinGains = mapStatIds((id) => {
    const d = disguise[id];
    return d === null ? gains[id] : { ...gains[id], rarity: d };
  });
  const grade = gradeOf(shown);
  return {
    premium: false,
    lamp: false,
    flash: pick(FLASH_TABLE[grade], rFlash),
    pseudo: pick(PSEUDO_TABLE[grade], rPseudo),
    navi: mapStatIds((id) => pick(NAVI_TABLE[shown[id].rarity], rNavi[STAT_IDS.indexOf(id)] ?? 1)),
    disguise,
  };
}

/** 後告知（昇格演出）がある回か */
export function hasPromotion(p: Presentation): boolean {
  return STAT_IDS.some((id) => p.disguise[id] !== null);
}

/** 止まった時点で見せるレアリティ（化けさせるマスは見せかけの色） */
export function shownRarity(p: Presentation, gains: SpinGains, id: StatId): Rarity {
  return p.disguise[id] ?? gains[id].rarity;
}

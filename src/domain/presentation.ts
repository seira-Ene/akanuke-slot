import { isJackpotSpin } from './jackpot';
import { mapStatIds, STAT_IDS, type GameState, type Rarity, type Rng, type SpinGains, type StatId } from './types';

/**
 * スピンの演出の抽選（先に結果、あとから演出）。
 * 結果（6 マスのレアリティと成長値）は spin() で決まっている。ここでは結果を見て、どの演出で見せるかを選ぶだけ。
 * - ガセなし：予告・ナビ・擬似連・先告知・後告知は、大当たり級の目（isJackpotSpin）の回にだけ出す
 * - 大当たり級の回には、必ず 1 つ以上出す（何も選ばれなかったら予告フラッシュを出す）
 * - 色・段数は熱さの目安：虹の予告は虹 2 マス以上、先告知は虹 1 マス以上、後告知で化けるマスは本当にレインボー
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

/**
 * 予告フラッシュ（大当たり級の回の、見せる結果の格ごと）。大当たり級でない回には出さない（ガセなし）。
 * 格 0・1 は S 到達・大成長・確変突入（ミッション達成から）のような、虹の少ない大当たり
 */
export const FLASH_TABLE: Readonly<Record<Grade, Table<FlashColor | null>>> = {
  0: [
    [null, 0.5],
    ['blue', 0.3],
    ['yellow', 0.2],
  ],
  1: [
    [null, 0.4],
    ['blue', 0.2],
    ['yellow', 0.25],
    ['red', 0.15],
  ],
  2: [
    [null, 0.25],
    ['blue', 0.1],
    ['yellow', 0.25],
    ['red', 0.35],
    ['rainbow', 0.05],
  ],
  3: [
    ['blue', 0.05],
    ['yellow', 0.2],
    ['red', 0.5],
    ['rainbow', 0.25],
  ],
};

/** 擬似連（大当たり級の回の、格ごと） */
export const PSEUDO_TABLE: Readonly<Record<Grade, Table<Pseudo>>> = {
  0: [
    [1, 0.8],
    [2, 0.2],
  ],
  1: [
    [1, 0.6],
    [2, 0.3],
    [3, 0.1],
  ],
  2: [
    [1, 0.4],
    [2, 0.35],
    [3, 0.25],
  ],
  3: [
    [1, 0.1],
    [2, 0.3],
    [3, 0.6],
  ],
};

/** ターゲットナビ（大当たり級の回の、そのマスの見せるレアリティごと）。ノーマル・BAD のマスには出さない（ガセなし） */
export const NAVI_TABLE: Readonly<Record<Rarity, Table<Navi | null>>> = {
  bad: [[null, 1]],
  normal: [[null, 1]],
  gold: [
    [null, 0.7],
    ['focus', 0.27],
    ['hot', 0.03],
  ],
  rainbow: [
    [null, 0.4],
    ['focus', 0.2],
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
// PREMIUM はスピンの結果の側で抽選する（必ず確変に突入するので、うそをつかないように）。抽選は src/domain/kakuhen.ts
export { PREMIUM_RATE, premiumEligible } from './kakuhen';

export interface Presentation {
  /** 👑 PREMIUM 確定!!（結果の lastSpin.premium をそのまま出す。確変突入が確定） */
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

/** 「なし」を除いた予告フラッシュの表（大当たり級なのにほかに何も選ばれなかった回に使う。重みは足して 1 にし直す） */
export function sureFlashTable(grade: Grade): Table<FlashColor> {
  const rows = FLASH_TABLE[grade].flatMap(([color, w]): (readonly [FlashColor, number])[] => (color === null ? [] : [[color, w]]));
  const sum = rows.reduce((acc, [, w]) => acc + w, 0);
  return rows.map(([color, w]) => [color, w / sum] as const);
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
 * （プレミアムの分は読み飛ばす） → 先告知 → 後告知 → 化けさせるか・見せる色（STAT_IDS の順に 2 個ずつ） → 予告 → 擬似連 → ナビ（STAT_IDS の順）
 * プレミアムは結果（lastSpin.premium）で決まっている
 */
export function presentationOf(before: GameState, after: GameState, rng: Rng): Presentation {
  const last = after.lastSpin;
  rng(); // 以前のプレミアムの抽選の分（数と順番を変えないため）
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
  if (last.premium) {
    return { ...NO_PRESENTATION, premium: true };
  }
  // 大当たり級でない回は、何も出さない（ガセなし。金・虹 1 マスはマスの色で見せる）
  if (!isJackpotSpin(before, after)) return NO_PRESENTATION;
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
  const flash = pick(FLASH_TABLE[grade], rFlash);
  const pseudo = pick(PSEUDO_TABLE[grade], rPseudo);
  const navi = mapStatIds((id) => pick(NAVI_TABLE[shown[id].rarity], rNavi[STAT_IDS.indexOf(id)] ?? 1));
  // 大当たり級の回には必ず演出を出す：予告・擬似連・ナビ・後告知のどれも選ばれなかったら、予告フラッシュを出す
  const quiet = flash === null && pseudo === 1 && STAT_IDS.every((id) => navi[id] === null && disguise[id] === null);
  return {
    premium: false,
    lamp: false,
    flash: quiet ? pick(sureFlashTable(grade), rFlash) : flash,
    pseudo,
    navi,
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

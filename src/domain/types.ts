/** アプリ全体で使うドメインの型。UI・データ層はこの型だけを介してやり取りする。 */

/** 6 つのステータス（＝スロットのカテゴリ）。DB の categories.id と同じ値。並びは画面の表示順の既定値。 */
export const STAT_IDS = ['skincare', 'hair', 'makeup', 'fashion', 'body', 'lifestyle'] as const;
export type StatId = (typeof STAT_IDS)[number];

export function isStatId(v: unknown): v is StatId {
  return STAT_IDS.some((id) => id === v);
}

/** 0 以上 1 未満の数を返す乱数関数。テストでは固定値を返す関数を渡す。 */
export type Rng = () => number;

/** カテゴリの項目（DB の items。第 4 週でリアルアクションを廃止したため、今はゲームでは使っていない） */
export interface MenuItem {
  readonly id: number;
  readonly title: string;
}

/** ステータス 1 つぶんのカテゴリ */
export interface Category {
  readonly id: StatId;
  readonly name: string;
  readonly emoji: string;
  /** 画面に並べる順番（小さいほど左上） */
  readonly sortOrder: number;
  readonly items: readonly MenuItem[];
}

export type Rarity = 'normal' | 'gold' | 'rainbow';

export type Stats = Readonly<Record<StatId, number>>;

/** 1 マスぶんの成長 */
export interface StatGain {
  readonly delta: number;
  readonly rarity: Rarity;
}

/** 1 回のスピンで 6 マスに出た成長 */
export type SpinGains = Readonly<Record<StatId, StatGain>>;

/** 1 回のスピン（= 2 年ぶん）の記録 */
export interface SpinRecord {
  /** この周の何回目のスピンか（0 始まり）。スピン前の GameState.turn と同じ値 */
  readonly turn: number;
  readonly gains: SpinGains;
}

/** ゲームの状態（保存・復元の単位） */
export interface GameState {
  /** 何周目か（0 始まり）。30 歳でゴールして「もう一度人生を始める」と 1 増える */
  readonly cycle: number;
  /** この周で回した回数。年齢 = turn × 2（src/domain/life.ts）。GOAL_TURN（15）で 30 歳ゴール */
  readonly turn: number;
  readonly stats: Stats;
  /** 得意カテゴリ（成長 ×1.5） */
  readonly strong: StatId;
  /** 苦手カテゴリ（成長 ×0.7） */
  readonly weak: StatId;
  /** この周の直近のスピン。まだ回していなければ null */
  readonly lastSpin: SpinRecord | null;
}

/**
 * 6 ステータスそれぞれに f を適用したオブジェクトを作る（型キャストなしで Record<StatId, T> を得るため）。
 * f は STAT_IDS と同じ順番で呼ばれる（乱数の消費順を固定するため）。
 */
export function mapStatIds<T>(f: (id: StatId) => T): Record<StatId, T> {
  return {
    skincare: f('skincare'),
    hair: f('hair'),
    makeup: f('makeup'),
    fashion: f('fashion'),
    body: f('body'),
    lifestyle: f('lifestyle'),
  };
}

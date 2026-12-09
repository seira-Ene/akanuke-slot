import type { HeroineId } from './heroine';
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

/** マスのレアリティ。bad はマイナス成長（アクシデント）のマス */
export type Rarity = 'bad' | 'normal' | 'gold' | 'rainbow';

export type Stats = Readonly<Record<StatId, number>>;

/** 1 マスぶんの成長 */
export interface StatGain {
  /** 伸びた値。BAD のマスは負の数（ステータスは 0 で止まる） */
  readonly delta: number;
  readonly rarity: Rarity;
}

/** 1 回のスピンで 6 マスに出た成長 */
export type SpinGains = Readonly<Record<StatId, StatGain>>;

/** 前兆のオーラの強さ。1 白・2 青・3 緑・4 赤。次の 1 回がチャンスゾーンになる */
export type ChanceLevel = 1 | 2 | 3 | 4;

/** 特別ミッションの種類 */
export type MissionKind =
  /** 苦手のステータスをランクアップさせる */
  | 'weakRankUp'
  /** レインボーを合計 N マス以上出す */
  | 'rainbows'
  /** 総合垢抜け値を +N 以上伸ばす */
  | 'totalGain'
  /** A ランク以上のステータスを 1 つ増やす */
  | 'newA'
  /** S ランクのステータスを 1 つ増やす（第 6 週 ステップ 2 の最初の版の 22 歳。保存済みのものを読めるように残す） */
  | 'newS';

/** 進行中の特別ミッション（保存する） */
export interface Mission {
  readonly kind: MissionKind;
  /** 発生したときの turn（この次のスピンから数える） */
  readonly issuedTurn: number;
  /** この turn になるスピンまでに達成すればよい（発生から 2 回） */
  readonly deadlineTurn: number;
  /**
   * 判定の基準（発生時の値）。weakRankUp：苦手のランクの番号／totalGain：総合値／newA：A 以上の数／newS：S の数／rainbows：0
   */
  readonly base: number;
  /** 途中経過。rainbows：ここまでの虹のマス数（ほかは 0） */
  readonly progress: number;
}

/** ミッションの結果（そのスピンで決まったもの） */
export type MissionResult = 'success' | 'failure';

/**
 * 30 歳に届いた回の「タイムスリップ抽選」の結果（カーテンの色）。
 * red：失敗（そのまま 30 歳のリザルト）／gold：6 年前の 24 歳へ／rainbow：10 年前の 20 歳へ（src/domain/timeslip.ts）
 */
export type SlipGrade = 'red' | 'gold' | 'rainbow';
/** 実際に過去へ戻ったタイムスリップ（1 人生に 1 回まで） */
export type TimeSlip = Exclude<SlipGrade, 'red'>;

/** 道のり：0 は 0 歳からの 1 回目、1 はタイムスリップして戻ったあと（同じ年齢をもう一度回す） */
export type Loop = 0 | 1;

/** 1 回のスピン（= 2 年ぶん）の記録 */
export interface SpinRecord {
  /** この周の何回目のスピンか（0 始まり）。スピン前の GameState.turn と同じ値 */
  readonly turn: number;
  readonly gains: SpinGains;
  /** このスピンがチャンスゾーンだったら、そのオーラの強さ */
  readonly chance: ChanceLevel | null;
  /** ミッション達成で全ステータスに足した値（なければ 0） */
  readonly bonus: number;
  /** このスピンでミッションの結果が出たら、その結果 */
  readonly missionResult: MissionResult | null;
  /** 確変中に回した回か */
  readonly kakuhen: boolean;
  /** 👑 PREMIUM 確定の回か（確変に必ず突入する。結果の乱数で決める） */
  readonly premium: boolean;
  /** どちらの道のりで回した回か（タイムスリップのあとは 1） */
  readonly loop: Loop;
  /** ⚡ 覚醒ゾーンで回した回か */
  readonly awakening: boolean;
  /** 30 歳に届いた回なら、タイムスリップ抽選の結果（ほかの回は null） */
  readonly timeSlip: SlipGrade | null;
}

/** 確変（SUPER KAKUHEN）の状態。1 セット 3 回、セットの最後に継続の抽選 */
export interface Kakuhen {
  /** 次の回から数えた、このセットの残りの回数（1〜3） */
  readonly remaining: number;
  /** 何セット目か（1 始まり） */
  readonly set: number;
  /** この確変で回した回数と、その間に伸びた総合値 */
  readonly spins: number;
  readonly gain: number;
}

/** ゲームの状態（保存・復元の単位） */
export interface GameState {
  /** 何周目か（0 始まり）。30 歳でゴールして「もう一度人生を始める」と 1 増える */
  readonly cycle: number;
  /**
   * この周で回した回数。年齢 = turn × 2（src/domain/life.ts）。GOAL_TURN（15）で 30 歳ゴール。
   * タイムスリップすると戻った年齢の turn に巻き戻る（ステータスはそのまま）
   */
  readonly turn: number;
  readonly stats: Stats;
  /** 得意カテゴリ（成長 ×1.5） */
  readonly strong: StatId;
  /** 苦手カテゴリ（成長 ×0.7） */
  readonly weak: StatId;
  /** この周の直近のスピン。まだ回していなければ null */
  readonly lastSpin: SpinRecord | null;
  /** 前兆に入っていれば、そのオーラ（次の 1 回がチャンスゾーン）。なければ null */
  readonly chance: ChanceLevel | null;
  /** 進行中の特別ミッション。なければ null */
  readonly mission: Mission | null;
  /** 確変中なら、その状態（次の回が確変）。なければ null */
  readonly kakuhen: Kakuhen | null;
  /** この人生のヒロイン（人生を始めるときに決まる。モンスター娘は隠しルート） */
  readonly heroine: HeroineId;
  /**
   * ⚡ 覚醒ゾーンの残りの回数（次の回から数える。1〜3）。なければ null。
   * 突入はスピンの結果で決まり、次の「回す」で画面が割れて始まる（それまで画面には出さない）
   */
  readonly awakening: number | null;
  /** この人生でタイムスリップしたら、その種類（1 人生に 1 回まで）。まだなら null */
  readonly timeSlip: TimeSlip | null;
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

/** 総合垢抜け値（6 ステータスの合計） */
export function totalOf(stats: Stats): number {
  return STAT_IDS.reduce((sum, id) => sum + stats[id], 0);
}

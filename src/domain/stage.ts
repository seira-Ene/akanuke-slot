import { ageOf, debutOf, lifeStageOf, type LifeStageName } from './life';
import type { KakuhenEvent } from './kakuhen';
import { NO_PRESENTATION, type Presentation } from './presentation';
import { STAT_IDS, type ChanceLevel, type SpinGains } from './types';

/**
 * 画面全体の「ステージ」（背景のテーマとステージ名の札）と、全画面の演出（シャッター・発展ビュー）。
 * どれも状態と演出の抽選結果から決まる純粋関数で、保存はしない。
 * 画面全体が切り替わる演出は、本当に熱い回（PREMIUM・擬似連 ×3・赤オーラのチャンスゾーン・確変の突入と継続の抽選）だけに絞る（第 8 週）。
 * 節目やミッションの決着は、帯とカードで見せて画面は止めない。
 */

/** 年代のステージ 6 つと、チャンスゾーンの特別ステージ、確変の炎のステージ、覚醒ゾーンの稲妻のステージ */
export type StageId = 'cradle' | 'school' | 'afterschool' | 'youth' | 'campus' | 'city' | 'chance' | 'kakuhen' | 'awakening';

export interface StageInfo {
  /** 表示名（ステージ名の札・光のカーテン）。名前はすべてオリジナル */
  readonly name: string;
  readonly emoji: string;
}

export const STAGES: Readonly<Record<StageId, StageInfo>> = {
  cradle: { name: 'ゆりかごステージ', emoji: '🍼' },
  school: { name: 'ランドセルステージ', emoji: '🎒' },
  afterschool: { name: '放課後ステージ', emoji: '📚' },
  youth: { name: '青春きらめきステージ', emoji: '🏫' },
  campus: { name: 'キャンパスステージ', emoji: '🎓' },
  city: { name: 'シティナイトステージ', emoji: '💼' },
  chance: { name: '垢抜けチャンスステージ', emoji: '✨' },
  kakuhen: { name: 'SUPER KAKUHEN', emoji: '🔥' },
  awakening: { name: '覚醒ゾーン AWAKENING', emoji: '⚡' },
};

const STAGE_OF_LIFE: Readonly<Record<LifeStageName, LifeStageId>> = {
  乳幼児: 'cradle',
  小学生: 'school',
  中学生: 'afterschool',
  高校生: 'youth',
  大学生: 'campus',
  社会人: 'city',
};

/** 年代のステージ */
export type LifeStageId = Exclude<StageId, 'chance' | 'kakuhen' | 'awakening'>;

/** 札に出す文字（例「🎒 ランドセルステージ」「✨ 垢抜けチャンスステージ ✨」「🔥 SUPER KAKUHEN 🔥」「⚡ 覚醒ゾーン AWAKENING ⚡」） */
export function stageLabel(id: StageId): string {
  const s = STAGES[id];
  return id === 'chance' || id === 'kakuhen' || id === 'awakening' ? `${s.emoji} ${s.name} ${s.emoji}` : `${s.emoji} ${s.name}`;
}

/** その回数（turn）の年代のステージ */
export function lifeStageIdOf(turn: number): LifeStageId {
  return STAGE_OF_LIFE[lifeStageOf(ageOf(turn)).name];
}

/**
 * 画面のステージ（覚醒ゾーン ＞ 確変 ＞ チャンスゾーン ＞ 年代）。覚醒ゾーンの間は稲妻のステージ、確変の間は炎のステージ、
 * チャンスゾーンで回す間は特別ステージ
 */
export function stageOf(turn: number, zone: boolean, kakuhen = false, awakening = false): StageId {
  if (awakening) return 'awakening';
  if (kakuhen) return 'kakuhen';
  return zone ? 'chance' : lifeStageIdOf(turn);
}

/**
 * 節目のデビュー帯で移る先のステージ（年代の節目を迎えた回だけ。30 歳のゴールの回は出さない）。
 * 画面は止めず、上から帯が降りてきて、背景がふわっと新しいステージに変わる
 */
export function debutStageOf(beforeTurn: number, afterTurn: number): LifeStageId | null {
  return debutOf(beforeTurn, afterTurn) === null ? null : lifeStageIdOf(afterTurn);
}

/** シャッター（全画面）を出すオーラの強さ。いちばん強い赤のオーラのチャンスゾーンだけ。ほかのゾーンは背景と帯だけ */
export const SHUTTER_LEVEL: ChanceLevel = 4;

/**
 * チャンスゾーン（zone）の回にシャッターを出すか。大当たり級の回（jackpot）だけ（ガセなし）。
 * PREMIUM の回はプレミアムを優先して出さない
 */
export function shutterOf(zone: ChanceLevel | null, premium: boolean, jackpot: boolean): boolean {
  return zone === SHUTTER_LEVEL && !premium && jackpot;
}

/** 全画面の発展ビューの種類。premium：確定ステージ／hot：激アツ発展 */
export type DevelopKind = 'premium' | 'hot';

export const DEVELOP_TITLES: Readonly<Record<DevelopKind, string>> = {
  premium: '👑 PREMIUM STAGE',
  hot: '🔥 激アツ発展!!',
};

/**
 * その回に出す発展ビュー（1 回に 1 つ。確定ステージ ＞ 激アツ発展）。
 * うそをつかない：確定ステージは PREMIUM の回だけ、激アツ発展は擬似連 ×3 まで続いた回は必ず
 */
export function developOf(p: Presentation): DevelopKind | null {
  if (p.premium) return 'premium';
  if (p.pseudo === 3) return 'hot';
  return null;
}

/**
 * 確変の全画面（突入・継続）を出す回なら、その種類。継続の抽選の全画面は、継続が決まった回だけ
 * （ガセなし。終わる回は全画面を出さず、成長ログに残すだけ）
 */
export function kakuhenScreenOf(event: KakuhenEvent | null): 'enter' | 'judge' | null {
  if (event === null) return null;
  if (event.kind === 'enter') return 'enter';
  if (event.kind === 'continue') return 'judge';
  return null;
}

/** 画面全体が切り替わる演出（シャッター・発展ビュー・確変の突入と継続の抽選）が出る回か（頻度の確認に使う） */
export function fullScreenOf(
  zone: ChanceLevel | null,
  p: Presentation,
  kakuhen: KakuhenEvent | null,
  jackpot: boolean,
): boolean {
  return developOf(p) !== null || shutterOf(zone, p.premium, jackpot) || kakuhenScreenOf(kakuhen) !== null;
}

/** 発展ビューの回の演出：後告知（化けるマス）は使わない。結果はビューの中で本当のレアリティで一度に出す */
export function withDevelop(p: Presentation, develop: DevelopKind | null): Presentation {
  return develop === null ? p : { ...p, disguise: NO_PRESENTATION.disguise };
}

/** 発展ビューの最後の決めの文字 */
export function developFinish(kind: DevelopKind, gains: SpinGains): string {
  if (kind === 'premium') return '確定!!';
  const rainbows = STAT_IDS.filter((id) => gains[id].rarity === 'rainbow').length;
  if (rainbows > 0) return `虹×${rainbows}!!`;
  const golds = STAT_IDS.filter((id) => gains[id].rarity === 'gold').length;
  return golds > 0 ? `GOLD×${golds} ラッシュ!` : 'チャンス!';
}

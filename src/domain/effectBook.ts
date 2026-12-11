import { isAwakeningEntry } from './awakening';
import type { Buildup } from './buildup';
import { cutInKindOf } from './effects';
import { isFinished } from './game';
import { isMonster } from './heroine';
import { isJackpotSpin } from './jackpot';
import { kakuhenEventOf } from './kakuhen';
import { hasPromotion, type Presentation } from './presentation';
import { shutterOf } from './stage';
import { STAT_IDS, type GameState } from './types';

/**
 * 🎬 演出図鑑（アルバムのタブ）。演出ギャラリー（管理画面）と同じ 25 種を、本当に遊んだ回で集める。
 * 見たかどうかは「その回の演出の抽選で選ばれたか」で決める（高速オート・視差効果を減らす設定で画面に出なかった回も数える）。
 * 25 種すべてを集めると、6 人目のキャラ（金髪のツインテール × スターライト・プラチナ）が解放される（unlock.ts）
 */

export const EFFECT_IDS = [
  'flash',
  'pseudo',
  'lamp',
  'promote',
  'cutin',
  'kore',
  'blackout',
  'curtain',
  'push',
  'comeback',
  'battle',
  'glitch',
  'stepup',
  'kakuhen',
  'kakuhen-continue',
  'premium',
  'freeze',
  'shutter',
  'mission',
  'awakening',
  'bad',
  'slip-gold',
  'slip-rainbow',
  'goal',
  'monster',
] as const;
export type EffectId = (typeof EFFECT_IDS)[number];

export function isEffectId(v: unknown): v is EffectId {
  return EFFECT_IDS.some((id) => id === v);
}

export interface EffectEntry {
  readonly id: EffectId;
  readonly emoji: string;
  readonly label: string;
  /** まだ見ていないときに出すヒント（何をすると出会えるか） */
  readonly hint: string;
}

/** 図鑑の並び（演出ギャラリーと同じ順・同じ名前。scenarios.test.ts でそろっているか確かめる） */
export const EFFECT_BOOK: readonly EffectEntry[] = [
  { id: 'flash', emoji: '🚨', label: '予告（赤）とナビ「激アツ！」', hint: '押した瞬間、6 マスの枠が赤く光ることがある…' },
  { id: 'pseudo', emoji: '🔥', label: '擬似連 ×3 → 激アツ発展', hint: '×2 の帯の先に、もう一段…' },
  { id: 'lamp', emoji: '💗', label: '先告知（ハートランプ）', hint: 'ハートのランプが「キュイン！」と光る回がある' },
  { id: 'promote', emoji: '⬆️', label: '後告知（昇格）', hint: '止まったマスが、あとから化けることも…' },
  { id: 'cutin', emoji: '🌈', label: '虹のカットイン', hint: '虹のマスを 2 つ以上そろえよう' },
  { id: 'kore', emoji: '❓', label: '「これは…？」', hint: '6 マスの真ん中に、意味ありげな文字が…' },
  { id: 'blackout', emoji: '🌑', label: '暗転 → JACKPOT', hint: '画面が急に真っ暗になったら…' },
  { id: 'curtain', emoji: '🎭', label: 'カーテン', hint: '幕が閉まる回がある' },
  { id: 'push', emoji: '👆', label: 'PUSH!!', hint: '「押して！」と言われたら押してみよう' },
  { id: 'comeback', emoji: '💥', label: '逆転復活', hint: 'ハズレに見えても、まだ終わらないことが…' },
  { id: 'battle', emoji: '😈', label: '誘惑 VS 垢抜け', hint: 'カーテンの向こうで、誘惑が待っている…' },
  { id: 'glitch', emoji: '📟', label: 'システムバグ', hint: 'とてもまれに、画面がおかしくなる…？' },
  { id: 'stepup', emoji: '🪜', label: 'ステップアップ（鉄板!!）', hint: '「おや…？」から色が変わっていく予告' },
  { id: 'kakuhen', emoji: '🔥', label: '確変突入（SUPER KAKUHEN）', hint: '虹のマスが 3 つ以上で、炎のステージへ…？' },
  { id: 'kakuhen-continue', emoji: '♨️', label: '確変の継続抽選', hint: '確変の 3 回目に、続くかどうかの抽選' },
  { id: 'premium', emoji: '👑', label: 'PREMIUM', hint: 'いちばん豪華な確定演出' },
  { id: 'freeze', emoji: '🧊', label: 'フリーズ → SUPER PREMIUM', hint: '押しても画面が止まったまま動かない…？' },
  { id: 'shutter', emoji: '🚪', label: 'チャンスゾーン（シャッター）', hint: '赤いオーラの前兆のあとに…' },
  { id: 'mission', emoji: '🎯', label: '節目のデビューと特別ミッション', hint: '6・12・18・22 歳の節目に' },
  { id: 'awakening', emoji: '⚡', label: '覚醒ゾーン突入', hint: '画面にヒビが入ったら…' },
  { id: 'bad', emoji: '🖤', label: 'BAD（マイナス）', hint: 'うまくいかない日もある' },
  { id: 'slip-gold', emoji: '⏳', label: 'タイムスリップ（金）', hint: '30 歳の運命の抽選で、金の幕' },
  { id: 'slip-rainbow', emoji: '🌈', label: 'タイムスリップ（虹）', hint: '30 歳の運命の抽選で、虹の幕' },
  { id: 'goal', emoji: '🏆', label: '30 歳のゴールとリザルト', hint: '30 歳まで遊び切ろう' },
  { id: 'monster', emoji: '👹', label: 'モンスター娘ルート解放', hint: '6 歳のデビューで、まれに…' },
];

/** 1 回のスピンで出た演出（演出の抽選で選んだもの。instant でも数える） */
export interface SpinShow {
  readonly before: GameState;
  readonly after: GameState;
  /** 発展ビューを反映した演出（withDevelop のあと） */
  readonly presentation: Presentation;
  /** 抽選した溜め（instant で出さなかったものも） */
  readonly buildup: Buildup | null;
}

/** その回に出会った演出（図鑑の並び） */
export function effectsOfSpin({ before, after, presentation: p, buildup: b }: SpinShow): EffectId[] {
  const last = after.lastSpin;
  if (last === null) return [];
  const kakuhen = kakuhenEventOf(before, after);
  const kind = b?.kind ?? null;
  const seen: Readonly<Record<EffectId, boolean>> = {
    flash: p.flash === 'red' || p.flash === 'rainbow',
    pseudo: p.pseudo === 3,
    lamp: p.lamp,
    promote: hasPromotion(p),
    cutin: cutInKindOf(before, after)?.kind === 'rainbow',
    kore: kind === 'kore',
    blackout: kind === 'blackout',
    curtain: kind === 'curtain',
    push: kind === 'push',
    comeback: kind === 'comeback',
    battle: kind === 'battle',
    glitch: kind === 'glitch',
    stepup: kind === 'stepup',
    kakuhen: kakuhen?.kind === 'enter',
    'kakuhen-continue': kakuhen?.kind === 'continue',
    premium: p.premium,
    freeze: kind === 'freeze',
    shutter: shutterOf(before.chance, p.premium, isJackpotSpin(before, after)),
    mission: after.mission !== null && after.mission.issuedTurn === after.turn,
    awakening: isAwakeningEntry(before),
    bad: STAT_IDS.some((id) => last.gains[id].rarity === 'bad'),
    'slip-gold': last.timeSlip === 'gold',
    'slip-rainbow': last.timeSlip === 'rainbow',
    goal: isFinished(after),
    monster: isMonster(after.heroine),
  };
  return EFFECT_IDS.filter((id) => seen[id]);
}

/** 人生の状態だけで分かる演出（モンスター娘ルートの人生を遊んでいる（6 歳で分かれる）・30 歳で人生を終えている） */
export function effectsOfGame(game: GameState): EffectId[] {
  return EFFECT_IDS.filter((id) => (id === 'monster' && isMonster(game.heroine)) || (id === 'goal' && isFinished(game)));
}

/** 図鑑の並びで、見た演出を足し合わせる */
export function mergeEffects(seen: readonly EffectId[], more: readonly EffectId[]): EffectId[] {
  const all = new Set([...seen, ...more]);
  return EFFECT_IDS.filter((id) => all.has(id));
}

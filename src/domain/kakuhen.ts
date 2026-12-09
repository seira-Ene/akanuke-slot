import type { RarityOdds } from './growth';
import { GOAL_TURN } from './life';
import { RANKS, toRank } from './rank';
import { STAT_IDS, type GameState, type Kakuhen, type SpinRecord } from './types';

/**
 * 確変（SUPER KAKUHEN）モード。
 * 入るか・続くかはスピンの結果の乱数で決めて保存する（演出はそれを見て出すだけなので、「突入!!」「継続!!」は必ず本当になる）。
 * - 突入：PREMIUM の回（必ず）・レインボー 3 マス以上（2 回に 1 回）・特別ミッションの達成（6 回に 1 回）
 * - 1 セット 3 回。3 回目のあとに継続の抽選（50%）。30 歳のゴールで終わる
 * - 抽選は「乱数が 1 − 確率 以上なら当たり」（乱数 0 では当たらない。PREMIUM も同じ）
 * - 確変中はゴールドとレインボーが出やすく、BAD は出ない。前兆（チャンスゾーン）には入らない。突入のきっかけは数えない
 */

/** 1 セットの回数 */
export const KAKUHEN_SET = 3;
/** セットの最後の継続の抽選に当たる確率 */
export const KAKUHEN_CONTINUE_RATE = 0.5;
/**
 * 特別ミッションを達成した回・レインボー 3 マス以上の回に確変に突入する確率。
 * 計画（ミッション 1/3・虹は必ず）のままだと人生の 6 割近くが突入して★が上に寄るので、人生の 3〜4 割が突入するように合わせた
 */
export const KAKUHEN_MISSION_RATE = 1 / 6;
export const KAKUHEN_RAINBOW_RATE = 1 / 2;
/** 確変の突入の抽選になるレインボーの数 */
export const KAKUHEN_RAINBOWS = 3;
/** 確変中のレアリティの確率（BAD は出ない） */
export const KAKUHEN_ODDS: RarityOdds = { rainbow: 0.22, gold: 0.4, bad: 0 };

/** 👑 PREMIUM が出る確率（出してよい回のうち） */
export const PREMIUM_RATE = 0.04;

/** 確率 rate の抽選に当たったか（乱数 r が 1 − rate 以上なら当たり。r = 0 では当たらない） */
export function wins(r: number, rate: number): boolean {
  return r >= 1 - rate;
}

/** PREMIUM を出してよい回か（虹 2 マス以上、または 1 回で 2 ランク以上上がるステータスがある） */
export function premiumEligible(before: GameState, after: GameState): boolean {
  const last = after.lastSpin;
  if (last === null) return false;
  if (STAT_IDS.filter((id) => last.gains[id].rarity === 'rainbow').length >= 2) return true;
  return STAT_IDS.some((id) => RANKS.indexOf(toRank(after.stats[id])) - RANKS.indexOf(toRank(before.stats[id])) >= 2);
}

/** 突入のきっかけ */
export type KakuhenTrigger = 'premium' | 'rainbow' | 'mission';

/** 確変の外で回した回の、突入の抽選のきっかけと当たる確率（PREMIUM は必ず）。きっかけがなければ null */
export function kakuhenChanceOf(last: SpinRecord): { readonly trigger: KakuhenTrigger; readonly rate: number } | null {
  if (last.premium) return { trigger: 'premium', rate: 1 };
  if (STAT_IDS.filter((id) => last.gains[id].rarity === 'rainbow').length >= KAKUHEN_RAINBOWS) {
    return { trigger: 'rainbow', rate: KAKUHEN_RAINBOW_RATE };
  }
  if (last.missionResult === 'success') return { trigger: 'mission', rate: KAKUHEN_MISSION_RATE };
  return null;
}

/** 確変の外で回した回に突入したら、そのきっかけ（なければ null）。r：突入の抽選（0 以上 1 未満） */
export function kakuhenTriggerOf(last: SpinRecord, r: number): KakuhenTrigger | null {
  const c = kakuhenChanceOf(last);
  return c !== null && wins(r, c.rate) ? c.trigger : null;
}

/** 1 回のスピンで伸びた総合値（6 マスの伸び ＋ ミッションのごほうび × 6） */
export function spinGainOf(last: Pick<SpinRecord, 'gains' | 'bonus'>): number {
  return STAT_IDS.reduce((sum, id) => sum + last.gains[id].delta, 0) + last.bonus * STAT_IDS.length;
}

/**
 * スピンのあと（after：成長とミッションを反映した状態）の確変の状態。
 * r：確変の外ではミッション達成のときの突入の抽選、確変中はセットの最後の継続の抽選に使う（0 以上 1 未満）
 */
export function nextKakuhen(before: GameState, after: GameState, r: number): Kakuhen | null {
  const last = after.lastSpin;
  if (last === null || after.turn >= GOAL_TURN) return null;
  const k = before.kakuhen;
  if (k === null) {
    return kakuhenTriggerOf(last, r) === null ? null : { remaining: KAKUHEN_SET, set: 1, spins: 0, gain: 0 };
  }
  const counted = { set: k.set, spins: k.spins + 1, gain: k.gain + spinGainOf(last) };
  if (k.remaining > 1) return { ...counted, remaining: k.remaining - 1 };
  return wins(r, KAKUHEN_CONTINUE_RATE) ? { ...counted, remaining: KAKUHEN_SET, set: k.set + 1 } : null;
}

/** その回の確変の出来事（画面の演出と成長ログ） */
export type KakuhenEvent =
  | { readonly kind: 'enter'; readonly trigger: KakuhenTrigger }
  | { readonly kind: 'continue'; readonly set: number }
  /** 終了：judged はセットの最後の抽選で終わったか（false は 30 歳のゴールで終わった） */
  | { readonly kind: 'end'; readonly spins: number; readonly gain: number; readonly judged: boolean };

/** 回す前（before）と回したあと（after）から、その回の確変の出来事 */
export function kakuhenEventOf(before: GameState, after: GameState): KakuhenEvent | null {
  const last = after.lastSpin;
  if (last === null) return null;
  const k = before.kakuhen;
  if (k === null) {
    if (after.kakuhen === null) return null;
    return { kind: 'enter', trigger: kakuhenChanceOf(last)?.trigger ?? 'mission' };
  }
  if (after.kakuhen === null) {
    return { kind: 'end', spins: k.spins + 1, gain: k.gain + spinGainOf(last), judged: after.turn < GOAL_TURN };
  }
  return k.remaining === 1 ? { kind: 'continue', set: after.kakuhen.set } : null;
}

/** 継続の抽選が行われる回か（確変のセットの最後で、ゴールではない） */
export function isKakuhenJudge(before: GameState, after: GameState): boolean {
  return before.kakuhen !== null && before.kakuhen.remaining === 1 && after.turn < GOAL_TURN;
}

/**
 * 保存しているのは残りの回数だけ（players.kakuhen）なので、読み込むときはその周のスピンの記録（turn の順）から
 * 何セット目か・回した回数・伸びを組み立て直す。最後から続いている確変の回が、今の確変の回。
 * 確変は 30 歳で終わるので、タイムスリップの前の道のり（loop が違う回）にはさかのぼらない
 */
export function restoreKakuhen(remaining: number | null, spins: readonly SpinRecord[]): Kakuhen | null {
  if (remaining === null) return null;
  const streak: SpinRecord[] = [];
  const loop = spins.at(-1)?.loop;
  for (let i = spins.length - 1; i >= 0; i--) {
    const s = spins[i];
    if (s === undefined || !s.kakuhen || s.loop !== loop) break;
    streak.unshift(s);
  }
  const set = Math.max(1, Math.ceil((streak.length + remaining) / KAKUHEN_SET));
  return { remaining, set, spins: streak.length, gain: streak.reduce((sum, s) => sum + spinGainOf(s), 0) };
}

/** 突入のきっかけの文字 */
export const KAKUHEN_TRIGGER_TEXT: Readonly<Record<KakuhenTrigger, string>> = {
  premium: '👑 PREMIUM 確定',
  rainbow: '🌈 レインボー 3 マス以上',
  mission: '🎉 ミッション達成',
};

/** 成長ログの文字（例「🔥 確変突入！（🌈 レインボー 3 マス以上）」「確変終了：6 回で 総合 +540」） */
export function kakuhenLogText(event: KakuhenEvent): string {
  if (event.kind === 'enter') return `🔥 確変突入！ SUPER KAKUHEN（${KAKUHEN_TRIGGER_TEXT[event.trigger]}）`;
  if (event.kind === 'continue') return `🔥 確変継続！ ${event.set} セット目`;
  return `確変終了：${event.spins} 回で 総合 +${event.gain.toLocaleString('ja-JP')}`;
}

/** 確変の帯の文字（例「🔥 確変中 あと 2 回」） */
export function kakuhenStatusText(k: Kakuhen): string {
  return `🔥 確変中 あと ${k.remaining} 回${k.set > 1 ? `（${k.set} セット目）` : ''}`;
}

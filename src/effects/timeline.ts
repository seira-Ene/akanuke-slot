import { STOP_LEAD, stopTime, WHIRR_DURATION } from '../audio/schedule';
import type { Pseudo } from '../domain/presentation';

/**
 * 演出の時間割り（保存が終わった時点からの秒）。画面はこれに従ってタイマーで状態を進める。
 * - full：停止音と同じ時刻に左から 1 マスずつ止まり、最後のマスのあとにお祝い
 * - instant：待たずにすぐ結果とお祝いを出す（自動テスト・「視差効果を減らす」設定の利用者）
 *
 * full の流れ：（プレミアム／シャッター）→ 回転 → 擬似連 ×2 →（×3）→ 左から停止（発展ビューの回はビューの中で一度に）
 *   →（後告知：…… → 昇格!!）→ お祝い →（光のカーテン）→（ミッションの帯）→ 前兆のオーラ
 */
export type AnimationMode = 'full' | 'instant';

/** 最後のマスが止まってから、お祝い（カットイン等）を出すまで */
export const CELEBRATE_LEAD = 0.12;
export const SHAKE_DURATION = 0.5;
export const CUT_IN_DURATION = 1.2;
/** 紙吹雪と進行バーの光 */
export const CONFETTI_DURATION = 2.4;
/** 👑 PREMIUM 確定!! を出している長さ（「回す」を押した時点から。この間はリールを止めない） */
export const PREMIUM_DURATION = 1.5;
/** 擬似連 1 段ぶんの長さ（×2・×3 の帯を出して回り直す） */
export const PSEUDO_STEP = 0.7;
/** 最後のマスが止まってから、後告知の暗転（……）まで */
export const PROMOTE_LEAD = 0.3;
/** 暗転（……）の長さ。このあと「昇格!!」でマスが虹に変わる */
export const PROMOTE_DARK = 0.45;
/** 「昇格!!」を出している長さ */
export const PROMOTE_SHOW = 0.8;
/** お祝い（カットインがあればその後）から、ミッションの帯（発生・達成・失敗）を出すまで */
export const MISSION_LEAD = 0.15;
/** ミッションの帯を出している長さ */
export const MISSION_DURATION = 1.4;
/** シャッター（チャンスゾーンの回。「回す」を押してから閉じて開くまで。開いてから最初のマスが止まる） */
export const SHUTTER_DURATION = 0.8;
/** お祝い（カットインがあればその後）から、光のカーテンを出すまで */
export const CURTAIN_LEAD = 0.1;
/** 光のカーテンの長さ */
export const CURTAIN_DURATION = 1.2;
/** カーテンが出てから、画面のステージが切り替わるまで（光の帯が画面を覆う時刻） */
export const CURTAIN_SHIFT = 0.5;
/** 発展ビュー：暗転とフラッシュで切り替え → 見出しの煽り → 6 マスが「ドン！」→（決めの文字）→ 閉じる */
export const DEVELOP_OPEN = 0.4;
export const DEVELOP_TEASE = 0.8;
export const DEVELOP_REVEAL = 0.6;
/** 「ドン！」から決めの文字が出るまで */
export const DEVELOP_FINISH_LEAD = 0.3;
export const DEVELOP_CLOSE = 0.4;

/** その回の演出のうち、時間割りに関わるもの */
export interface RevealPlan {
  readonly premium: boolean;
  readonly pseudo: Pseudo;
  readonly promote: boolean;
  /** カットインが出る回か（ミッションの帯はその後に出す） */
  readonly cutIn?: boolean;
  /** ミッションの発生・達成・失敗がある回か */
  readonly mission?: boolean;
  /** チャンスゾーンの回でシャッターを出すか（プレミアムの回は出さない） */
  readonly shutter?: boolean;
  /** 全画面の発展ビューの回か（6 マスはビューの中で一度に止まる。後告知は使わない） */
  readonly develop?: boolean;
  /** 年代の節目で光のカーテンを出す回か */
  readonly curtain?: boolean;
}

/** 保存が終わったあと、最初のマスを止めるまで待つ長さの基準（「回す」を押した時点から） */
export function holdOf(plan: RevealPlan): number {
  if (plan.premium) return PREMIUM_DURATION;
  if (plan.shutter) return SHUTTER_DURATION;
  return WHIRR_DURATION;
}

export const PLAIN_REVEAL: RevealPlan = { premium: false, pseudo: 1, promote: false };

export interface Timeline {
  /** 擬似連の帯を出す時刻（×2、×3 の順） */
  readonly pseudoSteps: readonly number[];
  /** i 番目のマスが止まる時刻 */
  readonly stops: readonly number[];
  /** プレミアムを消す時刻（プレミアムなしなら 0） */
  readonly premiumEnd: number;
  /** 後告知：暗転・昇格（マスが虹に変わる）・「昇格!!」を消す時刻（後告知なしなら null） */
  readonly promote: { readonly start: number; readonly promoted: number; readonly end: number } | null;
  readonly celebrate: number;
  readonly shakeEnd: number;
  readonly cutInEnd: number;
  readonly confettiEnd: number;
  /** ミッションの帯を出す・消す時刻（ミッションの出来事がなければ null） */
  readonly mission: { readonly start: number; readonly end: number } | null;
  /** シャッターを消す時刻（シャッターなしなら 0） */
  readonly shutterEnd: number;
  /** 発展ビュー：開く・煽り・ドン！（6 マスが止まる）・決めの文字・閉じる時刻（発展なしなら null） */
  readonly develop: {
    readonly start: number;
    readonly tease: number;
    readonly reveal: number;
    readonly finish: number;
    readonly end: number;
  } | null;
  /** 光のカーテン：出す・ステージが切り替わる・消す時刻（カーテンなしなら null） */
  readonly curtain: { readonly start: number; readonly shift: number; readonly end: number } | null;
  /**
   * 総合値・順位と成長ログをまとめて更新する時刻（ネタバレ防止）。
   * 6 マスの停止・後告知・お祝いのあと、ミッションのボーナスを反映する時刻（ミッションがなければお祝いの時刻）
   */
  readonly summary: number;
  /** 演出がすべて終わる時刻（前兆のオーラを出し、チャンスステージから年代のステージに戻る） */
  readonly end: number;
}

/**
 * delay：保存が終わってから最初のマスが止まり始められるまで（schedule.ts の revealDelay。プレミアムの待ちを含む）
 */
export function revealTimeline(panels: number, delay: number, mode: AnimationMode, plan: RevealPlan = PLAIN_REVEAL): Timeline {
  if (mode === 'instant') {
    return {
      pseudoSteps: [],
      stops: Array.from({ length: panels }, () => 0),
      premiumEnd: plan.premium ? PREMIUM_DURATION : 0,
      promote: plan.promote ? { start: 0, promoted: 0, end: PROMOTE_SHOW } : null,
      celebrate: 0,
      shakeEnd: SHAKE_DURATION,
      cutInEnd: CUT_IN_DURATION,
      confettiEnd: CONFETTI_DURATION,
      mission: plan.mission ? { start: 0, end: MISSION_DURATION } : null,
      shutterEnd: 0,
      develop: null,
      curtain: null,
      summary: 0,
      end: 0,
    };
  }
  const pseudoSteps = Array.from({ length: plan.pseudo - 1 }, (_, k) => delay + k * PSEUDO_STEP);
  const stopStart = delay + (plan.pseudo - 1) * PSEUDO_STEP;
  let develop: Timeline['develop'] = null;
  if (plan.develop) {
    const tease = stopStart + DEVELOP_OPEN;
    const reveal = tease + DEVELOP_TEASE;
    develop = { start: stopStart, tease, reveal, finish: reveal + DEVELOP_FINISH_LEAD, end: reveal + DEVELOP_REVEAL + DEVELOP_CLOSE };
  }
  const stops = Array.from({ length: panels }, (_, i) => (develop ? develop.reveal : stopTime(i, stopStart)));
  const last = develop ? develop.end : (stops.at(-1) ?? stopStart);
  let promote: Timeline['promote'] = null;
  let celebrate = last + CELEBRATE_LEAD;
  if (plan.promote && !develop) {
    const start = last + PROMOTE_LEAD;
    const promoted = start + PROMOTE_DARK;
    promote = { start, promoted, end: promoted + PROMOTE_SHOW };
    celebrate = promote.end;
  }
  const afterCutIn = plan.cutIn ? celebrate + CUT_IN_DURATION : celebrate;
  const curtainStart = afterCutIn + CURTAIN_LEAD;
  const curtain = plan.curtain ? { start: curtainStart, shift: curtainStart + CURTAIN_SHIFT, end: curtainStart + CURTAIN_DURATION } : null;
  const missionStart = (curtain ? curtain.end : afterCutIn) + MISSION_LEAD;
  const mission = plan.mission ? { start: missionStart, end: missionStart + MISSION_DURATION } : null;
  return {
    pseudoSteps,
    stops,
    premiumEnd: plan.premium ? Math.max(0, delay - STOP_LEAD) : 0,
    promote,
    celebrate,
    shakeEnd: celebrate + SHAKE_DURATION,
    cutInEnd: celebrate + CUT_IN_DURATION,
    confettiEnd: celebrate + CONFETTI_DURATION,
    mission,
    shutterEnd: plan.shutter ? Math.max(0, delay - STOP_LEAD) : 0,
    develop,
    curtain,
    summary: mission ? mission.start : celebrate,
    end: mission ? mission.end : curtain ? curtain.end : celebrate,
  };
}

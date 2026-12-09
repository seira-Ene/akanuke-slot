import { STOP_LEAD, stopTime, WHIRR_DURATION } from '../audio/schedule';
import type { Buildup, CurtainPlan } from '../domain/buildup';
import type { Pseudo } from '../domain/presentation';

/**
 * 演出の時間割り（保存が終わった時点からの秒）。画面はこれに従ってタイマーで状態を進める。
 * - full：停止音と同じ時刻に左から 1 マスずつ止まり、最後のマスのあとにお祝い
 * - instant：待たずにすぐ結果とお祝いを出す（自動テスト・「視差効果を減らす」設定の利用者）
 *
 * full の流れ：（溜め：「これは…？」／ステップアップ／暗転／カーテン／PUSH／フリーズ）→（プレミアム／シャッター）→ 回転 → 擬似連 ×2 →（×3）→ 左から停止（発展ビューの回はビューの中で一度に）
 *   →（後告知：…… → 昇格!!）→ お祝い →（節目のデビュー帯・ミッションの帯。どちらも画面は止めない）
 *   →（確変：突入!! ／ 継続の抽選 → 継続!! か 終了）→ 前兆のオーラ
 * 画面全体が切り替わる演出（シャッター・発展ビュー・確変）は、熱い回だけ（src/domain/stage.ts）
 */
export type AnimationMode = 'full' | 'instant';

/** 最後のマスが止まってから、お祝い（カットイン等）を出すまで */
export const CELEBRATE_LEAD = 0.12;
export const SHAKE_DURATION = 0.5;
/**
 * カットイン（画像・ロゴ・キメ台詞）を出している長さ。入って出る 0.25 秒ずつを除いて約 2 秒止まって読める
 * （index.css の cutin-* のアニメーションの長さと同じ）。タップ・「演出スキップ ▶▶」・次の「回す」ですぐ閉じる
 */
export const CUT_IN_DURATION = 2.6;
/** 紙吹雪と進行バーの光 */
export const CONFETTI_DURATION = 3;
/** 👑 PREMIUM 確定!! を出している長さ（「回す」を押した時点から。この間はリールを止めない。ロゴが読めるように 2 秒以上） */
export const PREMIUM_DURATION = 2.4;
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
/** ミッションの帯を出している長さ（index.css の banner のアニメーションの長さと同じ） */
export const MISSION_DURATION = 2.2;
/** シャッター（赤オーラのチャンスゾーンの回。「回す」を押してから閉じて開くまで。開いてから最初のマスが止まる） */
export const SHUTTER_DURATION = 0.8;
/** お祝い（カットインがあればその後）から、節目のデビュー帯を出すまで。帯を出すと同時に背景が新しいステージに変わる */
export const DEBUT_LEAD = 0.1;
/** デビュー帯を出している長さ（画面は止めないので、この間も次を回せる。index.css の debut-band と同じ） */
export const DEBUT_DURATION = 2.4;
/** 発展ビュー：暗転とフラッシュで切り替え → 見出しの煽り → 6 マスが「ドン！」→（決めの文字）→ 閉じる */
export const DEVELOP_OPEN = 0.4;
/** 見出しと女の子の絵を見せる煽り（読めるように約 2 秒） */
export const DEVELOP_TEASE = 1.8;
/** 「ドン！」から閉じ始めるまで（決めの文字を約 2 秒見せる） */
export const DEVELOP_REVEAL = 1.8;
/** 「ドン！」から決めの文字が出るまで */
export const DEVELOP_FINISH_LEAD = 0.3;
export const DEVELOP_CLOSE = 0.4;
/**
 * 溜め（予兆）の長さ（「回す」を押した時点から。この間リールは回り続け、溜めが終わってから止まり始める）。
 * index.css の kore・blackout・curtain・glitch のアニメーションの長さと同じ。暗転は 0.9 秒の闇と無音のあと、ロゴが光る。
 * システムバグは 1.25 秒のエラーのちらつき → 0.1 秒の電源断 → 0.3 秒の REBOOT… → 閃光とロゴ
 */
export const BUILDUP_DURATION = { kore: 1.6, blackout: 1.8, curtain: 2.4, glitch: 2.2 } as const;
/** 暗転のあと、ロゴが光って出る時刻（溜めの始まりから） */
export const BLACKOUT_REVEAL = 0.9;
/** ステップアップ：1 段ごとの長さと、最後の段を見せておく長さ */
export const STEPUP_STEP = 0.6;
export const STEPUP_HOLD = 0.6;
/** フリーズ：完全に止まっている長さと、虹の閃光の長さ（このあと SUPER PREMIUM） */
export const FREEZE_HOLD = 2;
export const FREEZE_FLASH = 0.5;
/** PUSH：放っておくと自動で進むまでの長さと、ロゴが飛び出してから閉じるまで */
export const PUSH_IDLE = 2.5;
export const PUSH_REVEAL = 1.2;
/**
 * カーテンの段階の長さ（秒）。半分まで閉まってチラ見せ → ガシャン！と閉まりきる → 幕の昇格（1 段ごと）
 * → 隙間から光が漏れて震える最終煽り → 一気に開いてロゴ・文字を見せる。ガセは半分のところで開き直す
 */
export const CURTAIN_HALF = 1;
export const CURTAIN_SLAM = 0.4;
export const CURTAIN_PROMOTE = 0.8;
export const CURTAIN_TEASE = 0.9;
export const CURTAIN_OPEN = 1.2;
export const CURTAIN_REOPEN = 0.6;

/** カーテンの見せ方の段階。half：半分まで／closed：閉まりきった（昇格もこの間）／tease：最終煽り／open：開く／reopen：ガセで開き直す */
export type CurtainPhase = 'half' | 'closed' | 'tease' | 'open' | 'reopen';

export interface CurtainStep {
  /** 溜めの始まりからの時刻（秒） */
  readonly at: number;
  readonly phase: CurtainPhase;
  /** いまの幕（plan.grades の何番目か） */
  readonly grade: number;
}

/** カーテンの段階の時間割り（最初の half は 0 秒）。open は開き始め */
export function curtainStepsOf(plan: CurtainPlan): CurtainStep[] {
  const steps: CurtainStep[] = [{ at: 0, phase: 'half', grade: 0 }];
  if (plan.fake) return [...steps, { at: CURTAIN_HALF, phase: 'reopen', grade: 0 }];
  steps.push({ at: CURTAIN_HALF, phase: 'closed', grade: 0 });
  const promotes = plan.grades.length - 1;
  for (let i = 1; i <= promotes; i++)
    steps.push({ at: CURTAIN_HALF + CURTAIN_SLAM + (i - 1) * CURTAIN_PROMOTE, phase: 'closed', grade: i });
  const tease = CURTAIN_HALF + CURTAIN_SLAM + promotes * CURTAIN_PROMOTE;
  steps.push({ at: tease, phase: 'tease', grade: promotes });
  steps.push({ at: tease + CURTAIN_TEASE, phase: 'open', grade: promotes });
  return steps;
}

/** 開き始めるまでの長さ（対決はここから VS に入る） */
export function curtainOpenAtOf(plan: CurtainPlan): number {
  return curtainStepsOf(plan).at(-1)?.at ?? 0;
}

/** カーテンの溜め全体の長さ（ガセは開き直すまで、ほかは開いてロゴを見せ終わるまで） */
export function curtainDurationOf(plan: CurtainPlan): number {
  return curtainOpenAtOf(plan) + (plan.fake ? CURTAIN_REOPEN : CURTAIN_OPEN);
}

/**
 * ⚡ 覚醒ゾーンの突入（「回す」を押した時点から）：ヒビが走る → ガラスが砕けて破片が飛ぶ → 奥から光があふれてロゴ。
 * この間リールは回り続け、ロゴが消えてから止まり始める（溜めと同じ扱い。溜めとは重ねない）
 */
export const AWAKENING_CRACK = 0.6;
export const AWAKENING_SHATTER = 0.5;
export const AWAKENING_LOGO = 1.9;
export const AWAKENING_INTRO = AWAKENING_CRACK + AWAKENING_SHATTER + AWAKENING_LOGO;

/**
 * 30 歳のタイムスリップ抽選：演出がすべて終わってから少しおいてカーテンが閉まり（curtainStepsOf の段階）、
 * 開いたら 金・虹は「TIME SLIP!!」のカットインを出して年齢が戻る。赤はゴールのお祝いとリザルト
 */
export const TIME_SLIP_LEAD = 0.8;
/** 「TIME SLIP!!」のカットインを出している長さ（読めるように約 2 秒止まる） */
export const TIME_SLIP_SHOW = 2.6;

/** 誘惑 VS 垢抜け：対峙して押し合う長さ・決着を見せる長さ（その前にカーテンの段階） */
export const BATTLE_VS = 1.8;
export const BATTLE_RESULT_SHOW = 1.4;

/** 逆転復活：ハズレ目で止まってからヒビが入るまで・「まだ終わらない…！」・「RETURN」で回り直してから止まるまで */
export const COMEBACK_PAUSE = 0.6;
export const COMEBACK_CRACK = 1;
export const COMEBACK_SPIN = 1.1;

/**
 * 溜めのうち、リールが回っている間に待つ長さ（「回す」を押した時点から）。
 * PUSH は押すまで（放っておくと PUSH_IDLE で自動）なので、終わってから時間割りを組む（ここでは 0）。逆転復活は止まったあと
 */
export function buildupLeadOf(b: Buildup | null): number {
  if (b === null) return 0;
  switch (b.kind) {
    case 'kore':
    case 'blackout':
    case 'glitch':
      return BUILDUP_DURATION[b.kind];
    case 'curtain':
      return b.curtain ? curtainDurationOf(b.curtain) : BUILDUP_DURATION.curtain;
    case 'stepup':
      return STEPUP_STEP * b.level + STEPUP_HOLD;
    case 'freeze':
      return FREEZE_HOLD + FREEZE_FLASH;
    case 'battle':
      return (b.curtain ? curtainOpenAtOf(b.curtain) : BUILDUP_DURATION.curtain) + BATTLE_VS + BATTLE_RESULT_SHOW;
    case 'push':
    case 'comeback':
      return 0;
  }
}

/** お祝い（ミッションの帯があればその後）から、確変の全画面を出すまで */
export const KAKUHEN_LEAD = 0.15;
/** 確変突入!! を出している長さ */
export const KAKUHEN_ENTER = 2.4;
/** 継続の抽選の煽り（「継続抽選…」）の長さ。このあと「継続!!」か「終了」 */
export const KAKUHEN_TEASE = 1.1;
/** 継続の抽選の結果を出している長さ */
export const KAKUHEN_RESULT = 2.2;

/** その回の演出のうち、時間割りに関わるもの */
export interface RevealPlan {
  readonly premium: boolean;
  readonly pseudo: Pseudo;
  readonly promote: boolean;
  /** カットインが出る回か（ミッションの帯はその後に出す） */
  readonly cutIn?: boolean;
  /** ミッションの発生・達成・失敗がある回か */
  readonly mission?: boolean;
  /** 赤オーラのチャンスゾーンの回でシャッターを出すか（プレミアムの回は出さない） */
  readonly shutter?: boolean;
  /** 全画面の発展ビューの回か（6 マスはビューの中で一度に止まる。後告知は使わない） */
  readonly develop?: boolean;
  /** 年代の節目でデビュー帯を出す回か */
  readonly debut?: boolean;
  /** 確変の全画面（突入・継続の抽選）を出す回なら、その種類 */
  readonly kakuhen?: 'enter' | 'judge' | null;
  /** 溜め（予兆）の長さ（秒。buildupLeadOf。なければ 0）。プレミアム・シャッターより先に出す */
  readonly buildup?: number;
  /** 逆転復活の回か（ハズレ目で止まったあと、回り直して本当の結果で止まる） */
  readonly comeback?: boolean;
}

/** 保存が終わったあと、最初のマスを止めるまで待つ長さの基準（「回す」を押した時点から） */
export function holdOf(plan: RevealPlan): number {
  const lead = plan.buildup ?? 0;
  if (plan.premium) return lead + PREMIUM_DURATION;
  if (plan.shutter) return lead + SHUTTER_DURATION;
  return lead + WHIRR_DURATION;
}

export const PLAIN_REVEAL: RevealPlan = { premium: false, pseudo: 1, promote: false };

export interface Timeline {
  /** 擬似連の帯を出す時刻（×2、×3 の順） */
  readonly pseudoSteps: readonly number[];
  /** i 番目のマスが止まる時刻 */
  readonly stops: readonly number[];
  /** プレミアムを消す時刻（プレミアムなしなら 0） */
  readonly premiumEnd: number;
  /** 溜めを消して、プレミアム・シャッターを出す時刻（溜めなしなら 0。保存に時間がかかって過ぎていれば 0） */
  readonly buildupEnd: number;
  /** 逆転復活：ヒビ（「まだ終わらない…！」）・回り直し（「RETURN」）・本当の結果で止まる時刻（なければ null） */
  readonly comeback: { readonly start: number; readonly respin: number; readonly restop: number } | null;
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
  /** 節目のデビュー帯：出す（背景が新しいステージに変わる）・消す時刻（節目でなければ null） */
  readonly debut: { readonly start: number; readonly end: number } | null;
  /**
   * 確変の全画面：出す・結果を出す（突入はすぐ、継続の抽選は煽りのあと）・消す時刻（なければ null）。
   * instant では出さない（炎のステージ・確変の帯・成長ログで分かる）
   */
  readonly kakuhen: { readonly start: number; readonly reveal: number; readonly end: number } | null;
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
      buildupEnd: 0,
      comeback: null,
      promote: plan.promote ? { start: 0, promoted: 0, end: PROMOTE_SHOW } : null,
      celebrate: 0,
      shakeEnd: SHAKE_DURATION,
      cutInEnd: CUT_IN_DURATION,
      confettiEnd: CONFETTI_DURATION,
      mission: plan.mission ? { start: 0, end: MISSION_DURATION } : null,
      shutterEnd: 0,
      develop: null,
      debut: null,
      kakuhen: null,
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
  const firstLast = develop ? develop.end : (stops.at(-1) ?? stopStart);
  let comeback: Timeline['comeback'] = null;
  if (plan.comeback && !develop && !plan.promote) {
    const start = firstLast + COMEBACK_PAUSE;
    const respin = start + COMEBACK_CRACK;
    comeback = { start, respin, restop: respin + COMEBACK_SPIN };
  }
  const last = comeback ? comeback.restop : firstLast;
  let promote: Timeline['promote'] = null;
  let celebrate = last + CELEBRATE_LEAD;
  if (plan.promote && !develop) {
    const start = last + PROMOTE_LEAD;
    const promoted = start + PROMOTE_DARK;
    promote = { start, promoted, end: promoted + PROMOTE_SHOW };
    celebrate = promote.end;
  }
  const afterCutIn = plan.cutIn ? celebrate + CUT_IN_DURATION : celebrate;
  const debut = plan.debut ? { start: afterCutIn + DEBUT_LEAD, end: afterCutIn + DEBUT_LEAD + DEBUT_DURATION } : null;
  const missionStart = afterCutIn + MISSION_LEAD;
  const mission = plan.mission ? { start: missionStart, end: missionStart + MISSION_DURATION } : null;
  let kakuhen: Timeline['kakuhen'] = null;
  if (plan.kakuhen) {
    const start = (mission ? mission.end : afterCutIn) + KAKUHEN_LEAD;
    const reveal = plan.kakuhen === 'judge' ? start + KAKUHEN_TEASE : start;
    kakuhen = { start, reveal, end: plan.kakuhen === 'judge' ? reveal + KAKUHEN_RESULT : start + KAKUHEN_ENTER };
  }
  return {
    pseudoSteps,
    stops,
    premiumEnd: plan.premium ? Math.max(0, delay - STOP_LEAD) : 0,
    // 溜めは押した時点から BUILDUP_DURATION。そのあとのプレミアム・シャッター・回転の長さを引いた時刻
    buildupEnd: plan.buildup ? Math.max(0, delay - STOP_LEAD - (holdOf(plan) - plan.buildup)) : 0,
    comeback,
    promote,
    celebrate,
    shakeEnd: celebrate + SHAKE_DURATION,
    cutInEnd: celebrate + CUT_IN_DURATION,
    confettiEnd: celebrate + CONFETTI_DURATION,
    mission,
    shutterEnd: plan.shutter ? Math.max(0, delay - STOP_LEAD) : 0,
    develop,
    debut,
    kakuhen,
    summary: mission ? mission.start : celebrate,
    end: Math.max(celebrate, mission ? mission.end : 0, debut ? debut.end : 0, kakuhen ? kakuhen.end : 0),
  };
}

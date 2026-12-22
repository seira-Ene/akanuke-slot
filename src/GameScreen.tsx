import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BgmTrack } from './audio/bgm';
import { revealDelay, type Cue } from './audio/schedule';
import { silentSoundPlayer, type SoundPlayer } from './audio/soundPlayer';
import { loadBgmEnabled, loadSoundEnabled, saveBgmEnabled, saveSoundEnabled } from './audio/soundSetting';
import { AlbumView } from './components/AlbumView';
import { AudioToggle } from './components/AudioToggle';
import { AwakeningFrame, AwakeningIntro, AwakeningStrip, type AwakeningPhase } from './components/AwakeningOverlay';
import { BattleOverlay, type BattlePhase } from './components/BattleOverlay';
import { BuildupBand, BuildupOverlay, ComebackOverlay, CurtainOverlay, PushOverlay, StepAura } from './components/BuildupOverlay';
import { albumOf, lifeRecordOf, lifeTrack, type LifeRecord, type LifeTrack } from './domain/album';
import { bustArt, catalogOf, charaArt, cutInArt, logoOf, logoUrlOf, NO_ART, preloadUrlsOf, resultArt, specialBustArt, type ArtLibrary } from './domain/art';
import { ChanceAura, ZoneStrip } from './components/ChanceAura';
import { Confetti } from './components/Confetti';
import { CutInOverlay } from './components/CutInOverlay';
import { DevelopView, type DevelopPhase } from './components/DevelopView';
import { HeartLamp } from './components/HeartLamp';
import { KakuhenOverlay, KakuhenStrip } from './components/KakuhenOverlay';
import { LifeDetail } from './components/LifeDetail';
import { MonsterIntroOverlay } from './components/MonsterIntro';
import { countAdminTap } from './domain/admin';
import { useInquiryCenter } from './InquiryCenter';
import { useCollection } from './CollectionCenter';
import { CharacterBook } from './components/CharacterBook';
import { EffectBook } from './components/EffectBook';
import { UnlockDialog } from './components/UnlockDialog';
import { effectsOfGame, effectsOfSpin, type EffectId } from './domain/effectBook';
import { INITIAL_COLLECTION, type Collection } from './domain/unlock';
import { InquiryButton } from './components/InquiryButton';
import { InstallCenter } from './InstallCenter';
import { AutoPlayBar } from './components/AutoPlayBar';
import { AUTO_DELAY, hotEventOf, type AutoMode, type HotEvent } from './domain/autoplay';
import { noopInstaller, type Installer } from './install/installer';
import { noopPreloader, type ArtPreloader } from './art/preload';
import { MissionBanner } from './components/MissionBanner';
import { MissionCard } from './components/MissionCard';
import { PremiumOverlay, PromoteOverlay, PseudoBanner } from './components/PresentationOverlays';
import { SpinMarks } from './components/SpinMarks';
import { StageBackdrop, StageLabel } from './components/Stage';
import { DebutBanner, ShutterTransition } from './components/StageTransitions';
import { PeriodHeader } from './components/PeriodHeader';
import { ResultCard, type CopyStatus } from './components/ResultCard';
import { SpinButton } from './components/SpinButton';
import { StatGrid, type SpinShow } from './components/StatGrid';
import { StoryLog, type LogEntry } from './components/StoryLog';
import { SummaryBar } from './components/SummaryBar';
import { TimeSlipOverlay } from './components/TimeSlipOverlay';
import type { Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import {
  buildupOf,
  COMEBACK_TEXT,
  heatInputOf,
  isLeadBuildup,
  KAKUHEN_REVEAL,
  MONSTER_BUILDUP,
  STEP_LEVELS,
  type Buildup,
  type CurtainPlan,
  type StepLevel,
} from './domain/buildup';
import { awakeningLogText, awakeningShown, awakeningStatusText, isAwakeningEntry } from './domain/awakening';
import { CHANCE_AURA } from './domain/chance';
import { cutInOf, type CutIn } from './domain/effects';
import { canSpin, isFinished, isGoal, newGame, restart, spin, totalOf } from './domain/game';
import { branchedToMonster, DEFAULT_CHARACTER, isMonster, MONSTER_INTRO, MONSTER_ROUTE_LABEL, type CharacterId, type HeroineId } from './domain/heroine';
import { isJackpotSpin } from './domain/jackpot';
import { kakuhenEventOf, kakuhenLogText, kakuhenStatusText, type KakuhenEvent } from './domain/kakuhen';
import { ageOf, debutOf } from './domain/life';
import { missionProgressText, missionText, missionTurnsLeft } from './domain/mission';
import { requireGameCategories } from './domain/menu';
import { isRankUp, toRank } from './domain/rank';
import { hasPromotion, presentationOf, shownRarity, type FlashColor, type Presentation, type Pseudo } from './domain/presentation';
import { peerRank } from './domain/ranking';
import { resultOf, STAR_SCALE } from './domain/result';
import { lineShareUrlOf, luckyShareText, resultShareText, tweetUrlOf, type LuckyMoment } from './domain/share';
import {
  debutStageOf,
  developFinish,
  developOf,
  kakuhenScreenOf,
  lifeStageIdOf,
  shutterOf,
  stageLabel,
  stageOf,
  withDevelop,
  type DevelopKind,
  type StageId,
} from './domain/stage';
import { accidentStory, lifeStory } from './domain/story';
import {
  applyTimeSlip,
  pendingTimeSlipOf,
  TIME_SLIP_BADGE,
  TIME_SLIP_REVEAL,
  TIME_SLIP_TEXT,
  timeSlipCurtainOf,
  timeSlipLogText,
} from './domain/timeslip';
import {
  STAT_IDS,
  type Category,
  type ChanceLevel,
  type GameState,
  type Mission,
  type MissionResult,
  type Rng,
  type SlipGrade,
} from './domain/types';
import {
  curtainDurationOf,
  curtainOpenAtOf,
  curtainStepsOf,
  type CurtainPhase,
  type CurtainStep,
  AWAKENING_CRACK,
  AWAKENING_INTRO,
  AWAKENING_SHATTER,
  BATTLE_VS,
  BUILDUP_DURATION,
  buildupLeadOf,
  CONFETTI_DURATION,
  CUT_IN_DURATION,
  holdOf,
  PUSH_IDLE,
  PUSH_REVEAL,
  revealTimeline,
  SHAKE_DURATION,
  STEPUP_STEP,
  TIME_SLIP_LEAD,
  TIME_SLIP_SHOW,
  type AnimationMode,
} from './effects/timeline';
import { noopSharer, type Sharer } from './share/sharer';
import { useShareReturn } from './share/shareReturn';
import { SAMPLE_CATEGORIES } from './data/sampleData';
import { readSnapshot, writeSnapshot } from './data/snapshot';

type Phase =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      backend: Backend;
      categories: Category[];
    };

interface Props {
  /** 本番は Supabase */
  backend: Backend;
  /** backend が使えないときの予備（端末内） */
  fallback: Backend;
  /** 乱数。テストでは結果を固定するために差し替える */
  rng?: Rng;
  /** 効果音と BGM。省略時は鳴らさない（本番は Web Audio API） */
  sound?: SoundPlayer;
  /** 効果音・BGM の ON/OFF を保存する場所（本番は localStorage）。null なら保存しない */
  settingsStorage?: KeyValueStorage | null;
  /** 演出の速さ。full：通常／instant：待たずにすぐ結果とお祝いを出す（自動テスト・視差効果を減らす設定） */
  animation?: AnimationMode;
  /** 演出の抽選に使う乱数（結果の抽選とは別）。テストでは演出を固定するために差し替える */
  effectRng?: Rng;
  /** 結果のシェア（𝕏・共有シート・コピー）。省略時は何もしない（本番はブラウザ版） */
  sharer?: Sharer;
  /** 女の子のイラスト（src/assets/art/ に置かれた画像）。省略時は画像なし（絵文字） */
  art?: ArtLibrary;
  /**
   * 隠しコマンド：画面下の「データ：」を 2 秒以内に 5 回タップしたら呼ぶ（App が管理者ログインの入力画面を出す）。
   * 省略時は隠しコマンドなし（演出ギャラリーの中の画面など）
   */
  onSecretCommand?: () => void;
  /** 「📲 アプリとして保存」（ホーム画面・デスクトップに追加）。省略時はボタンを出さない */
  installer?: Installer;
  /** 画像の先読み（その人生のヒロインの絵とロゴ）。省略時は先読みしない */
  preloader?: ArtPreloader;
  /**
   * 👗 キャラの解放・着せ替えと 🎬 演出図鑑を使うか（既定は使う）。演出ギャラリー・演出図鑑の見返しの画面では false
   * （解放を判定・保存しない。ヒロインは今までどおり 6 人から抽選）
   */
  collect?: boolean;
  /** collect が false のときのテーマカラー（演出図鑑から見るときは着せ替えている子の色） */
  theme?: CharacterId;
  /** 演出図鑑で、見た演出をもう一度見る画面（App が演出ギャラリーと同じしくみで作る）。省略時は「▶ 見る」を出さない */
  replay?: (id: EffectId, theme: CharacterId, onBack: () => void) => ReactNode;
  /**
   * 開いた瞬間に出す「前回の画面」を覚えておく場所（本番は localStorage）。あれば、データベースの返事を待たずに
   * 前回の画面（初めてなら茶色の子の 0 歳）をすぐ出し、裏で同期する（同期が終わるまで「回す」は「準備中…」）。省略時は読み込みを待つ
   */
  cache?: KeyValueStorage | null;
  /** 回すのを止めておく（App がメンテナンスか確かめている間）。画面はそのまま出す */
  locked?: boolean;
}

/** 同期が終わるまでに出す画面のカテゴリ（データベースの初期データと同じ。並びは sort_order） */
const PREVIEW_CATEGORIES: Category[] = [...SAMPLE_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);

/** アルバムのタブ */
type AlbumTab = 'lives' | 'chara' | 'effects';
const ALBUM_TABS: readonly { readonly id: AlbumTab; readonly label: string }[] = [
  { id: 'lives', label: '📖 人生' },
  { id: 'chara', label: '👗 キャラ' },
  { id: 'effects', label: '🎬 演出図鑑' },
];

/** 成長アルバムの画面（closed：ゲームの画面） */
type Album =
  | { status: 'closed' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'list'; lives: readonly LifeRecord[] }
  | { status: 'detail'; lives: readonly LifeRecord[]; life: LifeRecord; track: LifeTrack | null; error: string | null };

/** 「🎬 演出で止める」（演出が出る回でオートを止める）の設定を覚えておく場所（キーは以前の「🔥で止める」のまま） */
export const AUTO_STOP_HOT_KEY = 'akanuke-slot:auto-stop-hot';

/** 「コピーしました！」を出している長さ（ミリ秒） */
const COPY_STATUS_MS = 2000;

/** 回した回の演出の状態。時間割り（revealTimeline）に沿ってタイマーで進める */
interface Show extends SpinShow {
  /** 紙吹雪の配置を決める値（周と回数から決まる） */
  readonly seed: number;
  readonly cutIn: CutIn | null;
  readonly cutInVisible: boolean;
  readonly shake: boolean;
  readonly confetti: boolean;
  /** デビュー（ライフステージの節目）で進行バーを光らせる */
  readonly barFlash: boolean;
  /** 溜め（「これは…？」・暗転・カーテン。なければ null）と、出しているか。溜めのあとでプレミアム・シャッターを出す */
  readonly buildup: Buildup | null;
  readonly buildupVisible: boolean;
  /** ステップアップのいまのオーラの段階（1 青〜4 虹。ステップアップでなければ 0） */
  readonly stepLevel: number;
  /** PUSH のいまの枠の段階（0 白〜4 虹）と、ロゴが飛び出したか */
  readonly pushLevel: number;
  readonly pushRevealed: boolean;
  /** 逆転復活の全画面（crack：ヒビと「まだ終わらない…！」／return：RETURN で回り直す） */
  readonly comebackPhase: 'none' | 'crack' | 'return';
  /** 誘惑 VS 垢抜けの対決の段階（カーテン → 対峙 → 決着。対決でなければ none） */
  readonly battlePhase: BattlePhase | 'none';
  /** カーテンの段階といまの幕（カーテン・対決の前のカーテンだけ。なければ none） */
  readonly curtainPhase: CurtainPhase | 'none';
  readonly curtainGrade: number;
  /** 👑 PREMIUM 確定!! を出している */
  readonly premiumVisible: boolean;
  /** 出している擬似連の帯（0 = なし） */
  readonly pseudoStep: 0 | 2 | 3;
  /** ここまでに出た擬似連の段数（しるしに出す） */
  readonly pseudoReached: Pseudo;
  /** 後告知の重ね表示：暗転（dark）→「昇格!!」（shown） */
  readonly promote: 'none' | 'dark' | 'shown';
  /** チャンスゾーンで回した回ならオーラの強さ（回しているあいだ帯を出す） */
  readonly zone: ChanceLevel | null;
  /** この回のミッションの出来事（判定と新しい発生。どちらもなければ null） */
  readonly mission: { readonly result: MissionResult | null; readonly bonus: number; readonly issued: Mission | null } | null;
  /** ミッションの帯を出している */
  readonly missionVisible: boolean;
  /** ミッションの出来事を画面（カード・値）に反映した。それまでは回す前のミッションを出す */
  readonly missionSettled: boolean;
  /** 次の回の前兆のオーラを出してよい */
  readonly auraVisible: boolean;
  /** 神引きの回（PREMIUM 確定・S ランク到達）。お祝いのあとで小さなシェアボタンを出す */
  readonly lucky: LuckyMoment | null;
  /** 今見せている画面のステージ（チャンスゾーンの回はチャンスステージ、節目ではカーテンで切り替わる） */
  readonly stage: StageId;
  /** 演出が終わったあとのステージ（回したあとの年代のステージ） */
  readonly stageAfter: StageId;
  /** 赤オーラのチャンスゾーンの回のシャッターを出している */
  readonly shutterVisible: boolean;
  /** 発展ビューの種類（なければ null）と、今の段階 */
  readonly develop: DevelopKind | null;
  readonly developPhase: DevelopPhase | 'none';
  /** 節目のデビュー帯で移る先のステージ（節目でなければ null）と、帯を出しているか */
  readonly debut: StageId | null;
  readonly debutVisible: boolean;
  /** この回の確変の出来事（なければ null）と、全画面の段階（none：出していない／tease：継続抽選の煽り／result：結果） */
  readonly kakuhen: KakuhenEvent | null;
  readonly kakuhenPhase: 'none' | 'tease' | 'result';
  /**
   * 総合値・順位と成長ログを、この回の結果に更新したか（ネタバレ防止）。
   * それまでは回す前の値（before）と、回す前のログ（logsBefore 行まで）・差分（previousBefore）を出す
   */
  readonly summarized: boolean;
  readonly logsBefore: number;
  readonly previousBefore: Previous | null;
  /** 覚醒ゾーンの突入（画面が割れる）のいまの段階（突入の回でなければ none） */
  readonly awakeningPhase: AwakeningPhase | 'none';
  /** 30 歳のタイムスリップ抽選のカーテンのいまの段階（出していなければ null）と、その抽選の結果 */
  readonly slipCurtain: CurtainStep | null;
  readonly slipGrade: SlipGrade | null;
  /** 「⏳ TIME SLIP!!」のカットインを出している */
  readonly slipVisible: boolean;
  /** タイムスリップ抽選が終わった（抽選のない回は最初から true）。終わるまで 30 歳のリザルトは出さない */
  readonly slipDone: boolean;
}

/** 30 歳のタイムスリップ抽選の、まだ画面に出していない結果（戻ったあとの状態・成長ログの行） */
interface Lottery {
  readonly slipped: GameState | null;
  readonly logs: readonly LogEntry[];
}

/** 直前のスピン前の総合値と順位（差分の表示用） */
interface Previous {
  readonly total: number;
  readonly peerRank: number;
}

/** 回した時点の画面の表示（ネタバレ防止のため、まとめて更新するまでこの値を出す） */
interface SummaryBefore {
  readonly logs: number;
  readonly previous: Previous | null;
}

function rollingShow(
  before: GameState,
  presentation: Presentation,
  develop: DevelopKind | null,
  shutter: boolean,
  summaryBefore: SummaryBefore,
  buildup: Buildup | null,
  awakeningIntro = false,
): Show {
  const stage = stageOf(before.turn, before.chance !== null, before.kakuhen !== null, awakeningShown(before));
  // リールが回っている間の溜め（逆転復活は止まったあとなので含めない）。覚醒ゾーンの突入（画面が割れる）も同じく先に出す
  const lead = isLeadBuildup(buildup) || awakeningIntro;
  return {
    before,
    saved: false,
    stopped: 0,
    celebrated: false,
    rankUps: [],
    presentation,
    promoted: false,
    seed: 0,
    cutIn: null,
    cutInVisible: false,
    shake: false,
    confetti: false,
    barFlash: false,
    buildup,
    // 溜めの表示は本当の溜めの回だけ（覚醒ゾーンの突入は awakeningPhase で出す。立てたままだとオートが止まる）
    buildupVisible: isLeadBuildup(buildup),
    stepLevel: buildup?.kind === 'stepup' ? 1 : 0,
    pushLevel: 0,
    pushRevealed: false,
    comebackPhase: 'none',
    battlePhase: buildup?.kind === 'battle' ? 'curtain' : 'none',
    curtainPhase: buildup?.curtain ? 'half' : 'none',
    curtainGrade: 0,
    dud: false,
    // 溜めがある回は、溜めが終わってからプレミアム・シャッターを出す
    premiumVisible: presentation.premium && !lead,
    pseudoStep: 0,
    pseudoReached: 1,
    promote: 'none',
    bonusPending: 0,
    zone: before.chance,
    mission: null,
    missionVisible: false,
    missionSettled: false,
    auraVisible: false,
    lucky: null,
    stage,
    stageAfter: stage,
    shutterVisible: shutter && !lead,
    develop,
    developPhase: 'none',
    debut: null,
    debutVisible: false,
    kakuhen: null,
    kakuhenPhase: 'none',
    summarized: false,
    logsBefore: summaryBefore.logs,
    previousBefore: summaryBefore.previous,
    awakeningPhase: awakeningIntro ? 'crack' : 'none',
    slipCurtain: null,
    slipGrade: null,
    slipVisible: false,
    slipDone: true,
  };
}

/** 残りの演出を飛ばした最終状態（全マスが本当のレアリティで止まり、重ねて出す演出は消す） */
function finalShow(s: Show, panels: number): Show {
  return {
    ...s,
    stopped: panels,
    celebrated: true,
    promoted: true,
    buildupVisible: false,
    comebackPhase: 'none',
    battlePhase: 'none',
    curtainPhase: 'none',
    curtainGrade: 0,
    dud: false,
    premiumVisible: false,
    pseudoStep: 0,
    pseudoReached: s.presentation.pseudo,
    promote: 'none',
    cutInVisible: false,
    shake: false,
    confetti: false,
    barFlash: false,
    bonusPending: 0,
    missionVisible: false,
    missionSettled: true,
    auraVisible: true,
    stage: s.stageAfter,
    shutterVisible: false,
    developPhase: 'none',
    debutVisible: false,
    kakuhenPhase: 'none',
    summarized: true,
    awakeningPhase: 'none',
    slipCurtain: null,
    slipVisible: false,
    slipDone: true,
  };
}

/**
 * いま流す BGM の曲。覚醒ゾーンのステージの間は専用の曲（どのヒロインでも）。
 * それ以外はモンスター娘ルートだけ専用の曲（炎のステージの間は確変アレンジ）
 */
function bgmTrackOf(game: GameState | null, show: Show | null, albumClosed: boolean, monsterCurtain: boolean): BgmTrack {
  if (game === null || !albumClosed || monsterCurtain) return 'normal';
  const stage = show ? show.stage : stageOf(game.turn, false, game.kakuhen !== null, awakeningShown(game));
  if (stage === 'awakening') return 'awakening';
  if (!isMonster(game.heroine)) return 'normal';
  return stage === 'kakuhen' ? 'monster-kakuhen' : 'monster';
}

/** タイムスリップで戻ったら、ステージを戻った年代のものにする（戻っていなければそのまま） */
function slippedShow(s: Show, slipped: GameState | null): Show {
  if (slipped === null) return s;
  const stage = lifeStageIdOf(slipped.turn);
  return { ...s, stage, stageAfter: stage };
}

/** 演出の途中か（スキップできるか） */
function inProgress(show: Show | null, panels: number): boolean {
  if (show === null) return false;
  if (!show.saved) return show.buildupVisible || show.premiumVisible || show.shutterVisible || show.awakeningPhase !== 'none';
  return (
    show.awakeningPhase !== 'none' ||
    show.slipCurtain !== null ||
    show.slipVisible ||
    !show.slipDone ||
    show.stopped < panels ||
    !show.celebrated ||
    show.buildupVisible ||
    show.comebackPhase !== 'none' ||
    show.premiumVisible ||
    show.pseudoStep > 0 ||
    show.promote !== 'none' ||
    show.cutInVisible ||
    show.shake ||
    show.confetti ||
    show.barFlash ||
    show.missionVisible ||
    show.shutterVisible ||
    show.developPhase !== 'none' ||
    show.debutVisible ||
    show.kakuhenPhase !== 'none' ||
    !show.missionSettled ||
    !show.summarized ||
    !show.auraVisible
  );
}

const FLASH_CUE: Record<FlashColor, Cue> = {
  blue: 'flash-blue',
  yellow: 'flash-yellow',
  red: 'flash-red',
  rainbow: 'flash-rainbow',
};

/** 溜めの音（暗転は、ロゴが光る回だけ一瞬の無音のあとに「ドン」。フリーズは 2 秒の無音のあとに閃光） */
function buildupCueOf(b: Buildup): Cue {
  switch (b.kind) {
    case 'kore':
      return 'kore';
    case 'curtain':
      return 'curtain';
    case 'blackout':
      return b.reveal !== null ? 'blackout-hit' : 'blackout';
    case 'stepup':
      return STEP_CUE[1];
    case 'push':
      return 'kyuin';
    case 'freeze':
      return 'freeze';
    case 'comeback':
      return 'comeback';
    case 'battle':
      return 'curtain';
    case 'glitch':
      return 'glitch';
  }
}

/** カーテンの段階ごとの音（半分まで閉まる音は押したときに鳴らす。ガシャン・昇格・最終煽り・開いてロゴ・ガセで開き直す） */
function curtainCueOf(step: CurtainStep, plan: CurtainPlan, reveal: boolean): Cue | null {
  switch (step.phase) {
    case 'half':
      return 'curtain';
    case 'closed':
      if (step.grade === 0) return 'don';
      return plan.grades[step.grade] === 'rainbow' ? 'step-rainbow' : 'step-red';
    case 'tease':
      return 'kyuin';
    case 'open':
      return reveal ? 'push-hit' : null;
    case 'reopen':
      return 'mission-failure';
  }
}

/** ステップアップの段が上がったときの音 */
const STEP_CUE: Record<StepLevel, Cue> = { 1: 'step-blue', 2: 'step-green', 3: 'step-red', 4: 'step-rainbow' };

/** PUSH の進み具合（押した回数・届く段階・ロゴが出たか・終わったか・終わったら始める時間割り・放置のタイマー） */
interface PushRun {
  level: number;
  final: number;
  revealed: boolean;
  done: boolean;
  resume: (() => void) | null;
  idle: number | null;
}
const NO_PUSH: PushRun = { level: 0, final: 0, revealed: true, done: true, resume: null, idle: null };

/** 溜めに浮かび上がるロゴの画像（ロゴを出さない溜め・画像がないときは null） */
function buildupLogoOf(art: ArtLibrary, b: Buildup): string | null {
  if (b.reveal === null) return null;
  if ('logo' in b.reveal) return logoOf(art, b.reveal.logo);
  // 確変突入の「🔥 SUPER KAKUHEN」は確変のロゴ
  return b.reveal.title === KAKUHEN_REVEAL.title ? logoUrlOf(art, 'logo-kakuhen') : null;
}

/** 経過時間の計測用（クリックの処理の中だけで使う） */
function nowSeconds(): number {
  return performance.now() / 1000;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** 起動したときに読み込んだもの */
interface Booted {
  readonly categories: Category[];
  readonly game: GameState;
  readonly created: boolean;
  /** キャラの解放と演出図鑑（collect が false なら null） */
  readonly collection: { readonly value: Collection; readonly writable: boolean; readonly goals: number } | null;
}

/**
 * キャラの解放と演出図鑑を読む。読めなかったら最初の状態で遊べるようにし、保存はしない（保存してあるものを消さないため）。
 * goals：アルバムに残っている人生の数（30 歳のゴールで解放するキャラの判定）
 */
async function loadCollection(backend: Backend): Promise<NonNullable<Booted['collection']>> {
  // キャラの解放とアルバムは同時に読む（待ちを直列にしない）
  const [loaded, album] = await Promise.allSettled([backend.collection.load(), backend.game.loadAlbum()]);
  let value = INITIAL_COLLECTION;
  let writable = true;
  if (loaded.status === 'fulfilled') {
    value = loaded.value ?? INITIAL_COLLECTION;
  } else {
    writable = false;
    console.warn('キャラの解放・演出図鑑を読み込めませんでした（この間は保存しません）', loaded.reason);
  }
  let goals = 0;
  if (album.status === 'fulfilled') goals = album.value.length;
  else console.warn('アルバムを読み込めませんでした（キャラの解放の判定）', album.reason);
  return { value, writable, goals };
}

/**
 * カテゴリを読み込み、保存済みのゲームを復元する（なければ新しく始める。ヒロインは着せ替えで選んでいる子で、はじめは茶色の子）。
 * カテゴリ・キャラの解放とアルバム・ゲームは同時に読む（待ちを直列にしない）
 */
async function boot(backend: Backend, rng: Rng, collect: boolean, initial: GameState | null): Promise<Booted> {
  const [rawCategories, collection, loaded] = await Promise.all([
    backend.menu.fetchCategories(),
    collect ? loadCollection(backend) : Promise.resolve(null),
    backend.game.load(),
  ]);
  const categories = requireGameCategories(rawCategories);
  let game = loaded;
  if (game !== null) {
    // タイムスリップ抽選に当たったまま閉じていたら、戻った年齢の状態にしてから始める
    if (pendingTimeSlipOf(game) !== null) {
      const slipped = applyTimeSlip(game);
      await backend.game.saveTimeSlip(slipped);
      return { categories, game: slipped, created: false, collection };
    }
    // 以前の版で 0 歳からモンスター娘ルートになった人生は、着せ替えている子に戻す（0 歳では隠しルートにならない）
    if (game.turn === 0 && game.lastSpin === null && isMonster(game.heroine)) {
      const fixed: GameState = { ...game, heroine: collection?.value.selected ?? DEFAULT_CHARACTER };
      try {
        await backend.game.saveHeroine(fixed);
      } catch (e) {
        // 保存できなくても、最初に回したときの保存（record_cycle_spin）でヒロインも書き直される
        console.warn('0 歳のヒロインを着せ替え直せませんでした', e);
      }
      return { categories, game: fixed, created: false, collection };
    }
    return { categories, game, created: false, collection };
  }
  // 開いた瞬間に出していた 0 歳（初めての人）があれば、その人生で始める（画面の値が変わらないように）
  await backend.game.create(initial ?? newGame(rng, 0, collection?.value.selected ?? DEFAULT_CHARACTER));
  // 同時に作成された場合も、保存されたほうに合わせる
  game = await backend.game.load();
  if (game === null) throw new Error('ゲームの作成に失敗しました');
  return { categories, game, created: true, collection };
}

/** モンスター娘ルートが始まったときの成長ログの行 */
function monsterIntroLog(cycle: number): LogEntry {
  return { kind: 'event', id: `${cycle}-monster`, tone: 'monster', text: `${MONSTER_INTRO.title} ${MONSTER_INTRO.message}` };
}

export function GameScreen({
  backend,
  fallback,
  rng = Math.random,
  sound = silentSoundPlayer,
  settingsStorage = null,
  animation = 'full',
  effectRng = Math.random,
  sharer = noopSharer,
  art = NO_ART,
  onSecretCommand,
  installer: installerProp,
  preloader = noopPreloader,
  collect = true,
  theme,
  replay,
  cache = null,
  locked: lockedProp = false,
}: Props) {
  const [phase, setPhase] = useState<Phase>({ status: 'loading' });
  /**
   * 開いた瞬間に出す画面：前回の画面（スナップショット）か、初めてなら茶色の子の 0 歳（同期でデータベースに無ければ、この人生で始める）。
   * cache がなければ null（読み込みを待つ）
   */
  const [preview] = useState(() => {
    if (cache === null) return null;
    const snapshot = readSnapshot(cache);
    if (snapshot !== null) return { ...snapshot, initial: null };
    const initial = newGame(rng, 0, DEFAULT_CHARACTER);
    return { game: initial, selected: DEFAULT_CHARACTER, initial };
  });
  /** 同期が終わっていない・メンテナンスを確かめている間は回せない */
  const locked = lockedProp || phase.status !== 'ready';
  /** 隠しコマンド（「データ：」のタップの時刻） */
  const adminTaps = useRef<number[]>([]);
  /** オートプレイ（次に開いたときは止まっている）と「🔥で止める」（端末に覚える）、熱い回で止めたときの出来事 */
  const [auto, setAuto] = useState<AutoMode>('off');
  const [stopOnHot, setStopOnHot] = useState(() => readAutoStopHot(settingsStorage));
  const [stoppedBy, setStoppedBy] = useState<HotEvent | null>(null);
  /** いまの演出が高速オートの回（演出なし）か */
  const [fastShow, setFastShow] = useState(false);
  /** オートで次を回す・高速オートで残った重ね表示を片づける（処理は描くたびに作り直すので、最新を ref で呼ぶ） */
  const spinRef = useRef<((mode: Exclude<AutoMode, 'off'>) => void) | null>(null);
  const skipRef = useRef<(() => void) | null>(null);
  /** 隠しルートの解放（カーテン → 全画面）を始める（処理は描くたびに作り直すので、最新を ref で呼ぶ） */
  const monsterRef = useRef<(() => void) | null>(null);
  const [game, setGame] = useState<GameState | null>(() => preview?.game ?? null);
  const [busy, setBusy] = useState(false);
  /** この画面で回した直後の演出（なければ静止表示） */
  const [show, setShow] = useState<Show | null>(null);
  /** 演出のタイマー。スキップ・次のスピン・画面を閉じたときに片づける */
  const timers = useRef<number[]>([]);
  /** 保存が終わる前にスキップされたら true（保存が終わったらすぐ最終状態にする） */
  const skipRequested = useRef(false);
  const [opError, setOpError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  /** 「コピーしました！」を消すタイマー */
  const copyTimer = useRef<number | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [album, setAlbum] = useState<Album>({ status: 'closed' });
  const [albumTab, setAlbumTab] = useState<AlbumTab>('lives');
  /** 演出図鑑で見返している演出 */
  const [replaying, setReplaying] = useState<EffectId | null>(null);
  /** 👗 キャラの解放と 🎬 演出図鑑（新しく解放したらオートを止めて、お祝いを見せる） */
  const col = useCollection(() => setAuto('off'));
  const { init: initCollection, report } = col;
  /** シェアの解放：外のアプリ・タブへ出て戻ってきてから 1.5 秒後に（押しただけ・コピーでは解放しない） */
  const shareWatch = useShareReturn(() => report({ shared: true }));
  const installer = installerProp ?? noopInstaller;
  /** アプリとして開いているか（ホーム画面・デスクトップから。開いている間は変わらない。installer がなければ開いていない扱い） */
  const [standalone] = useState(() => installerProp?.state().standalone ?? false);
  /** 直前のスピン前の総合値と順位（この画面で回したときだけ。差分表示用） */
  const [previous, setPrevious] = useState<Previous | null>(null);
  const [soundOn, setSoundOn] = useState(() => loadSoundEnabled(settingsStorage));
  const [bgmOn, setBgmOn] = useState(() => loadBgmEnabled(settingsStorage));
  /** 隠しルート「モンスター娘」の全画面（6 歳のデビューで分かれたとき。タップ・回すで閉じる） */
  const [monsterIntro, setMonsterIntro] = useState(false);
  /** モンスター娘の全画面の前に閉まるカーテンのいまの段階（なければ null。タップで全画面へ） */
  const [monsterCurtain, setMonsterCurtain] = useState<CurtainStep | null>(null);
  /**
   * 6 歳のデビューでモンスター娘ルートに分かれた回の、分かれる前のヒロイン。
   * その回の演出が終わってカーテンが開くまでは、絵・札・曲をこの子のまま見せる（先にばらさない）
   */
  const [veiled, setVeiled] = useState<HeroineId | null>(null);
  /** 30 歳のタイムスリップ抽選の、まだ出していない結果（抽選のカーテンが開くか、スキップしたら反映する） */
  const lottery = useRef<Lottery | null>(null);

  function clearTimers() {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }

  /** at 秒後に fn を実行する。0 以下ならすぐ実行する（instant のとき） */
  /**
   * カーテンの段階をタイマーで進める（最初の half は呼ぶ側が出す）。reveal：開いたときにロゴ・文字が出るか。
   * beforeOpen：開く段階は出さない（対決はそこから VS に切り替える）
   */
  function runCurtain(plan: CurtainPlan, reveal: boolean, apply: (step: CurtainStep) => void, beforeOpen = false, offset = 0) {
    for (const step of curtainStepsOf(plan)) {
      if (step.at === 0 || (beforeOpen && step.phase === 'open')) continue;
      schedule(offset + step.at, () => {
        apply(step);
        const cue = curtainCueOf(step, plan, reveal);
        if (soundOn && cue !== null) sound.cue(cue);
      });
    }
  }

  function schedule(at: number, fn: () => void) {
    if (at <= 0) fn();
    else timers.current.push(window.setTimeout(fn, at * 1000));
  }

  /** PUSH!! の進み具合（タップの処理とタイマーから読む） */
  const push = useRef<PushRun>({ ...NO_PUSH });

  /** PUSH を放っておいたら、PUSH_IDLE 秒で自動で進める */
  function armPushIdle() {
    const r = push.current;
    if (r.idle !== null) window.clearTimeout(r.idle);
    r.idle = window.setTimeout(revealPush, PUSH_IDLE * 1000);
    timers.current.push(r.idle);
  }

  /** PUSH を押した：枠を 1 つ昇格。届く段階まで来たらロゴが飛び出す */
  function pushTap() {
    const r = push.current;
    if (r.revealed) return;
    r.level = Math.min(r.final, r.level + 1);
    const level = r.level;
    setShow((s) => s && { ...s, pushLevel: level });
    if (soundOn) sound.cue('push');
    if (level >= r.final) revealPush();
    else armPushIdle();
  }

  function revealPush() {
    const r = push.current;
    if (r.revealed) return;
    r.revealed = true;
    r.level = r.final;
    if (r.idle !== null) window.clearTimeout(r.idle);
    const level = r.final;
    setShow((s) => s && { ...s, pushLevel: level, pushRevealed: true });
    if (soundOn) sound.cue('push-hit');
    timers.current.push(window.setTimeout(finishPush, PUSH_REVEAL * 1000));
  }

  /** PUSH を閉じて、止める時間割りを始める（保存がまだなら、保存が終わってから） */
  function finishPush() {
    const r = push.current;
    r.done = true;
    setShow((s) => s && { ...s, buildupVisible: false });
    const resume = r.resume;
    r.resume = null;
    resume?.();
  }

  /** 残りの演出を飛ばして、結果をすぐ出す */
  function skipShow() {
    clearTimers();
    push.current = { ...NO_PUSH };
    skipRequested.current = true;
    const slipped = settleLottery();
    setShow((s) => {
      if (s === null) return s;
      // 保存中（溜め・プレミアム・シャッター・画面が割れる演出の間）なら、それだけ消して、保存が終わりしだい結果を出す
      return s.saved
        ? slippedShow(finalShow(s, STAT_IDS.length), slipped ?? null)
        : {
            ...s,
            buildupVisible: false,
            premiumVisible: false,
            shutterVisible: false,
            comebackPhase: 'none',
            awakeningPhase: 'none',
            stage: s.awakeningPhase !== 'none' ? 'awakening' : s.stage,
          };
    });
  }

  /**
   * タイムスリップ抽選の結果を画面に反映する（成長ログ。金・虹なら戻った年齢の状態にする）。
   * 戻ったかどうかを返す（まだ反映していない抽選がなければ null）
   */
  function settleLottery(): GameState | null | undefined {
    const l = lottery.current;
    if (l === null) return undefined;
    lottery.current = null;
    setLogs((prev) => [...prev, ...l.logs]);
    if (l.slipped !== null) setGame(l.slipped);
    return l.slipped;
  }

  useEffect(() => {
    return () => {
      for (const id of timers.current) window.clearTimeout(id);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  function showCopyStatus(status: CopyStatus) {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    setCopyStatus(status);
    copyTimer.current = window.setTimeout(() => {
      copyTimer.current = null;
      setCopyStatus('idle');
    }, COPY_STATUS_MS);
  }

  /**
   * 𝕏 の投稿画面を開く（ポップアップを止められないよう、クリックの処理の中ですぐ開く）。
   * シェアの解放は押したときではなく、外へ出て戻ってきてから（shareWatch）
   */
  function shareOnX(text: string) {
    shareWatch.arm();
    sharer.open(tweetUrlOf(text));
  }

  /** LINE で送る画面を開く（𝕏 と同じく、クリックの処理の中ですぐ開く） */
  function shareOnLine(text: string) {
    shareWatch.arm();
    sharer.open(lineShareUrlOf(text));
  }

  /** 共有シートが使えればそれで、使えなければクリップボードにコピーして「コピーしました！」（コピーでは解放しない） */
  async function shareOrCopy(text: string) {
    if (sharer.canShare()) {
      shareWatch.arm();
      try {
        // 送り先を選ぶと、外のアプリへ出て戻ってきたときに解放する（閉じたときは待つのをやめる）
        if ((await sharer.share(text)) === 'cancelled') shareWatch.cancel();
        return;
      } catch {
        // 共有シートが開けなかったときはコピーにする
        shareWatch.cancel();
      }
    }
    try {
      await sharer.copy(text);
      showCopyStatus('copied');
    } catch {
      showCopyStatus('failed');
    }
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    saveSoundEnabled(settingsStorage, next);
    if (next) {
      sound.unlock();
      sound.toggledOn();
    }
  }

  function toggleBgm() {
    const next = !bgmOn;
    setBgmOn(next);
    saveBgmEnabled(settingsStorage, next);
    if (next) {
      sound.unlock();
      sound.startBgm();
    } else {
      sound.stopBgm();
    }
  }

  const toggle = (
    <>
      <AudioToggle kind="se" enabled={soundOn} onToggle={toggleSound} />
      <AudioToggle kind="bgm" enabled={bgmOn} onToggle={toggleBgm} />
    </>
  );

  // BGM は自動再生できないので、画面を最初にクリック（またはキー操作）したときに流し始める。
  // キャプチャで受けるので、ボタンの処理より先に動く（最初のクリックが「BGM OFF」でも、流し始め → すぐ止める の順になる）
  useEffect(() => {
    if (!bgmOn) return;
    const events = ['click', 'keydown'] as const;
    const start = () => {
      sound.unlock();
      sound.startBgm();
      for (const e of events) window.removeEventListener(e, start, true);
    };
    for (const e of events) window.addEventListener(e, start, true);
    return () => {
      for (const e of events) window.removeEventListener(e, start, true);
    };
  }, [bgmOn, sound]);

  // BGM の曲：モンスター娘ルートは「👹 隠しルート解放!!」から専用の曲（炎のステージの間は確変アレンジ）。
  // ゴールのリザルトまで続け、アルバムを開いている間と通常のヒロインの人生は通常の曲。
  // ステージは画面に出ているもの（show.stage）で決めるので、確変の曲が結果を先にばらすことはない
  const bgmTrack: BgmTrack = bgmTrackOf(game !== null && veiled !== null ? { ...game, heroine: veiled } : game, show, album.status === 'closed', monsterCurtain !== null);
  useEffect(() => {
    sound.setBgmTrack(bgmTrack);
  }, [bgmTrack, sound]);

  const initial = preview?.initial ?? null;
  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const r = await boot(backend, rng, collect, initial);
        if (cancelled) return;
        setGame(r.game);
        startCollection(r, backend);
        setPhase({
          status: 'ready',
          backend,
          categories: r.categories,
        });
      } catch (e) {
        if (backend.source === fallback.source) {
          if (!cancelled) setPhase({ status: 'error', message: errorMessage(e) });
          return;
        }
        try {
          const r = await boot(fallback, rng, collect, initial);
          if (cancelled) return;
          setGame(r.game);
          startCollection(r, fallback);
          setPhase({
            status: 'ready',
            backend: fallback,
            categories: r.categories,
          });
          // 画面には出さない（フッターの「データ：端末保存」で分かる）。原因の調査のために、くわしい内容は開発者ツールだけに残す
          console.warn('データベースに接続できなかったため、この端末内に保存して遊んでいます', e);
        } catch (e2) {
          if (!cancelled) setPhase({ status: 'error', message: errorMessage(e2) });
        }
      }
    }
    /** キャラの解放と演出図鑑：すでに満たしている条件（30 歳を遊び切った・アプリとして開いた・モンスター娘ルート）はここで解放 */
    function startCollection(r: Booted, b: Backend) {
      if (r.collection === null) return;
      const goals = r.collection.goals + (isFinished(r.game) ? 1 : 0);
      initCollection(r.collection.value, r.collection.writable ? b.collection : null, { goals, app: standalone, inquiries: 0 }, effectsOfGame(r.game));
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [backend, fallback, rng, collect, initCollection, standalone, initial]);

  // 次に開いたときにすぐ出せるよう、同期したあとの画面を覚えておく
  const snapshotSelected = col.collection?.selected ?? null;
  useEffect(() => {
    if (cache === null || game === null || phase.status !== 'ready') return;
    writeSnapshot(cache, { game, selected: snapshotSelected ?? DEFAULT_CHARACTER });
  }, [cache, game, phase.status, snapshotSelected]);

  // お問い合わせ（成長ログの下と 30 歳のリザルトのボタンで、同じ画面と「●」を使う。開いたらオートを止める）
  const inquiry = useInquiryCenter(
    phase.status === 'ready' ? phase.backend.inquiries : null,
    settingsStorage,
    () => setAuto('off'),
    (count) => report({ inquiries: count }),
  );

  // その人生のヒロインの絵とロゴを、すきま時間に先読みしておく（演出が出た瞬間に絵が出るように）
  // 先に読むのは、いまの人生の子と着せ替えている子（はじめは茶色の子）だけ。ほかの子の絵は出すときに読む
  const heroineNow = game?.heroine ?? null;
  const selectedNow = collect ? (col.collection?.selected ?? preview?.selected ?? DEFAULT_CHARACTER) : null;
  useEffect(() => {
    if (heroineNow !== null) preloader.preload(preloadUrlsOf(art, heroineNow));
    if (selectedNow !== null && selectedNow !== heroineNow) preloader.preload(preloadUrlsOf(art, selectedNow));
  }, [heroineNow, selectedNow, art, preloader]);

  // オートプレイ：前の回の演出が終わって手が空いたら、少し間をおいて次を回す（アルバムを開いている間・人生を終えたら回さない）
  const autoPanels = phase.status === 'ready' ? phase.categories.length : 0;
  useEffect(() => {
    if (auto === 'off' || busy || locked || game === null || phase.status !== 'ready' || album.status !== 'closed') return;
    // 高速オートは演出なしで回すが、カットインなどの重ね表示はタップするまで残るので、すぐ片づけて次へ
    const playingNow = inProgress(show, autoPanels);
    if (playingNow && auto !== 'fast') return;
    if (!playingNow && (!canSpin(game) || isFinished(game))) return;
    const id = setTimeout(
      () => (playingNow ? skipRef.current?.() : spinRef.current?.(auto)),
      playingNow ? 0 : AUTO_DELAY[auto] * 1000,
    );
    return () => clearTimeout(id);
  }, [auto, busy, locked, game, phase, album, show, autoPanels]);

  // 解放のお祝いは、回した演出がすべて終わって手が空いてから出す（演出の途中に重ねない）
  const celebrating =
    col.celebration !== null && !busy && !inProgress(show, autoPanels) && monsterCurtain === null && !monsterIntro && veiled === null
      ? col.celebration
      : null;
  // 6 歳のデビューでモンスター娘ルートに分かれた回は、その回の演出がすべて終わってから解放を見せる
  const veilReady = veiled !== null && !busy && !inProgress(show, autoPanels) && monsterCurtain === null && !monsterIntro;
  useEffect(() => {
    if (veilReady) monsterRef.current?.();
  }, [veilReady]);
  useEffect(() => {
    if (celebrating !== null && soundOn) sound.cue(celebrating === 'aurora' ? 'premium' : 'mission-success');
  }, [celebrating, soundOn, sound]);

  /** テーマカラー（着せ替えている子の色。演出ギャラリー・演出図鑑の見返しは渡された色） */
  const themeId: CharacterId = collect ? (col.collection?.selected ?? preview?.selected ?? DEFAULT_CHARACTER) : (theme ?? DEFAULT_CHARACTER);

  /** 前回の画面を出して、裏で同期している間 */
  const syncing = phase.status === 'loading' && preview !== null && game !== null;
  if ((phase.status === 'loading' && !syncing) || (phase.status === 'ready' && game === null)) {
    return (
      <Shell toggle={toggle} theme={themeId}>
        <p role="status" className="text-center text-sm text-ink-soft">
          読み込み中…
        </p>
      </Shell>
    );
  }
  if (phase.status === 'error' || game === null) {
    return (
      <Shell toggle={toggle} theme={themeId}>
        <p role="alert" className="rounded-xl bg-red-500/15 p-3 text-sm font-bold text-red-200 ring-1 ring-red-400/40">
          読み込めませんでした：{phase.status === 'error' ? phase.message : ''}
        </p>
      </Shell>
    );
  }

  // 同期している間は、初期データのカテゴリと本番の保存先で描く（回す・アルバムなどの操作は locked で止める）
  const { categories, backend: active } = phase.status === 'ready' ? phase : { categories: PREVIEW_CATEGORIES, backend };
  const current = game;
  const goal = isGoal(current);
  /** 人生を終えた（30 歳で、タイムスリップしないことが決まった） */
  const finished = isFinished(current);
  /** 着せ替えると、この人生のヒロインもすぐ変わるか（まだ 0 歳で、モンスター娘ルートでない） */
  const changesNow = current.turn === 0 && current.lastSpin === null && !isMonster(current.heroine) && !busy && !locked;
  /** 🎉 解放のお祝い（画面全体に重ねる） */
  const celebrationOverlay =
    celebrating !== null ? (
      <UnlockDialog
        id={celebrating}
        pending={col.pending}
        art={art}
        instant={animation === 'instant'}
        onWear={() => {
          col.dismiss();
          void chooseCharacter(celebrating);
        }}
        onLater={col.dismiss}
      />
    ) : null;
  const nameOf = (id: string): string => categories.find((c) => c.id === id)?.name ?? id;
  const total = totalOf(current.stats);

  /** タイムスリップ抽選のカーテン（at 秒後に閉まり始める）。開いたら finishLottery */
  function runLottery(at: number, grade: SlipGrade) {
    const plan = timeSlipCurtainOf(grade);
    schedule(at, () => {
      setShow((s) => s && { ...s, slipCurtain: { at: 0, phase: 'half', grade: 0 } });
      if (soundOn) sound.cue('curtain');
    });
    runCurtain(plan, true, (step) => setShow((s) => s && { ...s, slipCurtain: step }), false, at);
    schedule(at + curtainDurationOf(plan), finishLottery);
  }

  /** 抽選のカーテンが開いたあと：赤はゴールのカットインと紙吹雪（そしてリザルト）、金・虹は「TIME SLIP!!」で戻った年齢へ */
  function finishLottery() {
    const slipped = settleLottery();
    if (slipped === undefined) return;
    if (slipped !== null) {
      setShow((s) => s && { ...slippedShow(s, slipped), slipCurtain: null, slipVisible: true, shake: true });
      if (soundOn) sound.cue('time-slip');
      schedule(SHAKE_DURATION, () => setShow((s) => s && { ...s, shake: false }));
      schedule(TIME_SLIP_SHOW, closeTimeSlip);
      return;
    }
    setShow((s) => s && { ...s, slipCurtain: null, slipDone: true, cutInVisible: s.cutIn !== null, shake: true, confetti: true });
    if (soundOn) sound.cutIn();
    schedule(SHAKE_DURATION, () => setShow((s) => s && { ...s, shake: false }));
    schedule(CUT_IN_DURATION, () => setShow((s) => s && { ...s, cutInVisible: false }));
    schedule(CONFETTI_DURATION, () => setShow((s) => s && { ...s, confetti: false }));
  }

  /** 「TIME SLIP!!」を閉じる（タップでも） */
  function closeTimeSlip() {
    setShow((s) => s && { ...s, slipVisible: false, slipDone: true, shake: false });
  }

  /** オートを始める・止める（同じボタンをもう一度押すと止まる）。始めたらすぐ 1 回目を回す */
  function toggleAuto(mode: Exclude<AutoMode, 'off'>) {
    if (auto === mode) {
      setAuto('off');
      return;
    }
    setAuto(mode);
    setStoppedBy(null);
    if (!busy && !playing) void handleSpin({ instant: mode === 'fast', auto: mode });
  }

  function toggleStopOnHot() {
    const next = !stopOnHot;
    setStopOnHot(next);
    try {
      settingsStorage?.setItem(AUTO_STOP_HOT_KEY, next ? 'on' : 'off');
    } catch {
      // 覚えられなくても、この画面の間は使える
    }
  }

  /** opts.instant：高速オートの回（演出を飛ばして結果だけ）。opts.auto：オートで回した回（押した瞬間はまだ state が変わっていないので渡す） */
  async function handleSpin(opts: { instant?: boolean; auto?: AutoMode } = {}) {
    if (busy || locked || !canSpin(current)) return;
    // 前の回の演出が残っていれば飛ばして、そのまま次を回す
    clearTimers();
    setMonsterIntro(false);
    setMonsterCurtain(null);
    // 隠しルートの解放を見せる前に回したら、ログだけ残してすぐ明かす
    if (veiled !== null) {
      setVeiled(null);
      setLogs((prev) => [...prev, monsterIntroLog(current.cycle)]);
    }
    skipRequested.current = false;
    setBusy(true);
    setOpError(null);
    const clickedAt = nowSeconds();
    try {
      // 先に結果を抽選し、結果に合わせて演出を選ぶ（演出は別の乱数なので結果に影響しない）
      const next = spin(current, rng);
      // 発展ビュー（確定ステージ・激アツ発展）の回は、後告知を使わずビューの中で結果を一度に出す
      const raw = presentationOf(current, next, effectRng);
      const develop = developOf(raw);
      const p = withDevelop(raw, develop);
      // 溜め（「これは…？」・ステップアップ・暗転・カーテン・PUSH・フリーズ・逆転復活）：結果を見て演出の乱数で選ぶ。
      // 乱数は instant でも使う（並びをそろえるため）が、出さない。逆転復活は発展ビュー・後告知の回には使わない
      const rolledBuildup = buildupOf(heatInputOf(current, next), effectRng, develop === null && !hasPromotion(p));
      // 演出図鑑：その回に出会った演出（抽選で選んだもの。高速オート・演出なしでも数える）
      const metEffects = effectsOfSpin({ before: current, after: next, presentation: p, buildup: rolledBuildup });
      const seenBefore = col.collection?.seenEffects ?? null;
      const freshEffects = seenBefore === null ? [] : metEffects.filter((id) => !seenBefore.includes(id));
      // オート：人生を終えたら止める。「🎬 演出で止める」なら演出が出る回・図鑑に新しい演出が入った回でも止める。
      // 止める回は、高速オートでも演出を最後まで見せる
      const autoMode = opts.auto ?? auto;
      // 6 歳のデビューでモンスター娘ルートに分かれた回は、設定によらずオートを止めて解放を見せる
      const branched = branchedToMonster(current, next);
      const hot: HotEvent | null =
        autoMode === 'off' ? null : stopOnHot ? hotEventOf(current, next, freshEffects) : branched ? 'monster' : null;
      if (autoMode !== 'off') {
        if (hot !== null) setStoppedBy(hot);
        if (hot !== null || isFinished(next)) setAuto('off');
      }
      const fast = opts.instant === true && hot === null;
      const instant = animation === 'instant' || fast;
      setFastShow(fast);
      // 赤オーラのチャンスゾーンの大当たり級の回は、シャッターが閉じて開くとチャンスステージ（プレミアムの回はプレミアムを優先）。
      // ほかのゾーンは背景と帯だけ（画面全体は切り替えない）
      const shutter = shutterOf(current.chance, p.premium, isJackpotSpin(current, next)) && !instant;
      // 覚醒ゾーンの最初の回は、溜めの代わりに画面が「ガシャン！バリン！！」と割れてロゴ（突入は前の回の結果で決まっている）
      const awakeningIntro = isAwakeningEntry(current) && !instant;
      const buildup = instant || awakeningIntro ? null : rolledBuildup;
      const leadSeconds = awakeningIntro ? AWAKENING_INTRO : buildupLeadOf(buildup);
      const comeback = buildup?.kind === 'comeback';
      push.current =
        buildup?.kind === 'push'
          ? { level: 0, final: buildup.level, revealed: false, done: false, resume: null, idle: null }
          : { ...NO_PUSH };
      // 押した瞬間の演出（先バレ）：プレミアム／シャッター／先告知のランプ／予告フラッシュとナビ。保存に失敗したら取り消す
      const summaryBefore: SummaryBefore = { logs: logs.length, previous };
      setShow(rollingShow(current, p, develop, shutter, summaryBefore, buildup, awakeningIntro));
      if (soundOn) {
        // 自動再生制限があるので、クリックの中（await より前）で AudioContext を用意する
        sound.unlock();
        // フリーズは押しても何も鳴らない（回る音は明けてから）
        if (buildup?.kind !== 'freeze') sound.startSpin();
        // 溜めの回は溜めの音だけ（プレミアム・シャッターの音は溜めが終わってから）
        if (isLeadBuildup(buildup)) sound.cue(buildupCueOf(buildup));
        else if (awakeningIntro) sound.cue('glass');
        else if (p.premium) sound.cue('premium');
        else if (p.lamp) sound.cue('kyuin');
        else if (shutter) sound.cue('shutter');
        else if (current.chance !== null) sound.cue('zone');
        else if (p.flash) sound.cue(FLASH_CUE[p.flash]);
      }
      // ステップアップ：青 → 緑 → 赤 → 虹 と、決まった段まで昇格する
      if (buildup?.kind === 'stepup') {
        for (const k of STEP_LEVELS) {
          if (k === 1 || k > buildup.level) continue;
          schedule((k - 1) * STEPUP_STEP, () => {
            setShow((s) => s && { ...s, stepLevel: k });
            if (soundOn) sound.cue(STEP_CUE[k]);
          });
        }
      }
      if (buildup?.kind === 'push') armPushIdle();
      // 覚醒ゾーンの突入：ヒビ → 破片が飛び散る → 奥から光とロゴ（ここで覚醒ゾーンのステージと専用の曲）→ 明けてプレミアム（あれば）
      if (awakeningIntro) {
        schedule(AWAKENING_CRACK, () => setShow((s) => s && { ...s, awakeningPhase: 'shatter' }));
        schedule(AWAKENING_CRACK + AWAKENING_SHATTER, () => {
          setShow((s) => s && { ...s, awakeningPhase: 'logo', stage: 'awakening' });
          if (soundOn) sound.cue('awakening');
        });
        schedule(AWAKENING_INTRO, () => {
          setShow((s) => s && { ...s, awakeningPhase: 'none', stage: 'awakening', premiumVisible: p.premium });
          if (soundOn && p.premium) sound.cue('premium');
        });
      }
      // カーテン：半分 → ガシャン → 昇格 → 最終煽り → 開く（対決は開くところから VS）
      const curtainPlan = buildup?.curtain;
      if (curtainPlan !== undefined && buildup !== null) {
        runCurtain(
          curtainPlan,
          buildup.kind === 'curtain' && buildup.reveal !== null,
          (step) => setShow((s) => s && { ...s, curtainPhase: step.phase, curtainGrade: step.grade }),
          buildup.kind === 'battle',
        );
      }
      // 誘惑 VS 垢抜け：カーテンが開いて対峙 → 決着（勝ち・引き分け・負けは結果で決まっている）
      const battle = buildup?.battle;
      if (battle !== undefined) {
        const vsAt = curtainPlan ? curtainOpenAtOf(curtainPlan) : BUILDUP_DURATION.curtain;
        schedule(vsAt, () => {
          setShow((s) => s && { ...s, battlePhase: 'vs', curtainPhase: 'none' });
          if (soundOn) sound.cue('vs');
        });
        schedule(vsAt + BATTLE_VS, () => {
          setShow((s) => s && { ...s, battlePhase: 'result' });
          if (soundOn) sound.cue(battle.outcome === 'win' ? 'push-hit' : battle.outcome === 'draw' ? 'step-green' : 'mission-failure');
        });
      }
      await active.game.saveSpin(next);
      // 30 歳のタイムスリップ抽選に当たったら、戻った年齢の状態もすぐ保存する（画面はカーテンが開いてから戻す）
      const pendingSlip = pendingTimeSlipOf(next);
      const slipped = pendingSlip === null ? null : applyTimeSlip(next);
      if (slipped !== null) {
        try {
          await active.game.saveTimeSlip(slipped);
        } catch (e) {
          setGame(next);
          throw new Error(`${errorMessage(e)}（ページを読み込み直すと、戻った年齢から続けられます）`, { cause: e });
        }
      }
      const holdPlan = { premium: p.premium, pseudo: p.pseudo, promote: false, shutter, buildup: leadSeconds };
      const delay = revealDelay(nowSeconds() - clickedAt, holdOf(holdPlan));
      if (branched) setVeiled(current.heroine);
      setGame(next);
      setPrevious({ total, peerRank: peerRank(total, current.turn) });
      // 演出図鑑：その回に出会った演出（抽選で選んだもの。高速オート・演出なしでも数える）と、30 歳で人生を終えたか
      report({
        effects: metEffects,
        finishedLife: isFinished(next) && !isFinished(current),
      });
      const last = next.lastSpin;
      if (!last) {
        setShow(null);
        return;
      }
      const rankUps = STAT_IDS.filter((id) => isRankUp(current.stats[id], next.stats[id]));
      const rarities = categories.map((c) => last.gains[c.id].rarity);
      const cutIn = cutInOf(current, next, categories);
      // タイムスリップで戻ったあと（2 周目）は、節目のデビューをもう一度は出さない
      const firstLoop = current.timeSlip === null;
      const debut = firstLoop ? debutOf(current.turn, next.turn) : null;
      const debutTo = firstLoop ? debutStageOf(current.turn, next.turn) : null;
      // 30 歳に初めて届いた回は、タイムスリップ抽選（戻ったあとに届いた回は抽選なし＝必ずゴール）。
      // 抽選のカーテンは当たった回（金・虹）だけ、演出が終わってから閉まる（ガセなし。外れはそのままゴールのカットイン）
      const slipGrade: SlipGrade | null = firstLoop && isGoal(next) ? (last.timeSlip ?? 'red') : null;
      const lotteryShown = slipGrade !== null && slipGrade !== 'red' && !instant;
      const promote = hasPromotion(p);
      const issued = next.mission !== null && next.mission.issuedTurn === next.turn ? next.mission : null;
      // ミッションの帯：成否と新しい発生（画面全体は切り替えず、帯とカードで見せる）
      const missionEvent =
        last.missionResult !== null || issued !== null ? { result: last.missionResult, bonus: last.bonus, issued } : null;
      // 確変：突入・継続の抽選の回は全画面（結果は spin で決まっているので、演出はそれを見せるだけ）
      const kakuhen = kakuhenEventOf(current, next);
      const kakuhenScreen = kakuhenScreenOf(kakuhen);
      // 神引き：プレミアム ＞ S 到達のカットイン（ゴールの回はリザルトでシェアする）
      const newS =
        cutIn?.kind === 'rankS'
          ? categories.find((c) => toRank(current.stats[c.id]) !== 'S' && toRank(next.stats[c.id]) === 'S')
          : undefined;
      const luckyMoment: LuckyMoment | null = p.premium ? { kind: 'premium' } : newS ? { kind: 'rankS', category: newS } : null;

      // 分かれた回のストーリーは、分かれる前の子のまま（隠しルートの解放はカーテンが開いてからログに出す）
      const storyHeroine = branched ? current.heroine : next.heroine;
      const story = lifeStory(
        last.gains,
        categories.map((c) => c.id),
        ageOf(next.turn),
        storyHeroine,
      );
      const entries: LogEntry[] = [];
      // 成長ログの行の ID（タイムスリップで戻ったあとは同じ turn をもう一度回すので、道のりで分ける）
      const key = last.loop === 0 ? `${next.cycle}-${last.turn}` : `${next.cycle}-again-${last.turn}`;
      const awakeningLog = isAwakeningEntry(current) ? awakeningLogText(last, true) : null;
      if (awakeningLog) entries.push({ kind: 'event', id: `${key}-awakening`, tone: 'awakening', text: awakeningLog });
      if (current.chance !== null) {
        entries.push({
          kind: 'event',
          id: `${key}-zone`,
          tone: 'zone',
          text: `🌀 チャンスゾーン突入！（${CHANCE_AURA[current.chance].color}のオーラ）`,
        });
      }
      entries.push({
        kind: 'story',
        id: key,
        text: story.text,
        rankUps: rankUps.map((id) => `${nameOf(id)}→${toRank(next.stats[id])}`),
      });
      // BAD のマスがあれば、いちばん下がったマスのアクシデントを続けて出す
      const accident = accidentStory(
        last.gains,
        categories.map((c) => c.id),
        ageOf(next.turn),
        storyHeroine,
      );
      if (accident) {
        entries.push({ kind: 'event', id: `${key}-accident`, tone: 'accident', text: accident.text });
      }
      if (debut) {
        entries.push({
          kind: 'debut',
          id: `${key}-debut`,
          title: debut.title,
          message: debut.message,
        });
      }
      if (last.missionResult === 'success') {
        entries.push({
          kind: 'event',
          id: `${key}-mission-result`,
          tone: 'success',
          text: `🎉 ミッション達成!! 全ステータス +${last.bonus}`,
        });
      } else if (last.missionResult === 'failure') {
        entries.push({
          kind: 'event',
          id: `${key}-mission-result`,
          tone: 'failure',
          text: 'ミッション失敗… 次のチャンスに期待！',
        });
      }
      if (issued) {
        entries.push({
          kind: 'event',
          id: `${key}-mission-issued`,
          tone: 'issued',
          text: `✨ 特別ミッション発生：${missionText(issued, nameOf(next.weak))}`,
        });
      }
      if (kakuhen) {
        entries.push({ kind: 'event', id: `${key}-kakuhen`, tone: 'kakuhen', text: kakuhenLogText(kakuhen) });
      }
      const goalLog: LogEntry = { kind: 'goal', id: `${next.cycle}-goal`, text: '🎉 30歳、ゴール！ 0歳からこんなに垢抜けた！' };
      // タイムスリップ抽選の結果のログ（抽選を見せる回は、カーテンが開いてから足す）
      const lotteryLogs: LogEntry[] =
        slipGrade === null
          ? []
          : slipGrade === 'red'
            ? [goalLog]
            : [{ kind: 'event', id: `${next.cycle}-slip`, tone: 'slip', text: timeSlipLogText(slipGrade) }];
      if (isGoal(next) && slipGrade === null) entries.push(goalLog);
      setLogs((prev) => [...prev, ...entries, ...(lotteryShown ? [] : lotteryLogs)]);
      lottery.current = lotteryShown ? { slipped, logs: lotteryLogs } : null;
      // 抽選を見せない（instant）ときは、すぐ戻った年齢にする
      if (!lotteryShown && slipped !== null) setGame(slipped);

      // 演出：（プレミアム）→ 擬似連 → 左から停止 →（後告知）→ お祝い（カットイン・シェイク・紙吹雪・バーの光・ランクアップ）
      const party = cutIn !== null || rarities.includes('rainbow');
      // 演出が終わったあとのステージ：確変が続いていれば炎のステージ、それ以外は年代のステージ
      // 覚醒ゾーンが続いていれば覚醒ゾーンのステージ（ゾーンの回は確変より優先）。抽選を見せずに戻ったら、戻った年代のステージ
      const settledTurn = !lotteryShown && slipped !== null ? slipped.turn : next.turn;
      const stageAfter: StageId = awakeningShown(next) ? 'awakening' : next.kakuhen !== null ? 'kakuhen' : lifeStageIdOf(settledTurn);
      const rolling = rollingShow(current, p, develop, shutter, summaryBefore, buildup, awakeningIntro);
      const saved: Show = {
        ...rolling,
        slipGrade,
        slipDone: !lotteryShown,
        // instant では、チャンスゾーンの回はチャンスステージのまま、それ以外はすぐ新しい年代のステージ
        stage: instant && current.chance === null ? stageAfter : rolling.stage,
        stageAfter,
        debut: debutTo,
        kakuhen,
        saved: true,
        rankUps,
        seed: next.cycle * 100 + next.turn,
        cutIn,
        bonusPending: last.bonus,
        mission: missionEvent,
        lucky: luckyMoment,
        // instant では擬似連の帯を出さず、しるしだけ出す
        pseudoReached: instant ? p.pseudo : 1,
        // 逆転復活の回は、一度目はハズレ目に見せる
        dud: comeback,
      };
      if (skipRequested.current) {
        // 保存中にスキップされていたら、待たずに最終状態（タイムスリップ抽選も結果だけ反映する）
        setShow(slippedShow(finalShow(saved, categories.length), settleLottery() ?? null));
        return;
      }
      // 回したあとの表示。押してから保存までに進んだ溜め（ステップアップの段・PUSH）は引き継ぐ
      setShow((s) =>
        s === null
          ? saved
          : {
              ...saved,
              buildupVisible: s.buildupVisible,
              stepLevel: s.stepLevel,
              pushLevel: s.pushLevel,
              pushRevealed: s.pushRevealed,
              battlePhase: s.battlePhase,
              curtainPhase: s.curtainPhase,
              curtainGrade: s.curtainGrade,
              // 画面が割れる演出は押した時点から進めている（ロゴが出たら覚醒ゾーンのステージ）
              awakeningPhase: s.awakeningPhase,
              stage: awakeningIntro && (s.awakeningPhase === 'logo' || s.awakeningPhase === 'none') ? 'awakening' : saved.stage,
              premiumVisible: awakeningIntro ? s.premiumVisible : saved.premiumVisible,
            },
      );
      /** 停止・お祝いの時間割りを組んで、タイマーに入れる（delay は最初のマスが止まり始められるまで） */
      const runTimeline = (delay: number) => {
        const t = revealTimeline(categories.length, delay, instant ? 'instant' : animation, {
          premium: p.premium,
          pseudo: p.pseudo,
          promote,
          // タイムスリップ抽選の回は、ゴールのカットインを抽選のあとに出す
          cutIn: cutIn !== null && !lotteryShown,
          mission: missionEvent !== null,
          shutter,
          develop: develop !== null,
          debut: debutTo !== null,
          kakuhen: kakuhenScreen,
          buildup: leadSeconds,
          comeback,
        });
        const dv = t.develop;
        // 発展ビューの回は、1 マスずつの停止音の代わりにビューの音と「ドン！」（下でタイマーに入れる）
        if (soundOn && !dv) {
          // 停止音は止まった時点で見せるレアリティで鳴らす（昇格は昇格の音で）。
          // カットイン・プレミアム・昇格の回はファンファーレを鳴らさない（音が重ならないように）
          // 逆転復活の回は、一度目はハズレ目の音（本当の結果は回り直してから「ドン！」）
          sound.revealSpin(
            categories.map((c) => (comeback ? 'normal' : shownRarity(p, last.gains, c.id))),
            rankUps.length > 0 && cutIn === null && !p.premium && !promote && !comeback,
            instant ? undefined : t.stops[0],
          );
        }

        if (isLeadBuildup(buildup)) {
          // 溜めが明けたら、プレミアム・シャッター（あれば）。確変突入のカーテンは、開くと炎のステージ
          const toKakuhen = buildup.reveal !== null && 'title' in buildup.reveal && !awakeningShown(next);
          schedule(t.buildupEnd, () => {
            setShow(
              (s) =>
                s && {
                  ...s,
                  buildupVisible: false,
                  premiumVisible: p.premium,
                  shutterVisible: shutter,
                  stage: toKakuhen ? 'kakuhen' : s.stage,
                },
            );
            if (soundOn && buildup.kind === 'freeze') sound.startSpin();
            if (soundOn && p.premium) sound.cue('premium');
            else if (soundOn && shutter) sound.cue('shutter');
          });
        }
        if (p.premium) schedule(t.premiumEnd, () => setShow((s) => s && { ...s, premiumVisible: false }));
        if (shutter) schedule(t.shutterEnd, () => setShow((s) => s && { ...s, shutterVisible: false }));
        if (dv) {
          schedule(dv.start, () => {
            setShow((s) => s && { ...s, developPhase: 'open', pseudoStep: 0 });
            if (soundOn) sound.cue('develop');
          });
          schedule(dv.tease, () => setShow((s) => s && { ...s, developPhase: 'tease' }));
          schedule(dv.reveal, () => {
            setShow((s) => s && { ...s, developPhase: 'reveal' });
            if (soundOn) sound.cue('don');
          });
          schedule(dv.finish, () => setShow((s) => s && { ...s, developPhase: 'finish' }));
          schedule(dv.end, () => setShow((s) => s && { ...s, developPhase: 'none' }));
        }
        t.pseudoSteps.forEach((at, k) => {
          const step = k === 0 ? 2 : 3;
          schedule(at, () => {
            setShow((s) => s && { ...s, pseudoStep: step, pseudoReached: step });
            if (soundOn) sound.cue(step === 2 ? 'pseudo2' : 'pseudo3');
          });
        });
        t.stops.forEach((at, i) => {
          schedule(at, () => setShow((s) => s && { ...s, stopped: Math.max(s.stopped, i + 1), pseudoStep: 0 }));
        });
        // 逆転復活：ハズレ目で止まったあと、ヒビ・「まだ終わらない…！」→「RETURN」で回り直し → 本当の結果で一度に止まる
        const cb = t.comeback;
        if (cb) {
          schedule(cb.start, () => {
            setShow((s) => s && { ...s, comebackPhase: 'crack' });
            if (soundOn) sound.cue('comeback');
          });
          schedule(cb.respin, () => {
            setShow((s) => s && { ...s, comebackPhase: 'return', stopped: 0, dud: false });
            if (soundOn) sound.cue('comeback-return');
          });
          schedule(cb.restop, () => {
            setShow((s) => s && { ...s, comebackPhase: 'none', stopped: categories.length });
            if (soundOn) sound.cue('don');
          });
        }
        const pr = t.promote;
        if (pr) {
          if (!instant) {
            schedule(pr.start, () => {
              setShow((s) => s && { ...s, promote: 'dark' });
              if (soundOn) sound.cue('promote-dark');
            });
          }
          schedule(pr.promoted, () => {
            setShow((s) => s && { ...s, promote: 'shown', promoted: true });
            if (soundOn) sound.cue('promote');
          });
          schedule(pr.end, () => setShow((s) => s && { ...s, promote: 'none' }));
        }
        // instant では重ねて出すのは 1 つだけ（プレミアム ＞ 昇格 ＞ カットイン）。タイムスリップ抽選の回は抽選のあと
        const showCutIn = cutIn !== null && !lotteryShown && (!instant || (!p.premium && !promote));
        const celebrateParty = party && !lotteryShown;
        schedule(t.celebrate, () => {
          setShow(
            (s) =>
              s && {
                ...s,
                stopped: categories.length,
                celebrated: true,
                promoted: true,
                cutInVisible: showCutIn,
                shake: celebrateParty,
                confetti: celebrateParty,
                barFlash: debut !== null,
              },
          );
          if (showCutIn && soundOn) sound.cutIn();
        });
        schedule(t.shakeEnd, () => setShow((s) => s && { ...s, shake: false }));
        schedule(t.cutInEnd, () => setShow((s) => s && { ...s, cutInVisible: false }));
        schedule(t.confettiEnd, () => setShow((s) => s && { ...s, confetti: false, barFlash: false }));
        // 節目のデビュー帯：帯が降りてくると同時に、背景が新しいステージにふわっと変わる（画面は止めない）
        const dt = t.debut;
        if (dt && debutTo) {
          // 確変で回した回は、節目でも炎のステージのまま（帯だけ出す）。確変が終わる回は、演出がすべて終わってから年代のステージへ
          const stageAtDebut: StageId = current.kakuhen !== null ? 'kakuhen' : debutTo;
          schedule(dt.start, () => {
            setShow((s) => s && { ...s, debutVisible: true, stage: stageAtDebut });
            if (soundOn) sound.cue('debut');
          });
          schedule(dt.end, () => setShow((s) => s && { ...s, debutVisible: false }));
        }
        // ミッション：帯を出して、カードと値（ごほうび）を反映する。instant で上の帯を出した回は、帯を出さずに反映だけ
        const m = t.mission;
        const showMissionBanner = missionEvent !== null && (!instant || (!p.premium && !promote && cutIn === null));
        schedule(m ? m.start : t.celebrate, () => {
          setShow((s) => s && { ...s, missionSettled: true, bonusPending: 0, missionVisible: showMissionBanner });
          if (showMissionBanner && soundOn && missionEvent) {
            const r = missionEvent.result;
            sound.cue(r === 'success' ? 'mission-success' : r === 'failure' ? 'mission-failure' : 'mission-issued');
          }
        });
        if (m) schedule(m.end, () => setShow((s) => s && { ...s, missionVisible: false }));
        // 確変の全画面：突入は炎のステージに切り替えて「確変突入!!」。継続の抽選は煽りのあとに「継続!!」か「終了」
        const kt = t.kakuhen;
        if (kt && kakuhen && kakuhenScreen) {
          schedule(kt.start, () => {
            setShow(
              (s) =>
                s && {
                  ...s,
                  kakuhenPhase: kakuhenScreen === 'enter' ? 'result' : 'tease',
                  // 覚醒ゾーンの間に確変に入ったら、ゾーンが終わるまで覚醒ゾーンのステージのまま
                  stage: kakuhenScreen === 'enter' && !awakeningShown(next) ? 'kakuhen' : s.stage,
                  shake: kakuhenScreen === 'enter' ? true : s.shake,
                },
            );
            if (soundOn) sound.cue(kakuhenScreen === 'enter' ? 'kakuhen-enter' : 'kakuhen-judge');
          });
          if (kakuhenScreen === 'enter') schedule(kt.start + SHAKE_DURATION, () => setShow((s) => s && { ...s, shake: false }));
          if (kakuhenScreen === 'judge') {
            schedule(kt.reveal, () => {
              setShow((s) => s && { ...s, kakuhenPhase: 'result', shake: kakuhen.kind === 'continue' });
              if (soundOn) sound.cue(kakuhen.kind === 'continue' ? 'kakuhen-continue' : 'kakuhen-end');
            });
            if (kakuhen.kind === 'continue') schedule(kt.reveal + SHAKE_DURATION, () => setShow((s) => s && { ...s, shake: false }));
          }
          schedule(kt.end, () => setShow((s) => s && { ...s, kakuhenPhase: 'none' }));
        }
        // ネタバレ防止：6 マスの停止・後告知・ミッションのボーナスまで終わってから、総合値・順位と成長ログをまとめて更新する
        schedule(t.summary, () => setShow((s) => s && { ...s, summarized: true }));
        // 前兆のオーラは最後に（instant はすぐ）。チャンスステージから年代のステージに戻す（instant はこの回の間チャンスステージのまま）
        schedule(t.end, () => {
          setShow((s) => s && { ...s, auraVisible: true, stage: instant ? s.stage : s.stageAfter });
          if (next.chance !== null && soundOn && !(instant && showMissionBanner)) sound.cue('omen');
        });
        // 30 歳のタイムスリップ抽選：演出がすべて終わってから、カーテンが赤で閉まり、結果の色まで昇格して開く
        if (lotteryShown && slipGrade !== null) runLottery(t.end + TIME_SLIP_LEAD, slipGrade);
      };
      if (buildup?.kind === 'push' && !push.current.done) {
        // PUSH はロゴが飛び出して閉じてから止め始める（押した回数で長さが変わる）
        push.current.resume = () => runTimeline(revealDelay(0, holdOf({ ...holdPlan, buildup: 0 })));
      } else {
        runTimeline(delay);
      }
    } catch (e) {
      setShow(null);
      setAuto('off');
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  /** アルバムを開く（演出の途中なら飛ばしてから）。ゴールしたまま始め直していない人生も、いちばん上に出す */
  async function openAlbum() {
    if (locked) return;
    setAuto('off');
    if (busy) return;
    skipShow();
    setAlbum({ status: 'loading' });
    try {
      const saved = await active.game.loadAlbum();
      const currentLife = finished ? lifeRecordOf(current, resultOf(current, categories), null) : null;
      setAlbum({ status: 'list', lives: albumOf(saved, currentLife) });
    } catch (e) {
      setAlbum({ status: 'error', message: errorMessage(e) });
    }
  }

  /** 人生の詳細：その周のスピンの記録から、各年齢の軌跡を作る */
  async function openLife(lives: readonly LifeRecord[], life: LifeRecord) {
    setAlbum({ status: 'detail', lives, life, track: null, error: null });
    // 読み込みの間に別の人生を開いていたら、結果は捨てる
    const isThis = (a: Album): a is Extract<Album, { status: 'detail' }> => a.status === 'detail' && a.life.cycle === life.cycle;
    try {
      const spins = await active.game.loadSpins(life.cycle);
      const track = lifeTrack(
        life.stats,
        spins,
        categories.map((c) => c.id),
        life.heroine,
      );
      setAlbum((a) => (isThis(a) ? { ...a, track } : a));
    } catch (e) {
      setAlbum((a) => (isThis(a) ? { ...a, track: { startTotal: null, steps: [] }, error: errorMessage(e) } : a));
    }
  }

  /** モンスター娘のカーテンを閉じて、隠しルートの全画面を出す（カーテンのタップでもすぐ出す） */
  /** 隠しルートの解放：段階のあるカーテン（金 → 虹へ昇格）が閉まって開き「👹 ？？？」が浮かんでから、全画面とログ */
  function revealMonster() {
    setLogs((prev) => [...prev, monsterIntroLog(current.cycle)]);
    if (animation !== 'full') {
      openMonsterIntro();
      return;
    }
    const plan = MONSTER_BUILDUP.curtain ?? { grades: ['rainbow'], fake: false };
    setMonsterCurtain({ at: 0, phase: 'half', grade: 0 });
    if (soundOn) sound.cue('curtain');
    runCurtain(plan, true, (step) => setMonsterCurtain(step));
    schedule(curtainDurationOf(plan), openMonsterIntro);
  }

  function openMonsterIntro() {
    clearTimers();
    setMonsterCurtain(null);
    setVeiled(null);
    setMonsterIntro(true);
    if (soundOn) sound.cue('monster');
  }

  /**
   * 着せ替え：テーマカラーはすぐ、キャラは次の人生から。いまの人生がまだ 0 歳（1 回も回していない・モンスター娘ルートでない）なら、
   * この人生のヒロインもすぐ着せ替える（保存してから画面を変える。失敗してもテーマカラーと次の人生の子は変わる）
   */
  async function chooseCharacter(id: CharacterId) {
    col.select(id);
    if (!changesNow || current.heroine === id) return;
    const next: GameState = { ...current, heroine: id };
    try {
      await active.game.saveHeroine(next);
      setGame(next);
    } catch (e) {
      console.warn('この人生のヒロインを着せ替えられませんでした（次の人生から変わります）', e);
    }
  }

  async function handleRestart() {
    if (busy || locked || !finished) return;
    setBusy(true);
    setOpError(null);
    try {
      const next = restart(current, rng, collect ? col.collection?.selected : undefined);
      // 終えた人生をアルバムに残してから、次の人生を始める（1 つのトランザクション）
      await active.game.startNewCycle(next, lifeRecordOf(current, resultOf(current, categories), null));
      clearTimers();
      setGame(next);
      setShow(null);
      setPrevious(null);
      setCopyStatus('idle');
      report({ effects: effectsOfGame(next) });
      // 新しい人生は着せ替えている子から（モンスター娘ルートは 6 歳のデビューで分かれる）
      setLogs([]);
      setMonsterIntro(false);
      setVeiled(null);
    } catch (e) {
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (album.status !== 'closed') {
    const back =
      album.status === 'detail' ? (
        <button
          type="button"
          onClick={() => setAlbum({ status: 'list', lives: album.lives })}
          className="rounded-full bg-night-800/90 px-3 py-1 text-xs font-extrabold text-ink-soft ring-1 ring-white/15"
        >
          ◀ アルバムに戻る
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setAlbum({ status: 'closed' })}
          className="rounded-full bg-night-800/90 px-3 py-1 text-xs font-extrabold text-ink-soft ring-1 ring-white/15"
        >
          ◀ ゲームに戻る
        </button>
      );
    if (replaying !== null && replay) return replay(replaying, themeId, () => setReplaying(null));
    const collection = col.collection;
    const tabs = collect && collection !== null && album.status !== 'detail';
    return (
      <Shell stage={lifeStageIdOf(current.turn)} toggle={toggle} theme={themeId} overlay={celebrationOverlay}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-ink">📖 成長アルバム</h2>
          {back}
        </div>
        {tabs && (
          <div role="tablist" aria-label="アルバムの中身" className="flex gap-1.5">
            {ALBUM_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={albumTab === t.id}
                onClick={() => setAlbumTab(t.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold ring-1 ${
                  albumTab === t.id ? 'bg-pink-400 text-night-950 ring-pink-200' : 'bg-night-800 text-ink-soft ring-white/15'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        {tabs && albumTab === 'chara' && (
          <CharacterBook
            collection={collection}
            facts={{ ...col.facts, shared: collection.shared, seenEffects: collection.seenEffects.length }}
            art={art}
            changesNow={changesNow}
            onSelect={(id) => void chooseCharacter(id)}
          />
        )}
        {tabs && albumTab === 'effects' && (
          <EffectBook seen={collection.seenEffects} {...(replay ? { onPlay: (id: EffectId) => setReplaying(id) } : {})} />
        )}
        {(!tabs || albumTab === 'lives') && album.status === 'loading' && (
          <p role="status" className="text-center text-sm text-ink-soft">
            アルバムを読み込み中…
          </p>
        )}
        {(!tabs || albumTab === 'lives') && album.status === 'error' && (
          <p role="alert" className="rounded-xl bg-red-500/15 p-3 text-sm font-bold text-red-200 ring-1 ring-red-400/40">
            アルバムを読み込めませんでした：{album.message}
          </p>
        )}
        {(!tabs || albumTab === 'lives') && album.status === 'list' && (
          <AlbumView lives={album.lives} categories={categories} art={art} onOpen={(life) => void openLife(album.lives, life)} />
        )}
        {album.status === 'detail' && (
          <>
            {album.error && (
              <p role="alert" className="rounded-xl bg-red-500/15 p-3 text-sm font-bold text-red-200 ring-1 ring-red-400/40">
                成長の記録を読み込めませんでした：{album.error}
              </p>
            )}
            <LifeDetail life={album.life} categories={categories} track={album.track} art={art} />
          </>
        )}
      </Shell>
    );
  }

  const rank = peerRank(total, current.turn);
  // ネタバレ防止：この回の演出が終わるまでは、総合値・順位・成長ログを回す前のまま出す
  const held = show !== null && !show.summarized;
  const shownTotal = held ? totalOf(show.before.stats) : total;
  const shownSummary = held
    ? { total: shownTotal, peerRank: peerRank(shownTotal, show.before.turn), previous: show.previousBefore }
    : { total, peerRank: rank, previous };
  const shownLogs = held ? logs.slice(0, show.logsBefore) : logs;
  const playing = inProgress(show, categories.length);
  spinRef.current = (mode) => void handleSpin({ instant: mode === 'fast', auto: mode });
  skipRef.current = skipShow;
  monsterRef.current = revealMonster;
  // ゴールの回は、お祝いの時刻（タイムスリップ抽選のある回は、抽選で赤が出たあと）になってからリザルトを出す
  const showResult = finished && (show === null || (show.celebrated && show.slipDone));
  const result = showResult ? resultOf(current, categories) : null;
  const resultText = result
    ? resultShareText(
        result,
        categories.find((c) => c.id === result.top.statId),
      )
    : '';
  // 神引きのシェアは、お祝いの時刻を過ぎてから次に回すまで
  const lucky = show?.celebrated ? show.lucky : null;
  // 前兆のオーラ：回しているあいだは消し（その回はチャンスゾーン）、演出が終わったら次の回の前兆を出す
  // 30 歳のゴールのあとは次の回がないので、前兆のオーラは出さない
  const aura = !goal && (show === null || show.auraVisible) ? current.chance : null;
  // ミッションのカード：その回の出来事を反映するまでは、回す前のミッションを出す
  const missionState = show !== null && !show.missionSettled ? show.before : current;
  const activeMission = missionState.mission;
  // 演出がなければ、確変中は炎のステージ、それ以外は年代のステージ（再読み込みしても確変は残る）
  const stage = show ? show.stage : stageOf(current.turn, false, current.kakuhen !== null, awakeningShown(current));
  // 年齢の帯の立ち絵：光のカーテンで新しいステージに切り替わるまでは、前の年代のまま（ネタばらししない）
  const charaTurn =
    show && animation === 'full' && !fastShow && show.debut !== null && show.stage !== show.debut && !show.auraVisible ? show.before.turn : current.turn;
  const lastSpin = current.lastSpin;
  // 確変の帯：回している間は回す前の残りの回数、演出が終わったら新しい残りの回数
  const kakuhenNow = show !== null && !show.auraVisible ? show.before.kakuhen : current.kakuhen;
  // 覚醒ゾーンの帯：回している間は回す前の残りの回数（その回を含む）、演出が終わったら新しい残りの回数
  const awakeningNow = show !== null && !show.auraVisible ? show.before.awakening : current.awakening;
  const awakeningOn = stage === 'awakening';
  // この人生のヒロインの絵
  /** 画面に見せるヒロイン（モンスター娘ルートに分かれた回は、カーテンが開くまで分かれる前の子） */
  const shownHeroine = veiled ?? current.heroine;
  const heroineArt = catalogOf(art, shownHeroine);

  return (
    <Shell
      columns
      stage={stage}
      theme={themeId}
      toggle={
        <>
          <button
            type="button"
            onClick={() => void openAlbum()}
            disabled={busy}
            aria-label="📖 アルバム"
            title="アルバム"
            className="shrink-0 rounded-full bg-night-800 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap text-amber-200 shadow-[0_2px_8px_rgba(0,0,0,0.3)] ring-1 ring-amber-300/40 disabled:opacity-50"
          >
            {/* PC の狭い右の列（lg〜xl）ではボタンの並びが 1 行に入るよう「📖」だけ */}
            📖<span className="lg:max-xl:hidden"> アルバム</span>
          </button>
          <InstallCenter installer={installer} onOpen={() => setAuto('off')} />
          {toggle}
        </>
      }
      shake={show?.shake ?? false}
      frozen={show?.buildupVisible === true && show.buildup?.kind === 'freeze'}
      lamp={!showResult && (show?.presentation.lamp ?? false)}
      overlay={
        <>
          {celebrationOverlay}
          {awakeningOn && <AwakeningFrame />}
          {aura !== null && <ChanceAura level={aura} />}
          {show && show.zone !== null && !show.celebrated && animation === 'full' && !fastShow && <ZoneStrip level={show.zone} />}
          {show?.confetti && <Confetti seed={show.seed} />}
          {show?.buildup && show.buildupVisible && (
            <BuildupOverlay buildup={show.buildup} logoUrl={buildupLogoOf(art, show.buildup)} onSkip={skipShow} />
          )}
          {show?.buildup?.kind === 'stepup' && show.buildupVisible && <StepAura level={show.stepLevel} />}
          {show?.buildup?.curtain && show.buildupVisible && show.curtainPhase !== 'none' && (
            <CurtainOverlay
              plan={show.buildup.curtain}
              phase={show.curtainPhase}
              grade={show.curtainGrade}
              text={show.buildup.text}
              reveal={show.buildup.kind === 'curtain' ? show.buildup.reveal : null}
              logoUrl={buildupLogoOf(art, show.buildup)}
              onSkip={skipShow}
            />
          )}
          {show?.buildup?.kind === 'battle' && show.buildupVisible && show.battlePhase !== 'none' && show.battlePhase !== 'curtain' && (
            <BattleOverlay
              buildup={show.buildup}
              phase={show.battlePhase}
              art={bustArt(heroineArt, charaTurn, shownHeroine)}
              logoUrl={buildupLogoOf(art, show.buildup)}
              onSkip={skipShow}
            />
          )}
          {show?.buildup?.kind === 'push' && show.buildupVisible && (
            <PushOverlay
              buildup={show.buildup}
              level={show.pushLevel}
              revealed={show.pushRevealed}
              logoUrl={buildupLogoOf(art, show.buildup)}
              onPush={pushTap}
            />
          )}
          {show && show.awakeningPhase !== 'none' && (
            <AwakeningIntro phase={show.awakeningPhase} onSkip={skipShow} logoUrl={logoUrlOf(art, 'logo-awakening')} />
          )}
          {show?.slipCurtain && show.slipGrade && (
            <CurtainOverlay
              plan={timeSlipCurtainOf(show.slipGrade)}
              phase={show.slipCurtain.phase}
              grade={show.slipCurtain.grade}
              text={TIME_SLIP_TEXT}
              reveal={TIME_SLIP_REVEAL[show.slipGrade]}
              logoUrl={show.slipGrade === 'red' ? null : logoUrlOf(art, 'logo-timeslip')}
              onSkip={skipShow}
            />
          )}
          {show?.slipVisible && current.timeSlip && (
            <TimeSlipOverlay slip={current.timeSlip} onSkip={skipShow} logoUrl={logoUrlOf(art, 'logo-timeslip')} />
          )}
          {show && show.comebackPhase !== 'none' && <ComebackOverlay phase={show.comebackPhase} text={COMEBACK_TEXT} onSkip={skipShow} />}
          {monsterCurtain && MONSTER_BUILDUP.curtain && (
            <CurtainOverlay
              plan={MONSTER_BUILDUP.curtain}
              phase={monsterCurtain.phase}
              grade={monsterCurtain.grade}
              text={MONSTER_BUILDUP.text}
              reveal={MONSTER_BUILDUP.reveal}
              logoUrl={null}
              onSkip={openMonsterIntro}
            />
          )}
          {show?.premiumVisible && (
            <PremiumOverlay
              onSkip={skipShow}
              logo={logoOf(art, 'premium')}
              superPremium={show.buildup?.kind === 'freeze'}
              art={specialBustArt(heroineArt, current.turn, shownHeroine)}
            />
          )}
          {show && show.pseudoStep > 0 && <PseudoBanner key={show.pseudoStep} step={show.pseudoStep === 3 ? 3 : 2} onSkip={skipShow} />}
          {show && show.promote !== 'none' && <PromoteOverlay phase={show.promote} onSkip={skipShow} />}
          {show?.shutterVisible && <ShutterTransition onSkip={skipShow} />}
          {show?.develop && show.developPhase !== 'none' && lastSpin && (
            <DevelopView
              kind={show.develop}
              phase={show.developPhase}
              categories={categories}
              gains={lastSpin.gains}
              finish={developFinish(show.develop, lastSpin.gains)}
              art={cutInArt(heroineArt, show.develop === 'premium' ? 'premium' : 'jackpot', current.turn, shownHeroine)}
              onSkip={skipShow}
            />
          )}
          {show?.debut && show.debutVisible && (
            <DebutBanner
              stage={show.debut}
              title={debutOf(show.before.turn, current.turn)?.title ?? stageLabel(show.debut)}
              art={bustArt(heroineArt, current.turn, shownHeroine)}
            />
          )}
          {show?.cutIn && show.cutInVisible && (
            <CutInOverlay
              cutIn={show.cutIn}
              art={cutInArt(heroineArt, show.cutIn.kind === 'goal' ? 'goal' : 'jackpot', current.turn, shownHeroine)}
              logo={logoOf(art, show.cutIn.kind === 'goal' ? 'goal' : 'jackpot')}
              onSkip={skipShow}
            />
          )}
          {show?.kakuhen && show.kakuhenPhase !== 'none' && (
            <KakuhenOverlay
              event={show.kakuhen}
              phase={show.kakuhenPhase}
              onSkip={skipShow}
              logos={{ enter: logoUrlOf(art, 'logo-kakuhen'), continue: logoUrlOf(art, 'logo-continue') }}
              art={specialBustArt(heroineArt, current.turn, shownHeroine)}
            />
          )}
          {monsterIntro && <MonsterIntroOverlay onClose={() => setMonsterIntro(false)} />}
          {show?.mission && show.missionVisible && (
            <MissionBanner
              result={show.mission.result}
              bonus={show.mission.bonus}
              issued={show.mission.issued && missionText(show.mission.issued, nameOf(current.weak))}
              onSkip={skipShow}
              logoUrl={logoUrlOf(art, 'logo-mission')}
            />
          )}
        </>
      }
    >
      {/* 左の列（PC）：年齢・ステージ・6 マス・回す。スマホは contents で今までどおり縦 1 列 */}
      <div className="contents lg:col-start-1 lg:row-start-2 lg:-mx-2 lg:flex lg:min-h-0 lg:flex-col lg:justify-center-safe lg:gap-3 lg:overflow-y-auto lg:px-2 lg:py-2 lg-short:gap-2">
        <PeriodHeader
          turn={current.turn}
          cycle={current.cycle}
          flash={show?.barFlash ?? false}
          art={charaArt(heroineArt, charaTurn, shownHeroine)}
        />
        <StageLabel
          stage={stage}
          route={isMonster(shownHeroine) ? MONSTER_ROUTE_LABEL : null}
          slip={current.timeSlip ? TIME_SLIP_BADGE[current.timeSlip] : null}
        />
        {awakeningOn && awakeningNow !== null && !goal && <AwakeningStrip text={awakeningStatusText(awakeningNow)} />}
        {kakuhenNow && !goal && <KakuhenStrip text={kakuhenStatusText(kakuhenNow)} />}

        <div className="relative">
          <StatGrid categories={categories} game={current} show={show} />
          {show?.buildup && show.buildupVisible && (show.buildup.kind === 'kore' || show.buildup.kind === 'stepup') && (
            <BuildupBand buildup={show.buildup} stepLevel={show.stepLevel} />
          )}
        </div>
        {/* 予告・ナビなどのしるしと神引きのシェア。30 歳のリザルトを出したら片づける（リザルトに自分のシェアがある） */}
        {!result && (
          <div className="-my-1 flex min-h-6 flex-wrap items-center justify-center gap-1.5">
            {show && (
              <SpinMarks
                flash={show.presentation.flash}
                lamp={show.presentation.lamp}
                premium={show.presentation.premium}
                pseudo={show.pseudoReached}
                promoted={show.promoted && hasPromotion(show.presentation)}
                zone={show.zone}
                develop={show.celebrated ? show.develop : null}
              />
            )}
            {lucky && (
              <button
                type="button"
                aria-label="この神引きを𝕏でシェア"
                onClick={() => shareOnX(luckyShareText(lucky, ageOf(current.turn), total))}
                className="rounded-full bg-black px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm ring-1 ring-white/30"
              >
                𝕏 シェア
              </button>
            )}
            {lucky && (
              <button
                type="button"
                aria-label="この神引きをLINEで送る"
                onClick={() => shareOnLine(luckyShareText(lucky, ageOf(current.turn), total))}
                className="rounded-full bg-[#06C755] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm ring-1 ring-white/30"
              >
                LINE
              </button>
            )}
          </div>
        )}

        {result ? (
          <ResultCard
            result={result}
            categories={categories}
            busy={busy}
            onRestart={() => void handleRestart()}
            onShareX={() => shareOnX(resultText)}
            onShareLine={() => shareOnLine(resultText)}
            onShareOther={() => void shareOrCopy(resultText)}
            copyStatus={copyStatus}
            art={resultArt(heroineArt, result.stars, STAR_SCALE, shownHeroine)}
            inquiryUnread={inquiry.unread}
            onInquiry={inquiry.open}
          />
        ) : (
          <>
            <SpinButton onSpin={() => void handleSpin()} disabled={busy || goal || locked} preparing={locked} />
            <AutoPlayBar
              auto={auto}
              stopOnHot={stopOnHot}
              stoppedBy={stoppedBy}
              onNormal={() => toggleAuto('normal')}
              onFast={() => toggleAuto('fast')}
              onToggleStopOnHot={toggleStopOnHot}
            />
          </>
        )}
        {!result && (
          <div className="-mt-2 flex h-7 justify-center">
            {playing && (
              <button
                type="button"
                onClick={skipShow}
                className="rounded-full bg-night-800/90 px-3 py-1 text-xs font-extrabold text-ink-soft shadow-sm ring-1 ring-white/15"
              >
                演出スキップ ▶▶
              </button>
            )}
          </div>
        )}
      </div>

      {/* 右の列（PC）：ミッション・総合値と順位・成長ログ。スマホは「回す」をスクロールなしで押せるよう、ミッションのカードと前兆の案内は「回す」の下に置く */}
      <div className="contents lg:col-start-2 lg:row-start-2 lg:flex lg:min-h-0 lg:flex-col lg:gap-3">
        {activeMission && (
          <MissionCard
            text={missionText(activeMission, nameOf(missionState.weak))}
            turnsLeft={missionTurnsLeft(activeMission, missionState.turn)}
            progress={missionProgressText(activeMission, missionState)}
          />
        )}
        {aura !== null && !goal && (
          <p className="-my-2 text-center text-xs font-extrabold text-fuchsia-300">🔮 前兆発生中…次の1回はチャンスゾーン！</p>
        )}

        <SummaryBar
          total={shownSummary.total}
          peerRank={shownSummary.peerRank}
          previous={shownSummary.previous}
          popKey={held || show === null || animation === 'instant' || fastShow ? null : `${current.cycle}-${current.turn}`}
        />

        {opError && (
          <p role="alert" className="rounded-xl bg-red-500/15 p-3 text-sm font-bold text-red-200 ring-1 ring-red-400/40">
            {opError}
          </p>
        )}

        <StoryLog logs={shownLogs} />
        <div className="flex justify-center">
          <InquiryButton
            unread={inquiry.unread}
            onClick={inquiry.open}
            className="bg-night-800 text-sky-200 shadow-[0_2px_8px_rgba(0,0,0,0.3)] ring-1 ring-sky-300/40"
          />
        </div>
        {inquiry.dialog}

        <footer className="mt-auto text-center text-[10px] text-zinc-500">
          {onSecretCommand ? (
            // 隠しコマンド：2 秒以内に 5 回タップすると管理者ログイン（見た目はただの文字）
            <button
              type="button"
              className="cursor-default"
              onClick={() => {
                const r = countAdminTap(adminTaps.current, Date.now());
                adminTaps.current = r.taps;
                if (r.open) onSecretCommand();
              }}
            >
              データ：<span data-testid="data-source">{syncing ? '同期中…' : active.source === 'supabase' ? 'Supabase' : '端末保存'}</span>
            </button>
          ) : (
            <>
              データ：<span data-testid="data-source">{syncing ? '同期中…' : active.source === 'supabase' ? 'Supabase' : '端末保存'}</span>
            </>
          )}
        </footer>

      </div>
    </Shell>
  );
}

interface ShellProps {
  children: React.ReactNode;
  /** 背景のステージ（読み込み中は乳幼児のステージ） */
  stage?: StageId;
  toggle: React.ReactNode;
  shake?: boolean;
  /** 先告知のハートランプが光っているか */
  lamp?: boolean;
  /** 画面全体に重ねる演出（カットイン・紙吹雪）。シェイクの transform の影響を受けないよう main の外に置く */
  overlay?: React.ReactNode;
  /** フリーズ演出：背景も画面もアニメーションを止める */
  frozen?: boolean;
  /** PC（lg 以上）で 2 列にする（children は左の列と右の列の 2 つ）。false なら全幅 */
  columns?: boolean;
  /** テーマカラー（着せ替えている子。index.css の [data-theme] でアクセントの色を差し替える） */
  theme?: CharacterId;
}

function Shell({
  children,
  stage = 'cradle',
  toggle,
  shake = false,
  lamp = false,
  overlay = null,
  frozen = false,
  columns = false,
  theme = 'brown',
}: ShellProps) {
  return (
    <div data-theme={theme} data-testid="theme-root" className="contents">
      {theme === 'aurora' && <div aria-hidden="true" className="aurora-veil" />}
      <div data-frozen={frozen ? 'true' : undefined} className={frozen ? 'freeze-all' : undefined}>
        <StageBackdrop stage={stage} />
        <main
          data-shake={shake ? 'true' : undefined}
          className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pt-3 pb-8 short:gap-2.5 short:pt-2 md:my-3 md:min-h-0 md:gap-3 md:max-w-[30rem] md:px-7 md:pt-7 md:pb-8 lg:my-3 lg:grid lg:h-[calc(100dvh-1.5rem)] lg:max-w-[78rem] lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-6 lg:gap-y-3 xl:gap-x-8 lg:overflow-hidden lg:px-8 lg:pt-6 xl:px-10 lg:pb-5 lg-short:gap-y-2 lg-short:pt-5 lg-short:pb-4 cabinet ${shake ? 'animate-shake motion-reduce:animate-none' : ''}`}
        >
          {/* PC（lg 以上）は 1 画面に収める横広の筐体：上の段にタイトル（左）とボタン（右）、下の段は 2 列（columns）か全幅 */}
          <div className="flex flex-wrap justify-end gap-2 lg:col-start-2 lg:row-start-1 lg:items-center">{toggle}</div>
          <header className="-mt-2 text-center lg:col-start-1 lg:row-start-1 lg:mt-0 lg:flex lg:items-center lg:gap-4 lg:text-left">
            <p className="text-xs font-extrabold tracking-wider text-pink-300 short:text-[10px] lg:order-2">
              0歳から30歳まで、垢抜け人生シミュレーション
            </p>
            <div className="flex items-center justify-center gap-2 lg:order-1">
              <h1 className="bg-gradient-to-r from-pink-400 via-fuchsia-300 to-violet-300 bg-clip-text text-3xl font-extrabold text-transparent short:text-2xl md:text-4xl lg-short:text-3xl">
                垢抜けスロット
              </h1>
              <HeartLamp lit={lamp} />
            </div>
          </header>
          {columns ? (
            children
          ) : (
            <div className="contents lg:col-span-2 lg:row-start-2 lg:flex lg:min-h-0 lg:flex-col lg:gap-4 lg:overflow-y-auto lg:pr-1">
              {children}
            </div>
          )}
        </main>
      </div>
      {overlay}
    </div>
  );
}

/** 「🔥で止める」の設定（なければ OFF：熱い回でも止めずに続ける） */
function readAutoStopHot(storage: KeyValueStorage | null): boolean {
  try {
    return storage?.getItem(AUTO_STOP_HOT_KEY) === 'on';
  } catch {
    return false;
  }
}

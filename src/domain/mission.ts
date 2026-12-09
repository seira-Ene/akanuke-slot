import { addStat } from './growth';
import { debutOf, type LifeStageName } from './life';
import { RANKS, toRank } from './rank';
import { mapStatIds, STAT_IDS, totalOf, type GameState, type Mission, type MissionKind, type MissionResult, type Stats } from './types';

/**
 * 特別ミッション（連続演出・発展演出）。
 * ライフステージの節目のデビューから発生し、次の 2 回のスピンのうちに条件を満たすと、全ステータスにボーナス。
 * 期間はどれも重ならない（小学生 6 歳：4〜8 歳… の順。高校生 16 歳は 12 歳・18 歳のミッションと重ならないよう、なし）。
 */
export const MISSION_RULES = {
  /** 発生から何回のスピンのうちに達成すればよいか */
  window: 2,
  /** 達成のごほうび（全ステータスに足す） */
  bonus: 15,
  /** rainbows：期間中のレインボーの合計 */
  rainbows: 2,
  /** totalGain：期間中の総合値の伸び */
  totalGain: 210,
} as const;

/** どの節目でどのミッションが出るか */
export const MISSION_BY_STAGE: Readonly<Partial<Record<LifeStageName, MissionKind>>> = {
  小学生: 'weakRankUp',
  中学生: 'rainbows',
  大学生: 'totalGain',
  社会人: 'newA',
};

const rankIndex = (value: number) => RANKS.indexOf(toRank(value));
const countS = (stats: Stats) => STAT_IDS.filter((id) => toRank(stats[id]) === 'S').length;
const A_INDEX = RANKS.indexOf('A');
const countA = (stats: Stats) => STAT_IDS.filter((id) => rankIndex(stats[id]) >= A_INDEX).length;

/** turn になったときに発生するミッション（なければ null） */
export function missionFor(state: GameState, beforeTurn: number): Mission | null {
  const debut = debutOf(beforeTurn, state.turn);
  const kind = debut ? MISSION_BY_STAGE[debut.stage] : undefined;
  if (kind === undefined) return null;
  const base =
    kind === 'weakRankUp'
      ? rankIndex(state.stats[state.weak])
      : kind === 'totalGain'
        ? totalOf(state.stats)
        : kind === 'newA'
          ? countA(state.stats)
          : kind === 'newS'
            ? countS(state.stats)
            : 0;
  return { kind, issuedTurn: state.turn, deadlineTurn: state.turn + MISSION_RULES.window, base, progress: 0 };
}

/** 達成したか（after はミッション中のスピンのあと。rainbows は progress を足してから判定する） */
export function missionAchieved(mission: Mission, after: GameState): boolean {
  switch (mission.kind) {
    case 'weakRankUp':
      return rankIndex(after.stats[after.weak]) > mission.base;
    case 'rainbows':
      return mission.progress >= MISSION_RULES.rainbows;
    case 'totalGain':
      return totalOf(after.stats) - mission.base >= MISSION_RULES.totalGain;
    case 'newA':
      return countA(after.stats) > mission.base;
    case 'newS':
      return countS(after.stats) > mission.base;
  }
}

/** 残りのスピン数（今が turn のとき） */
export function missionTurnsLeft(mission: Mission, turn: number): number {
  return Math.max(0, mission.deadlineTurn - turn);
}

export interface MissionStep {
  readonly state: GameState;
  readonly result: MissionResult | null;
  readonly bonus: number;
  /** このスピンで新しく発生したミッション */
  readonly issued: Mission | null;
}

/**
 * スピンの成長を反映したあと（after）に、ミッションを進める：
 * 1. 進行中なら判定（達成 → 全ステータス +bonus・失敗 → 終了・まだ → 途中経過を更新）
 * 2. 節目なら新しいミッションを出す（進行中のものがないとき。タイムスリップで戻ったあとの 2 回目の道のりでは出さない）
 */
export function settleMission(after: GameState, beforeTurn: number): MissionStep {
  let state = after;
  let result: MissionResult | null = null;
  let bonus = 0;
  const m = after.mission;
  if (m !== null) {
    const gains = after.lastSpin?.gains;
    const rainbows = gains ? STAT_IDS.filter((id) => gains[id].rarity === 'rainbow').length : 0;
    const progressed: Mission = m.kind === 'rainbows' ? { ...m, progress: m.progress + rainbows } : m;
    if (missionAchieved(progressed, after)) {
      result = 'success';
      bonus = MISSION_RULES.bonus;
      state = { ...state, mission: null, stats: mapStatIds((id) => addStat(after.stats[id], bonus)) };
    } else if (after.turn >= m.deadlineTurn) {
      result = 'failure';
      state = { ...state, mission: null };
    } else {
      state = { ...state, mission: progressed };
    }
  }
  let issued: Mission | null = null;
  if (state.mission === null && state.timeSlip === null) {
    issued = missionFor(state, beforeTurn);
    if (issued) state = { ...state, mission: issued };
  }
  const last = state.lastSpin;
  if (last) state = { ...state, lastSpin: { ...last, bonus, missionResult: result } };
  return { state, result, bonus, issued };
}

/** ミッションの説明（画面とログ用） */
export function missionText(mission: Mission, weakName: string): string {
  switch (mission.kind) {
    case 'weakRankUp':
      return `次の${MISSION_RULES.window}回以内に、苦手の${weakName}をランクアップさせよ！`;
    case 'rainbows':
      return `次の${MISSION_RULES.window}回で、レインボーを合計${MISSION_RULES.rainbows}マス以上出せ！`;
    case 'totalGain':
      return `次の${MISSION_RULES.window}回で、総合垢抜け値を+${MISSION_RULES.totalGain}以上伸ばせ！`;
    case 'newA':
      return `次の${MISSION_RULES.window}回以内に、Aランク以上のステータスを1つ増やせ！`;
    case 'newS':
      return `次の${MISSION_RULES.window}回以内に、Sランクのステータスを1つ増やせ！`;
  }
}

/** 途中経過の表示（なければ null） */
export function missionProgressText(mission: Mission, state: GameState): string | null {
  switch (mission.kind) {
    case 'rainbows':
      return `レインボー ${mission.progress}／${MISSION_RULES.rainbows}`;
    case 'totalGain':
      return `+${totalOf(state.stats) - mission.base}／+${MISSION_RULES.totalGain}`;
    default:
      return null;
  }
}

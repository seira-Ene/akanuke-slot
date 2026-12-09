import { AWAKENING_SPINS } from '../domain/awakening';
import { RARITY_RANGE, STAT_MAX } from '../domain/growth';
import { DEFAULT_HEROINE, isHeroineId, type HeroineId } from '../domain/heroine';
import { KAKUHEN_SET } from '../domain/kakuhen';
import { ageOf, GOAL_TURN } from '../domain/life';
import { slipTurnOf } from '../domain/timeslip';
import {
  isStatId,
  mapStatIds,
  type ChanceLevel,
  type GameState,
  type Kakuhen,
  type Loop,
  type Mission,
  type MissionKind,
  type MissionResult,
  type Rarity,
  type SlipGrade,
  type SpinGains,
  type SpinRecord,
  type StatId,
  type Stats,
  type TimeSlip,
} from '../domain/types';
import { isRecord, requireInt } from './validate';

const MAX_TURN = 1_000_000;
const RARITIES: readonly Rarity[] = ['bad', 'normal', 'gold', 'rainbow'];

const CHANCE_LEVELS: readonly ChanceLevel[] = [1, 2, 3, 4];
const MISSION_KINDS: readonly MissionKind[] = ['weakRankUp', 'rainbows', 'totalGain', 'newA', 'newS'];
const MISSION_RESULTS: readonly MissionResult[] = ['success', 'failure'];
const SLIP_GRADES: readonly SlipGrade[] = ['red', 'gold', 'rainbow'];
const TIME_SLIPS: readonly TimeSlip[] = ['gold', 'rainbow'];

/** タイムスリップ抽選の結果（なし・前の版の保存データは null） */
function parseSlipGrade(raw: unknown, where: string): SlipGrade | null {
  if (raw === null || raw === undefined) return null;
  const grade = SLIP_GRADES.find((g) => g === raw);
  if (grade === undefined) throw new Error(`${where} が不正です`);
  return grade;
}

/** その人生でしたタイムスリップ（なし・前の版の保存データは null） */
export function parseTimeSlip(raw: unknown, where: string): TimeSlip | null {
  if (raw === null || raw === undefined) return null;
  const slip = TIME_SLIPS.find((g) => g === raw);
  if (slip === undefined) throw new Error(`${where} が不正です`);
  return slip;
}

/** 道のり（前の版の保存データにはないので、なければ 0） */
function parseLoop(raw: unknown, where: string): Loop {
  if (raw === null || raw === undefined || raw === 0) return 0;
  if (raw === 1) return 1;
  throw new Error(`${where} は 0 か 1 である必要があります`);
}

function isRarity(v: unknown): v is Rarity {
  return RARITIES.some((r) => r === v);
}

/** 前兆のオーラ（なし・未保存の前の版は null） */
function parseChance(raw: unknown, where: string): ChanceLevel | null {
  if (raw === null || raw === undefined) return null;
  const level = CHANCE_LEVELS.find((l) => l === raw);
  if (level === undefined) throw new Error(`${where} が不正です`);
  return level;
}

/** 進行中のミッション（なし・未保存の前の版は null） */
function parseMission(raw: unknown, turn: number): Mission | null {
  if (raw === null || raw === undefined) return null;
  const where = 'state.mission';
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  const kind = MISSION_KINDS.find((k) => k === raw.kind);
  if (kind === undefined) throw new Error(`${where}.kind が不正です`);
  const issuedTurn = requireInt(raw.issuedTurn, `${where}.issuedTurn`, 0, MAX_TURN);
  const deadlineTurn = requireInt(raw.deadlineTurn, `${where}.deadlineTurn`, 0, MAX_TURN);
  if (!(issuedTurn <= turn && turn < deadlineTurn)) {
    throw new Error(`${where} の期間（${issuedTurn}〜${deadlineTurn}）が今の turn（${turn}）と合いません`);
  }
  return {
    kind,
    issuedTurn,
    deadlineTurn,
    base: requireInt(raw.base, `${where}.base`, 0, MAX_TURN),
    progress: requireInt(raw.progress, `${where}.progress`, 0, MAX_TURN),
  };
}

/** 確変の状態（なし・未保存の前の版は null） */
function parseKakuhen(raw: unknown): Kakuhen | null {
  if (raw === null || raw === undefined) return null;
  const where = 'state.kakuhen';
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  return {
    remaining: requireInt(raw.remaining, `${where}.remaining`, 1, KAKUHEN_SET),
    set: requireInt(raw.set, `${where}.set`, 1, MAX_TURN),
    spins: requireInt(raw.spins, `${where}.spins`, 0, MAX_TURN),
    gain: requireInt(raw.gain, `${where}.gain`, 0, MAX_TURN),
  };
}

/** true / false（前の版の保存データにはないので、なければ false） */
function parseFlag(raw: unknown, where: string): boolean {
  if (raw === undefined || raw === null) return false;
  if (typeof raw !== 'boolean') throw new Error(`${where} が true / false ではありません`);
  return raw;
}

/**
 * 保存されていた値（Supabase の行から組み立てたもの・localStorage の JSON）を検証して GameState にする。
 * 期待する形は GameState と同じ（camelCase）。形や値の範囲が違えばエラー。
 * age（Supabase の players.age）があれば、turn から求めた年齢と一致するかも確かめる。
 */
export function parseGameState(raw: unknown): GameState {
  if (!isRecord(raw)) throw new Error('state がオブジェクトではありません');
  const cycle = requireInt(raw.cycle, 'state.cycle', 0, MAX_TURN);
  const turn = requireInt(raw.turn, 'state.turn', 0, MAX_TURN);
  const stats = parseStats(raw.stats, 'state.stats');
  const strong = requireStatId(raw.strong, 'state.strong');
  const weak = requireStatId(raw.weak, 'state.weak');
  if (strong === weak) throw new Error('state.strong と state.weak が同じです');
  const lastSpin = raw.lastSpin === null || raw.lastSpin === undefined ? null : parseSpinRecord(raw.lastSpin);
  const timeSlip = parseTimeSlip(raw.timeSlip, 'state.timeSlip');
  if (lastSpin === null && turn !== 0) throw new Error('state.lastSpin がないのに turn が 0 ではありません');
  // タイムスリップした直後は、30 歳に届いた回（1 回目の道のりの最後）が lastSpin のまま、turn だけ戻っている
  const justSlipped =
    lastSpin !== null && timeSlip !== null && lastSpin.loop === 0 && lastSpin.timeSlip === timeSlip && turn === slipTurnOf(timeSlip);
  if (lastSpin !== null && lastSpin.turn !== turn - 1 && !justSlipped) {
    throw new Error(`state.lastSpin.turn（${lastSpin.turn}）が state.turn - 1（${turn - 1}）と一致しません`);
  }
  if (lastSpin !== null && !justSlipped && lastSpin.loop !== (timeSlip === null ? 0 : 1)) {
    throw new Error('state.lastSpin.loop が、タイムスリップしたか（state.timeSlip）と合いません');
  }
  if (raw.age !== undefined) {
    const age = requireInt(raw.age, 'state.age', 0, MAX_TURN);
    if (age !== ageOf(turn)) throw new Error(`state.age（${age}）が turn から求めた年齢（${ageOf(turn)}）と一致しません`);
  }
  const chance = parseChance(raw.chance, 'state.chance');
  const mission = parseMission(raw.mission, turn);
  const kakuhen = parseKakuhen(raw.kakuhen);
  if (kakuhen !== null && chance !== null) throw new Error('確変中に前兆に入っています（state.kakuhen と state.chance）');
  const awakening =
    raw.awakening === null || raw.awakening === undefined ? null : requireInt(raw.awakening, 'state.awakening', 1, AWAKENING_SPINS);
  if (awakening !== null && chance !== null) throw new Error('覚醒ゾーン中に前兆に入っています（state.awakening と state.chance）');
  if (awakening !== null && turn >= GOAL_TURN) throw new Error('30 歳なのに覚醒ゾーンが残っています（state.awakening）');
  return {
    cycle,
    turn,
    stats,
    strong,
    weak,
    lastSpin,
    chance,
    mission,
    kakuhen,
    heroine: parseHeroine(raw.heroine, 'state.heroine'),
    awakening,
    timeSlip,
  };
}

export function parseStats(raw: unknown, where: string): Stats {
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  return mapStatIds((id) => requireInt(raw[id], `${where}.${id}`, 0, STAT_MAX));
}

export function parseGains(raw: unknown, where: string): SpinGains {
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  return mapStatIds((id) => {
    const g = raw[id];
    const w = `${where}.${id}`;
    if (!isRecord(g)) throw new Error(`${w} がオブジェクトではありません`);
    const rarity = g.rarity;
    if (!isRarity(rarity)) throw new Error(`${w}.rarity が不正です`);
    // BAD のマスは負の数（−15 まで）。それ以外は 1 以上
    const min = rarity === 'bad' ? -RARITY_RANGE.bad.max : 1;
    const max = rarity === 'bad' ? -1 : STAT_MAX;
    return { delta: requireInt(g.delta, `${w}.delta`, min, max), rarity };
  });
}

export function parseSpinRecord(raw: unknown, where = 'state.lastSpin'): SpinRecord {
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  const missionResult =
    raw.missionResult === null || raw.missionResult === undefined ? null : MISSION_RESULTS.find((r) => r === raw.missionResult);
  if (missionResult === undefined) throw new Error(`${where}.missionResult が不正です`);
  return {
    turn: requireInt(raw.turn, `${where}.turn`, 0, MAX_TURN),
    gains: parseGains(raw.gains, `${where}.gains`),
    // 前の版の保存データにはないので、なければ「ゾーンなし・ボーナスなし」
    chance: parseChance(raw.chance, `${where}.chance`),
    bonus: raw.bonus === undefined ? 0 : requireInt(raw.bonus, `${where}.bonus`, 0, STAT_MAX),
    missionResult,
    kakuhen: parseFlag(raw.kakuhen, `${where}.kakuhen`),
    premium: parseFlag(raw.premium, `${where}.premium`),
    loop: parseLoop(raw.loop, `${where}.loop`),
    awakening: parseFlag(raw.awakening, `${where}.awakening`),
    timeSlip: parseSlipGrade(raw.timeSlip, `${where}.timeSlip`),
  };
}

export function requireStatId(v: unknown, where: string): StatId {
  if (!isStatId(v)) throw new Error(`${where} が未知のカテゴリです`);
  return v;
}

/** ヒロイン。ない（第 7 週までの記録）ときは今の女の子（brown） */
export function parseHeroine(raw: unknown, where: string): HeroineId {
  if (raw === undefined || raw === null) return DEFAULT_HEROINE;
  if (!isHeroineId(raw)) throw new Error(`${where} が未知のヒロインです`);
  return raw;
}

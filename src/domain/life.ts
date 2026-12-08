/**
 * 人生の進み方（バランス調整はここだけを変える）。0 歳から始まり、1 回のスピンで 2 歳進み、30 歳でゴール。
 */
export const YEARS_PER_SPIN = 2;
export const GOAL_AGE = 30;
/** この回数を回すとゴール（0 → 2 → 4 … → 28 → 30 歳。15 回） */
export const GOAL_TURN = GOAL_AGE / YEARS_PER_SPIN;

/** 画面上部に出すライフステージ（from 歳から） */
export const LIFE_STAGES = [
  { name: '乳幼児', from: 0, emoji: '👶' },
  { name: '小学生', from: 6, emoji: '🎒' },
  { name: '中学生', from: 12, emoji: '📚' },
  { name: '高校生', from: 15, emoji: '🏫' },
  { name: '大学生', from: 18, emoji: '🎓' },
  { name: '社会人', from: 22, emoji: '💼' },
] as const;
export type LifeStageName = (typeof LIFE_STAGES)[number]['name'];

/** 進行バーに目盛りを出す年齢（年代の節目） */
export const MILESTONE_AGES = [0, 6, 12, 18, 22, 30] as const;

/** この周で回した回数 → 年齢 */
export function ageOf(turn: number): number {
  if (!Number.isInteger(turn) || turn < 0) throw new Error(`turn が不正です: ${turn}`);
  return Math.min(turn, GOAL_TURN) * YEARS_PER_SPIN;
}

/** 年齢のライフステージ */
export function lifeStageOf(age: number): (typeof LIFE_STAGES)[number] {
  let stage: (typeof LIFE_STAGES)[number] = LIFE_STAGES[0];
  for (const s of LIFE_STAGES) if (age >= s.from) stage = s;
  return stage;
}

export interface Period {
  /** 今の年齢（0〜30） */
  readonly age: number;
  /** 30 歳になったか（この周はもう回せない） */
  readonly goal: boolean;
  /** 例：「6歳（小学生）」「30歳（ゴール！）」 */
  readonly label: string;
  readonly emoji: string;
  /** ゴールまでの進み具合（0〜1） */
  readonly progress: number;
}

/** この周で回した回数（turn）から、今の年齢とライフステージを求める */
export function toPeriod(turn: number): Period {
  const age = ageOf(turn);
  const goal = turn >= GOAL_TURN;
  const stage = lifeStageOf(age);
  return {
    age,
    goal,
    label: goal ? `${age}歳（ゴール！）` : `${age}歳（${stage.name}）`,
    emoji: goal ? '🎉' : stage.emoji,
    progress: Math.min(1, turn / GOAL_TURN),
  };
}

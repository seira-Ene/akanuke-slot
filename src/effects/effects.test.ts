import { describe, expect, it } from 'vitest';
import { revealDelay, STOP_INTERVAL, STOP_LEAD, stopTime, WHIRR_DURATION } from '../audio/schedule';
import { CONFETTI_COLORS, confettiPieces } from './confetti';
import type { Buildup } from '../domain/buildup';
import {
  BATTLE_RESULT_SHOW,
  BATTLE_VS,
  BUILDUP_DURATION,
  CURTAIN_HALF,
  CURTAIN_OPEN,
  CURTAIN_PROMOTE,
  CURTAIN_REOPEN,
  CURTAIN_SLAM,
  CURTAIN_TEASE,
  curtainDurationOf,
  curtainOpenAtOf,
  curtainStepsOf,
  buildupLeadOf,
  COMEBACK_CRACK,
  COMEBACK_PAUSE,
  COMEBACK_SPIN,
  FREEZE_FLASH,
  FREEZE_HOLD,
  STEPUP_HOLD,
  STEPUP_STEP,
  CELEBRATE_LEAD,
  CONFETTI_DURATION,
  CUT_IN_DURATION,
  DEBUT_DURATION,
  DEBUT_LEAD,
  DEVELOP_CLOSE,
  DEVELOP_FINISH_LEAD,
  DEVELOP_OPEN,
  DEVELOP_REVEAL,
  DEVELOP_TEASE,
  holdOf,
  KAKUHEN_ENTER,
  KAKUHEN_LEAD,
  KAKUHEN_RESULT,
  KAKUHEN_TEASE,
  PREMIUM_DURATION,
  PROMOTE_DARK,
  PROMOTE_LEAD,
  PROMOTE_SHOW,
  PSEUDO_STEP,
  MISSION_DURATION,
  MISSION_LEAD,
  revealTimeline,
  SHAKE_DURATION,
  SHUTTER_DURATION,
} from './timeline';

describe('revealTimeline（演出の時間割り）', () => {
  it('full：停止音と同じ時刻に左から 1 マスずつ止まり、最後のマスのあとにお祝い', () => {
    const t = revealTimeline(6, 0.3, 'full');
    expect(t.stops).toEqual([0, 1, 2, 3, 4, 5].map((i) => stopTime(i, 0.3)));
    expect((t.stops[1] ?? 0) - (t.stops[0] ?? 0)).toBeCloseTo(STOP_INTERVAL);
    expect(t.celebrate).toBeCloseTo(stopTime(5, 0.3) + CELEBRATE_LEAD);
  });

  it('instant：待たずにすぐ止まってお祝い。終わりの時刻は同じ長さ', () => {
    const t = revealTimeline(6, 0.3, 'instant');
    expect(t.stops).toEqual([0, 0, 0, 0, 0, 0]);
    expect(t.celebrate).toBe(0);
    expect(t.shakeEnd).toBe(SHAKE_DURATION);
    expect(t.cutInEnd).toBe(CUT_IN_DURATION);
    expect(t.confettiEnd).toBe(CONFETTI_DURATION);
  });

  it('擬似連：1 段ごとに帯を出して、止まり始めが PSEUDO_STEP ずつ遅れる', () => {
    const plain = revealTimeline(6, 0.3, 'full');
    const x3 = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 3, promote: false });
    expect(plain.pseudoSteps).toEqual([]);
    expect(x3.pseudoSteps).toEqual([0.3, 0.3 + PSEUDO_STEP]);
    expect((x3.stops[0] ?? 0) - (plain.stops[0] ?? 0)).toBeCloseTo(2 * PSEUDO_STEP);
    expect(x3.celebrate - plain.celebrate).toBeCloseTo(2 * PSEUDO_STEP);
  });

  it('後告知：最後のマスのあとに暗転 → 昇格 → 「昇格!!」が終わってからお祝い', () => {
    const t = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 1, promote: true });
    const last = t.stops[5] ?? 0;
    expect(t.promote?.start).toBeCloseTo(last + PROMOTE_LEAD);
    expect(t.promote?.promoted).toBeCloseTo(last + PROMOTE_LEAD + PROMOTE_DARK);
    expect(t.promote?.end).toBeCloseTo(last + PROMOTE_LEAD + PROMOTE_DARK + PROMOTE_SHOW);
    expect(t.celebrate).toBeCloseTo(t.promote?.end ?? 0);
  });

  it('プレミアム：止まり始める直前（delay − STOP_LEAD）まで出す', () => {
    const t = revealTimeline(6, 1.2, 'full', { premium: true, pseudo: 1, promote: false });
    expect(t.premiumEnd).toBeCloseTo(1.2 - STOP_LEAD);
    expect(revealTimeline(6, 1.2, 'full').premiumEnd).toBe(0);
  });

  it('instant：擬似連の帯は出さず、プレミアム・昇格は時刻 0 から決まった長さだけ出す', () => {
    const t = revealTimeline(6, 0.3, 'instant', { premium: true, pseudo: 3, promote: true });
    expect(t.pseudoSteps).toEqual([]);
    expect(t.stops.every((s) => s === 0)).toBe(true);
    expect(t.premiumEnd).toBe(PREMIUM_DURATION);
    expect(t.promote).toEqual({ start: 0, promoted: 0, end: PROMOTE_SHOW });
    expect(t.celebrate).toBe(0);
  });

  it('ミッションの帯：お祝いのあと（カットインがあれば消えてから）に出す。instant はすぐ', () => {
    const plain = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 1, promote: false, mission: true });
    expect(plain.mission?.start).toBeCloseTo(plain.celebrate + MISSION_LEAD);
    const withCutIn = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 1, promote: false, mission: true, cutIn: true });
    expect(withCutIn.mission?.start).toBeCloseTo(withCutIn.cutInEnd + MISSION_LEAD);
    expect(withCutIn.mission?.end).toBeCloseTo(withCutIn.cutInEnd + MISSION_LEAD + MISSION_DURATION);
    expect(revealTimeline(6, 0.3, 'full').mission).toBeNull();
    expect(revealTimeline(6, 0.3, 'instant', { premium: false, pseudo: 1, promote: false, mission: true }).mission).toEqual({
      start: 0,
      end: MISSION_DURATION,
    });
  });

  it('溜め：「回す」から溜めの長さだけ待ってから、プレミアム・シャッター・回転へ（保存にかかった時間は差し引く）', () => {
    const base = { premium: false, pseudo: 1, promote: false } as const;
    expect(holdOf({ ...base, buildup: BUILDUP_DURATION.kore })).toBeCloseTo(BUILDUP_DURATION.kore + WHIRR_DURATION);
    expect(holdOf({ ...base, premium: true, buildup: BUILDUP_DURATION.blackout })).toBeCloseTo(
      BUILDUP_DURATION.blackout + PREMIUM_DURATION,
    );
    expect(holdOf({ ...base, shutter: true, buildup: BUILDUP_DURATION.curtain })).toBeCloseTo(BUILDUP_DURATION.curtain + SHUTTER_DURATION);
    for (const elapsed of [0, 0.5]) {
      const plan = { ...base, premium: true, buildup: BUILDUP_DURATION.blackout } as const;
      const t = revealTimeline(6, revealDelay(elapsed, holdOf(plan)), 'full', plan);
      // 押してから 1.8 秒で明ける（保存が終わった時刻から数える）
      expect(t.buildupEnd).toBeCloseTo(BUILDUP_DURATION.blackout - elapsed);
      expect(t.premiumEnd).toBeCloseTo(BUILDUP_DURATION.blackout + PREMIUM_DURATION - elapsed);
      expect(t.stops[0]).toBeGreaterThan(t.premiumEnd);
    }
    // 保存に溜めより長くかかったら、すぐ明ける
    const slow = { ...base, buildup: BUILDUP_DURATION.kore } as const;
    expect(revealTimeline(6, revealDelay(3, holdOf(slow)), 'full', slow).buildupEnd).toBe(0);
    expect(revealTimeline(6, 0, 'instant', slow).buildupEnd).toBe(0);
    for (const d of Object.values(BUILDUP_DURATION)) {
      expect(d).toBeGreaterThanOrEqual(1.6);
      expect(d).toBeLessThanOrEqual(2.4);
    }
  });

  it('溜めの長さ：ステップアップは段の数で決まり、フリーズは 2 秒の硬直と閃光。PUSH と逆転復活はリールの待ちに入れない', () => {
    const b = (kind: Buildup['kind'], level = 0): Buildup => ({ kind, text: '', reveal: null, level });
    expect(buildupLeadOf(null)).toBe(0);
    expect(buildupLeadOf(b('blackout'))).toBe(BUILDUP_DURATION.blackout);
    expect(buildupLeadOf(b('stepup', 1))).toBeCloseTo(STEPUP_STEP + STEPUP_HOLD);
    expect(buildupLeadOf(b('stepup', 4))).toBeCloseTo(4 * STEPUP_STEP + STEPUP_HOLD);
    expect(buildupLeadOf(b('freeze'))).toBeCloseTo(FREEZE_HOLD + FREEZE_FLASH);
    expect(FREEZE_HOLD).toBe(2);
    expect(buildupLeadOf(b('push', 4))).toBe(0);
    expect(buildupLeadOf(b('comeback'))).toBe(0);
  });

  it('逆転復活：6 マスが止まって 0.6 秒後にヒビ、回り直して止まってからお祝い（発展ビュー・後告知の回は使わない）', () => {
    const base = { premium: false, pseudo: 1, promote: false, cutIn: true } as const;
    const t = revealTimeline(6, 0.5, 'full', { ...base, comeback: true });
    const cb = t.comeback;
    if (cb === null) throw new Error('逆転復活がありません');
    expect(cb.start).toBeCloseTo((t.stops.at(-1) ?? 0) + COMEBACK_PAUSE);
    expect(cb.respin).toBeCloseTo(cb.start + COMEBACK_CRACK);
    expect(cb.restop).toBeCloseTo(cb.respin + COMEBACK_SPIN);
    expect(t.celebrate).toBeCloseTo(cb.restop + CELEBRATE_LEAD);
    expect(t.summary).toBeGreaterThan(cb.restop);
    expect(revealTimeline(6, 0.5, 'full', { ...base, comeback: true, develop: true }).comeback).toBeNull();
    expect(revealTimeline(6, 0.5, 'full', { ...base, comeback: true, promote: true }).comeback).toBeNull();
    expect(revealTimeline(6, 0, 'instant', { ...base, comeback: true }).comeback).toBeNull();
  });

  it('シャッター：チャンスゾーンの回は「回す」から 0.8 秒待って、開いてから止まり始める（プレミアムの回はプレミアムの長さ）', () => {
    const base = { premium: false, pseudo: 1, promote: false } as const;
    expect(holdOf(base)).toBe(WHIRR_DURATION);
    expect(holdOf({ ...base, shutter: true })).toBe(SHUTTER_DURATION);
    expect(holdOf({ ...base, premium: true, shutter: true })).toBe(PREMIUM_DURATION);
    const t = revealTimeline(6, 0.5, 'full', { ...base, shutter: true });
    expect(t.shutterEnd).toBeCloseTo(0.5 - STOP_LEAD);
    expect(t.stops[0]).toBeGreaterThan(t.shutterEnd);
    expect(revealTimeline(6, 0.5, 'full').shutterEnd).toBe(0);
  });

  it('発展ビュー：開く → 煽り → 6 マスが同時に「ドン！」→ 決めの文字 → 閉じてからお祝い。後告知は使わない', () => {
    const t = revealTimeline(6, 0.3, 'full', { premium: false, pseudo: 3, promote: true, develop: true });
    const start = 0.3 + 2 * PSEUDO_STEP;
    expect(t.develop?.start).toBeCloseTo(start);
    expect(t.develop?.tease).toBeCloseTo(start + DEVELOP_OPEN);
    expect(t.develop?.reveal).toBeCloseTo(start + DEVELOP_OPEN + DEVELOP_TEASE);
    expect(t.develop?.finish).toBeCloseTo(start + DEVELOP_OPEN + DEVELOP_TEASE + DEVELOP_FINISH_LEAD);
    expect(t.develop?.end).toBeCloseTo(start + DEVELOP_OPEN + DEVELOP_TEASE + DEVELOP_REVEAL + DEVELOP_CLOSE);
    expect(new Set(t.stops)).toEqual(new Set([t.develop?.reveal]));
    expect(t.promote).toBeNull();
    expect(t.celebrate).toBeCloseTo((t.develop?.end ?? 0) + CELEBRATE_LEAD);
    // ビューは約 4.4 秒（見出しと絵の煽り・「ドン！」と決めの文字を、それぞれ約 2 秒読める）
    expect((t.develop?.end ?? 0) - start).toBeCloseTo(4.4);
    expect(DEVELOP_TEASE).toBeGreaterThanOrEqual(1.8);
    expect((t.develop?.end ?? 0) - (t.develop?.finish ?? 0)).toBeGreaterThanOrEqual(1.8);
  });

  it('節目のデビュー帯：お祝い（カットインがあれば消えてから）に出す。画面は止めないので、ミッションの帯も待たずに出す', () => {
    const plan = { premium: false, pseudo: 1, promote: false, cutIn: true, debut: true, mission: true } as const;
    const t = revealTimeline(6, 0.3, 'full', plan);
    expect(t.debut?.start).toBeCloseTo(t.cutInEnd + DEBUT_LEAD);
    expect(t.debut?.end).toBeCloseTo(t.cutInEnd + DEBUT_LEAD + DEBUT_DURATION);
    expect(t.mission?.start).toBeCloseTo(t.cutInEnd + MISSION_LEAD);
    expect(t.end).toBeCloseTo(Math.max(t.mission?.end ?? 0, t.debut?.end ?? 0));
    const noMission = revealTimeline(6, 0.3, 'full', { ...plan, mission: false });
    expect(noMission.end).toBeCloseTo(noMission.debut?.end ?? 0);
    // 節目の回でも、ふつうの回より止まる時刻は遅れない（第 7 週のカーテンの待ち 1.2 秒がなくなった）
    const plainCelebrate = revealTimeline(6, 0.3, 'full', { ...plan, debut: false }).celebrate;
    expect(t.celebrate).toBeCloseTo(plainCelebrate);
    expect(revealTimeline(6, 0.3, 'full').end).toBeCloseTo(revealTimeline(6, 0.3, 'full').celebrate);
  });

  it('確変：お祝い（ミッションの帯があれば消えてから）に全画面。突入はすぐ、継続の抽選は煽りのあとに結果。instant は出さない', () => {
    const base = { premium: false, pseudo: 1, promote: false } as const;
    const enter = revealTimeline(6, 0.3, 'full', { ...base, cutIn: true, kakuhen: 'enter' });
    expect(enter.kakuhen?.start).toBeCloseTo(enter.cutInEnd + KAKUHEN_LEAD);
    expect(enter.kakuhen?.reveal).toBeCloseTo(enter.kakuhen?.start ?? -1);
    expect(enter.kakuhen?.end).toBeCloseTo((enter.kakuhen?.start ?? 0) + KAKUHEN_ENTER);
    expect(enter.end).toBeCloseTo(enter.kakuhen?.end ?? 0);
    const judge = revealTimeline(6, 0.3, 'full', { ...base, mission: true, kakuhen: 'judge' });
    expect(judge.kakuhen?.start).toBeCloseTo((judge.mission?.end ?? 0) + KAKUHEN_LEAD);
    expect(judge.kakuhen?.reveal).toBeCloseTo((judge.kakuhen?.start ?? 0) + KAKUHEN_TEASE);
    expect(judge.kakuhen?.end).toBeCloseTo((judge.kakuhen?.reveal ?? 0) + KAKUHEN_RESULT);
    // 総合値・順位の更新は確変の全画面を待たない
    expect(judge.summary).toBeLessThan(judge.kakuhen?.start ?? 0);
    expect(revealTimeline(6, 0.3, 'instant', { ...base, kakuhen: 'judge' }).kakuhen).toBeNull();
    expect(revealTimeline(6, 0.3, 'full', base).kakuhen).toBeNull();
  });

  it('instant：シャッター・発展ビュー・デビュー帯は出さず、すべて時刻 0', () => {
    const t = revealTimeline(6, 0.3, 'instant', {
      premium: false,
      pseudo: 3,
      promote: false,
      shutter: true,
      develop: true,
      debut: true,
      mission: true,
    });
    expect(t.shutterEnd).toBe(0);
    expect(t.develop).toBeNull();
    expect(t.debut).toBeNull();
    expect(t.end).toBe(0);
    expect(t.stops).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('総合値・順位の更新（ネタバレ防止）：全マスの停止・後告知のあとのお祝い、ミッションがあればボーナスを反映する時刻。instant はすぐ', () => {
    const base = { premium: false, pseudo: 1, promote: false } as const;
    const plain = revealTimeline(6, 0.3, 'full', base);
    expect(plain.summary).toBeCloseTo(plain.celebrate);
    expect(plain.summary).toBeGreaterThan(plain.stops[5] ?? 0);
    const promoted = revealTimeline(6, 0.3, 'full', { ...base, promote: true });
    expect(promoted.summary).toBeGreaterThanOrEqual(promoted.promote?.end ?? Infinity);
    const mission = revealTimeline(6, 0.3, 'full', { ...base, mission: true, cutIn: true });
    expect(mission.summary).toBeCloseTo(mission.mission?.start ?? 0);
    expect(mission.summary).toBeGreaterThan(mission.cutInEnd);
    expect(revealTimeline(6, 0.3, 'instant', { ...base, mission: true, promote: true }).summary).toBe(0);
  });

  it('画像・ロゴ・文字が読めるように、カットイン・PREMIUM・確変・帯は 1.8〜2.6 秒出す。シェイクはそれより短く、紙吹雪はカットインより長い', () => {
    for (const d of [CUT_IN_DURATION, PREMIUM_DURATION, KAKUHEN_ENTER, KAKUHEN_RESULT, MISSION_DURATION, DEBUT_DURATION]) {
      expect(d).toBeGreaterThanOrEqual(1.8);
      expect(d).toBeLessThanOrEqual(2.6);
    }
    expect(SHAKE_DURATION).toBeLessThan(CUT_IN_DURATION);
    expect(CONFETTI_DURATION).toBeGreaterThan(CUT_IN_DURATION);
  });
});

describe('confettiPieces（紙吹雪の配置）', () => {
  it('同じシードなら同じ配置、違うシードなら違う配置', () => {
    expect(confettiPieces(7, 30)).toEqual(confettiPieces(7, 30));
    expect(confettiPieces(7, 30)).not.toEqual(confettiPieces(8, 30));
  });

  it('枚数どおりで、位置・時間・色が範囲内', () => {
    const pieces = confettiPieces(123, 60);
    expect(pieces).toHaveLength(60);
    for (const p of pieces) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(p.delay + p.duration).toBeLessThanOrEqual(CONFETTI_DURATION + 0.5);
      expect(CONFETTI_COLORS).toContain(p.color);
    }
  });
});

describe('段階のあるカーテンの時間割り', () => {
  it('半分まで → ガシャン → 昇格（1 段ごと）→ 最終煽り → 開く。昇格がなければ閉まってすぐ最終煽り', () => {
    expect(curtainStepsOf({ grades: ['red'], fake: false })).toEqual([
      { at: 0, phase: 'half', grade: 0 },
      { at: CURTAIN_HALF, phase: 'closed', grade: 0 },
      { at: CURTAIN_HALF + CURTAIN_SLAM, phase: 'tease', grade: 0 },
      { at: CURTAIN_HALF + CURTAIN_SLAM + CURTAIN_TEASE, phase: 'open', grade: 0 },
    ]);
    const steps = curtainStepsOf({ grades: ['red', 'gold', 'rainbow'], fake: false });
    expect(steps.map((s) => [s.phase, s.grade])).toEqual([
      ['half', 0],
      ['closed', 0],
      ['closed', 1],
      ['closed', 2],
      ['tease', 2],
      ['open', 2],
    ]);
    // 時刻は増えていく
    for (let i = 1; i < steps.length; i++) expect(steps[i]?.at ?? 0).toBeGreaterThan(steps[i - 1]?.at ?? 0);
    expect(curtainDurationOf({ grades: ['red', 'gold', 'rainbow'], fake: false })).toBeCloseTo(
      CURTAIN_HALF + CURTAIN_SLAM + 2 * CURTAIN_PROMOTE + CURTAIN_TEASE + CURTAIN_OPEN,
    );
  });

  it('ガセは半分まで閉まったところで開き直す（閉まりきらない）', () => {
    const fake = { grades: ['red'], fake: true } as const;
    expect(curtainStepsOf(fake)).toEqual([
      { at: 0, phase: 'half', grade: 0 },
      { at: CURTAIN_HALF, phase: 'reopen', grade: 0 },
    ]);
    expect(curtainDurationOf(fake)).toBeCloseTo(CURTAIN_HALF + CURTAIN_REOPEN);
  });

  it('溜めの長さ：カーテンは段階の合計、対決は開き始めてから VS と決着', () => {
    const plan = { grades: ['red', 'gold'], fake: false } as const;
    const base = { text: '', reveal: null, level: 0, curtain: plan } as const;
    expect(buildupLeadOf({ ...base, kind: 'curtain' })).toBeCloseTo(curtainDurationOf(plan));
    expect(buildupLeadOf({ ...base, kind: 'battle' })).toBeCloseTo(curtainOpenAtOf(plan) + BATTLE_VS + BATTLE_RESULT_SHOW);
  });
});

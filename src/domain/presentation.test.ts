import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import { applySpin, newGame, spin } from './game';
import {
  FLASH_TABLE,
  gradeOf,
  hasPromotion,
  NAVI_TABLE,
  NO_PRESENTATION,
  pick,
  premiumEligible,
  presentationOf,
  PSEUDO_TABLE,
  shownRarity,
  type Presentation,
} from './presentation';
import { isJackpotSpin } from './jackpot';
import { mapStatIds, STAT_IDS, type GameState, type Rarity, type SpinGains } from './types';

/** レアリティの並び（STAT_IDS の順）から成長を作る */
function gainsOf(rarities: readonly Rarity[]): SpinGains {
  return mapStatIds((id) => ({ delta: 15, rarity: rarities[STAT_IDS.indexOf(id)] ?? 'normal' }));
}

const N: Rarity = 'normal';
const G: Rarity = 'gold';
const R: Rarity = 'rainbow';

/** 全ステータス 50（F）から、指定のレアリティで 1 回回した前後 */
function spinWith(rarities: readonly Rarity[], delta = 15): { before: GameState; after: GameState } {
  const before: GameState = { ...newGame(() => 0), stats: mapStatIds(() => 50) };
  const gains = mapStatIds((id) => ({ delta, rarity: rarities[STAT_IDS.indexOf(id)] ?? N }));
  return { before, after: applySpin(before, gains) };
}

describe('結果の格', () => {
  it.each([
    [[N, N, N, N, N, N], 0],
    [[G, G, N, N, N, N], 0],
    [[G, G, G, N, N, N], 1],
    [[R, N, N, N, N, N], 1],
    [[R, R, N, N, N, N], 2],
    [[R, R, G, G, G, G], 2],
    [[R, R, R, N, N, N], 3],
  ] as const)('%j → 格 %i', (rarities, grade) => {
    expect(gradeOf(gainsOf(rarities))).toBe(grade);
  });
});

describe('抽選表', () => {
  it('どの表も重みの合計は 1', () => {
    const tables = [...Object.values(FLASH_TABLE), ...Object.values(PSEUDO_TABLE), ...Object.values(NAVI_TABLE)];
    for (const t of tables) expect(t.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1);
  });

  it('左から順に重みを足して選ぶ', () => {
    const t = [
      ['a', 0.5],
      ['b', 0.3],
      ['c', 0.2],
    ] as const;
    expect(pick(t, 0)).toBe('a');
    expect(pick(t, 0.49)).toBe('a');
    expect(pick(t, 0.5)).toBe('b');
    expect(pick(t, 0.99)).toBe('c');
  });

  it('予告の虹は格 2 以上、擬似連 ×3 は格 1 以上の表にしかない', () => {
    expect(FLASH_TABLE[0].some(([c]) => c === 'rainbow')).toBe(false);
    expect(FLASH_TABLE[1].some(([c]) => c === 'rainbow')).toBe(false);
    expect(PSEUDO_TABLE[0].some(([n]) => n === 3)).toBe(false);
  });
});

describe('プレミアムの条件', () => {
  it('虹 2 マス以上なら出せる', () => {
    const { before, after } = spinWith([R, R, N, N, N, N]);
    expect(premiumEligible(before, after)).toBe(true);
  });

  it('虹 1 マスでも、1 回で 2 ランク以上上がるステータスがあれば出せる', () => {
    // 50（F）+ 80 = 130（D）
    const { before, after } = spinWith([R, N, N, N, N, N], 80);
    expect(premiumEligible(before, after)).toBe(true);
  });

  it('虹 1 マスで、上がっても 1 ランクなら出せない', () => {
    const { before, after } = spinWith([R, N, N, N, N, N], 30);
    expect(premiumEligible(before, after)).toBe(false);
  });
});

describe('演出の抽選（決まった乱数での例）', () => {
  /** 23 個の乱数を並べる：プレミアム・先告知・後告知・化け（12 個）・予告・擬似連・ナビ（6 個） */
  function rolls(r: {
    premium?: number;
    lamp?: number;
    promote?: number;
    disguise?: number[];
    flash?: number;
    pseudo?: number;
    navi?: number;
  }) {
    const disguise = r.disguise ?? Array<number>(12).fill(0.99);
    return sequenceRng([
      r.premium ?? 0.99,
      r.lamp ?? 0.99,
      r.promote ?? 0.99,
      ...disguise,
      r.flash ?? 0,
      r.pseudo ?? 0,
      ...Array<number>(6).fill(r.navi ?? 0),
    ]);
  }

  it('乱数は結果によらず 23 個使う', () => {
    for (const rarities of [
      [N, N, N, N, N, N],
      [R, R, R, R, R, R],
    ]) {
      const { before, after } = spinWith(rarities);
      let count = 0;
      presentationOf(before, after, () => {
        count++;
        return 0.5;
      });
      expect(count).toBe(23);
    }
  });

  it('プレミアムは結果（lastSpin.premium）のとおりに出し、ほかの予告・告知・ナビ・擬似連を出さない', () => {
    const { before, after: plain } = spinWith([R, R, N, N, N, N]);
    const last = plain.lastSpin;
    if (last === null) throw new Error('スピンの記録がありません');
    // 演出の乱数ではプレミアムを選ばない（乱数 0 でも、結果がプレミアムでなければ出さない）
    expect(presentationOf(before, plain, rolls({ premium: 0 })).premium).toBe(false);
    const after: GameState = { ...plain, lastSpin: { ...last, premium: true } };
    const p = presentationOf(before, after, rolls({ premium: 0.99, lamp: 0, flash: 0.99, pseudo: 0.99, navi: 0.99 }));
    expect(p).toMatchObject({ premium: true, lamp: false, flash: null, pseudo: 1 });
    expect(Object.values(p.navi).every((n) => n === null)).toBe(true);
    expect(hasPromotion(p)).toBe(false);
  });

  it('先告知（ランプ）の回は、予告・ナビ・擬似連を出さない', () => {
    const { before, after } = spinWith([R, R, N, N, N, N]);
    const p = presentationOf(before, after, rolls({ lamp: 0.05, flash: 0.99, pseudo: 0.99, navi: 0.99 }));
    expect(p).toMatchObject({ premium: false, lamp: true, flash: null, pseudo: 1 });
  });

  it('後告知では、虹のマスを止まった時点でゴールドかノーマルに見せ、予告は見せかけの結果で選ぶ', () => {
    // 虹 2 マス（スキンケア・ヘア）。スキンケアはゴールドに、ヘアはノーマルに化ける
    const { before, after } = spinWith([R, R, N, N, N, N]);
    const p = presentationOf(
      before,
      after,
      rolls({ promote: 0, disguise: [0, 0, 0, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9], flash: 0.99 }),
    );
    expect(hasPromotion(p)).toBe(true);
    const gains = after.lastSpin?.gains ?? gainsOf([]);
    expect(STAT_IDS.map((id) => shownRarity(p, gains, id))).toEqual([G, N, N, N, N, N]);
    // 見せかけは格 0 なので、予告は 0 の表から（虹・赤は出ない）
    expect(p.flash).toBe('yellow');
  });

  it('大当たり級でない回（虹 1 マス・ゴールドだけ）は、乱数によらず何も出さない（ガセなし）', () => {
    for (const rarities of [
      [R, N, N, N, N, N],
      [G, G, G, N, N, N],
      [N, N, N, N, N, N],
    ]) {
      const { before, after } = spinWith(rarities);
      expect(isJackpotSpin(before, after)).toBe(false);
      for (const r of [0, 0.3, 0.6, 0.99]) {
        expect(presentationOf(before, after, () => r)).toEqual(NO_PRESENTATION);
      }
    }
  });

  it('大当たり級の回は、予告・擬似連・ナビ・後告知がどれも選ばれなくても、予告フラッシュを必ず出す', () => {
    const { before, after } = spinWith([R, R, N, N, N, N]);
    expect(isJackpotSpin(before, after)).toBe(true);
    // 予告の乱数 0 は「なし」、擬似連 0 は ×1、ナビ 0 はなし、後告知 0.99 はなし
    const p = presentationOf(before, after, rolls({ flash: 0, pseudo: 0, navi: 0 }));
    expect(Object.values(p.navi).every((n) => n === null)).toBe(true);
    expect(p.flash).not.toBeNull();
    expect(p.pseudo).toBe(1);
  });

  it('後告知で 1 マスも選ばれなかったら、最初の虹のマスを化けさせる', () => {
    const { before, after } = spinWith([N, N, R, N, R, N]);
    const p = presentationOf(before, after, rolls({ promote: 0, disguise: Array<number>(12).fill(0.9) }));
    expect(STAT_IDS.map((id) => p.disguise[id])).toEqual([null, null, N, null, null, null]);
  });
});

describe('確定演出はうそをつかない（10 万回の抽選で確かめる）', () => {
  interface Sample {
    before: GameState;
    after: GameState;
    p: Presentation;
    rainbows: number;
  }

  /** いろいろな年齢・ステータスから 1 回回して演出を選ぶ */
  function samples(n: number): Sample[] {
    const game = seededRng(20261208);
    const effect = seededRng(31);
    const out: Sample[] = [];
    let state = newGame(game);
    for (let i = 0; i < n; i++) {
      if (state.turn >= 14) state = newGame(game, state.cycle + 1);
      const before = state;
      const after = spin(before, game);
      const p = presentationOf(before, after, effect);
      const gains = after.lastSpin?.gains;
      const rainbows = gains ? STAT_IDS.filter((id) => gains[id].rarity === 'rainbow').length : 0;
      out.push({ before, after, p, rainbows });
      state = after;
    }
    return out;
  }

  const all = samples(100_000);
  const rate = (xs: readonly Sample[], f: (s: Sample) => boolean) => xs.filter(f).length / Math.max(1, xs.length);
  const hit = (s: Sample) => s.rainbows >= 2;

  it('虹の予告・プレミアムが出たら、必ず虹 2 マス以上（プレミアムは 2 ランク以上上がる回も）', () => {
    for (const s of all) {
      if (s.p.flash === 'rainbow') expect(s.rainbows).toBeGreaterThanOrEqual(2);
      if (s.p.premium) expect(premiumEligible(s.before, s.after)).toBe(true);
      // プレミアムは結果と同じ（結果がプレミアムなら必ず出す）
      expect(s.p.premium).toBe(s.after.lastSpin?.premium ?? false);
    }
  });

  it('ハートランプが光ったら、必ず虹 1 マス以上', () => {
    for (const s of all) if (s.p.lamp) expect(s.rainbows).toBeGreaterThanOrEqual(1);
  });

  it('昇格で化けるマスは本当にレインボーで、見せかけはゴールドかノーマル。先告知・プレミアムとは重ならない', () => {
    for (const s of all) {
      const gains = s.after.lastSpin?.gains;
      if (!gains) continue;
      for (const id of STAT_IDS) {
        const d = s.p.disguise[id];
        if (d === null) continue;
        expect(gains[id].rarity).toBe('rainbow');
        expect(['gold', 'normal']).toContain(d);
        expect(s.p.lamp || s.p.premium).toBe(false);
      }
    }
  });

  it('いい目 ⇔ 演出：演出が出たら必ず大当たり級、大当たり級なら必ず演出が出る（どちら向きも 10 万回で 1 つの例外もない）', () => {
    const shown = (p: Presentation) =>
      p.premium || p.lamp || p.flash !== null || p.pseudo > 1 || hasPromotion(p) || STAT_IDS.some((id) => p.navi[id] !== null);
    const fakes = all.filter((s) => shown(s.p) && !isJackpotSpin(s.before, s.after));
    const silent = all.filter((s) => !shown(s.p) && isJackpotSpin(s.before, s.after));
    expect(fakes).toHaveLength(0);
    expect(silent).toHaveLength(0);
    // ナビはノーマル・BAD のマスには出ない
    for (const s of all) {
      const gains = s.after.lastSpin?.gains;
      if (!gains) continue;
      for (const id of STAT_IDS) if (s.p.navi[id] !== null) expect(['gold', 'rainbow']).toContain(shownRarity(s.p, gains, id));
    }
  });

  it('出現率の目安（演出は大当たり級の回だけ：予告 約 14%・擬似連 約 10%・ナビ 約 15%・先告知 約 3%・昇格 約 2%・プレミアム 1% 未満）', () => {
    expect(rate(all, (s) => s.p.flash !== null)).toBeGreaterThan(0.09);
    expect(rate(all, (s) => s.p.flash !== null)).toBeLessThan(0.2);
    expect(rate(all, (s) => s.p.pseudo >= 2)).toBeGreaterThan(0.06);
    expect(rate(all, (s) => s.p.pseudo >= 2)).toBeLessThan(0.15);
    expect(rate(all, (s) => STAT_IDS.some((id) => s.p.navi[id] !== null))).toBeGreaterThan(0.1);
    expect(rate(all, (s) => STAT_IDS.some((id) => s.p.navi[id] !== null))).toBeLessThan(0.21);
    expect(rate(all, (s) => s.p.lamp)).toBeGreaterThan(0.015);
    expect(rate(all, (s) => s.p.lamp)).toBeLessThan(0.05);
    expect(rate(all, (s) => hasPromotion(s.p))).toBeGreaterThan(0.008);
    expect(rate(all, (s) => hasPromotion(s.p))).toBeLessThan(0.035);
    expect(rate(all, (s) => s.p.premium)).toBeGreaterThan(0.0005);
    expect(rate(all, (s) => s.p.premium)).toBeLessThan(0.01);
  });

  it('信頼度：赤 ≥ 40%、黄 > 青、×3 ≥ 45%、×3 > ×2、「激アツ！」の 75% 以上がレインボー、「注目！」の 70% 以上がゴールド以上', () => {
    const red = rate(
      all.filter((s) => s.p.flash === 'red'),
      hit,
    );
    const yellow = rate(
      all.filter((s) => s.p.flash === 'yellow'),
      hit,
    );
    const blue = rate(
      all.filter((s) => s.p.flash === 'blue'),
      hit,
    );
    expect(red).toBeGreaterThanOrEqual(0.4);
    expect(yellow).toBeGreaterThan(blue);
    const x3 = rate(
      all.filter((s) => s.p.pseudo === 3),
      hit,
    );
    const x2 = rate(
      all.filter((s) => s.p.pseudo === 2),
      hit,
    );
    expect(x3).toBeGreaterThanOrEqual(0.45);
    expect(x3).toBeGreaterThan(x2);

    const navis = all.flatMap((s) =>
      STAT_IDS.flatMap((id) => {
        const gains = s.after.lastSpin?.gains;
        const navi = s.p.navi[id];
        return gains && navi ? [{ navi, rarity: gains[id].rarity }] : [];
      }),
    );
    const hot = navis.filter((n) => n.navi === 'hot');
    const focus = navis.filter((n) => n.navi === 'focus');
    expect(hot.filter((n) => n.rarity === 'rainbow').length / hot.length).toBeGreaterThanOrEqual(0.75);
    expect(focus.filter((n) => n.rarity !== 'normal' && n.rarity !== 'bad').length / focus.length).toBeGreaterThanOrEqual(0.7);
    // BAD のマスに「激アツ！」は出ない（「注目！」のガセはまれにある）
    expect(hot.filter((n) => n.rarity === 'bad')).toHaveLength(0);
  });
});

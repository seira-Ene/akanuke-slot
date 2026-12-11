import { describe, expect, it } from 'vitest';
import { applySpin, newGame } from '../domain/game';
import { mapStatIds } from '../domain/types';
import { memoryStorage, seededRng } from '../test/helpers';
import { collectionRowToRecord, createLocalCollectionRepository, LOCAL_COLLECTION_KEY } from './collectionRepository';
import { createLocalGameRepository } from './gameRepository';
import { parseCollection } from './parseCollection';

describe('キャラの解放と演出図鑑の保存（端末内）', () => {
  it('まだなければ null。保存したものを、作り直したリポジトリでも読める', async () => {
    const storage = memoryStorage();
    expect(await createLocalCollectionRepository(storage).load()).toBeNull();
    const c = { unlocked: ['brown', 'violet'] as const, selected: 'violet' as const, seenEffects: ['cutin', 'goal'] as const, shared: true };
    await createLocalCollectionRepository(storage).save({ ...c, unlocked: [...c.unlocked], seenEffects: [...c.seenEffects] });
    expect(await createLocalCollectionRepository(storage).load()).toEqual({ unlocked: ['brown', 'violet'], selected: 'violet', seenEffects: ['cutin', 'goal'], shared: true });
  });

  it('壊れたデータは「まだ集めていない」扱い', async () => {
    expect(await createLocalCollectionRepository(memoryStorage({ [LOCAL_COLLECTION_KEY]: '{oops' })).load()).toBeNull();
    expect(await createLocalCollectionRepository(memoryStorage({ [LOCAL_COLLECTION_KEY]: '{"unlocked":"x"}' })).load()).toBeNull();
  });

  it('DB の行（seen_effects）を検証して型にする。形が違えば受け付けない', () => {
    expect(parseCollection(collectionRowToRecord({ unlocked: ['brown', 'green'], selected: 'green', seen_effects: ['bad'], shared: false }))).toEqual({
      unlocked: ['brown', 'green'],
      selected: 'green',
      seenEffects: ['bad'],
      shared: false,
    });
    expect(() => parseCollection({ unlocked: [], selected: 'brown', seenEffects: [], shared: 'yes' })).toThrow();
    expect(() => parseCollection(null)).toThrow();
  });
});

describe('0 歳の人生の着せ替え（端末内）', () => {
  it('まだ回していない人生だけ、ヒロインを変えて保存する', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const s0 = newGame(seededRng(1), 0, 'brown');
    await repo.create(s0);
    await repo.saveHeroine({ ...s0, heroine: 'green' });
    expect((await repo.load())?.heroine).toBe('green');

    const s1 = applySpin({ ...s0, heroine: 'green' }, mapStatIds(() => ({ delta: 10, rarity: 'normal' as const })));
    await repo.saveSpin(s1);
    await expect(repo.saveHeroine({ ...s1, heroine: 'pink' })).rejects.toThrow('0 歳の人生だけ着せ替えられます');
    expect((await repo.load())?.heroine).toBe('green');
  });

  it('モンスター娘には着せ替えない。以前の版で 0 歳からモンスター娘になった人生は、着せ替え直せる', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const s0 = { ...newGame(seededRng(1)), heroine: 'monster' as const };
    await repo.create(s0);
    await expect(repo.saveHeroine({ ...s0, heroine: 'monster' })).rejects.toThrow();
    await repo.saveHeroine({ ...s0, heroine: 'brown' });
    expect((await repo.load())?.heroine).toBe('brown');
  });
});

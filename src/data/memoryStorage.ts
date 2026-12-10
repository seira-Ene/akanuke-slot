import type { KeyValueStorage } from './gameRepository';

/** メモリだけの保存先（演出ギャラリー用。画面を閉じると消える。本当の人生・DB には触れない） */
export function createMemoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

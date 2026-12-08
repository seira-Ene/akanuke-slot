import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../test/helpers';
import {
  BGM_SETTING_KEY,
  loadBgmEnabled,
  loadSoundEnabled,
  saveBgmEnabled,
  saveSoundEnabled,
  SOUND_SETTING_KEY,
} from './soundSetting';

describe('効果音の設定', () => {
  it('未設定なら ON', () => {
    expect(loadSoundEnabled(memoryStorage())).toBe(true);
    expect(loadSoundEnabled(null)).toBe(true);
  });

  it('OFF を保存すると OFF、ON に戻すと ON', () => {
    const storage = memoryStorage();
    saveSoundEnabled(storage, false);
    expect(storage.data.get(SOUND_SETTING_KEY)).toBe('off');
    expect(loadSoundEnabled(storage)).toBe(false);
    saveSoundEnabled(storage, true);
    expect(loadSoundEnabled(storage)).toBe(true);
  });

  it('保存先が例外を投げても止まらない', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(loadSoundEnabled(broken)).toBe(true);
    expect(() => saveSoundEnabled(broken, false)).not.toThrow();
  });
});

describe('BGM の設定', () => {
  it('未設定なら ON、OFF を保存すると OFF。効果音の設定とは別に保存される', () => {
    const storage = memoryStorage();
    expect(loadBgmEnabled(storage)).toBe(true);
    saveBgmEnabled(storage, false);
    expect(storage.data.get(BGM_SETTING_KEY)).toBe('off');
    expect(loadBgmEnabled(storage)).toBe(false);
    expect(loadSoundEnabled(storage)).toBe(true);
  });
});

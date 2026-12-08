import type { KeyValueStorage } from '../data/gameRepository';

export const SOUND_SETTING_KEY = 'akanuke-slot:sound';
export const BGM_SETTING_KEY = 'akanuke-slot:bgm';

/** ON/OFF の設定を読む。未設定・読めないときは ON */
function loadFlag(storage: KeyValueStorage | null, key: string): boolean {
  try {
    return storage?.getItem(key) !== 'off';
  } catch {
    return true;
  }
}

function saveFlag(storage: KeyValueStorage | null, key: string, enabled: boolean): void {
  try {
    storage?.setItem(key, enabled ? 'on' : 'off');
  } catch {
    // 保存できなくても（プライベートモード等）、この画面の間は設定が効く
  }
}

/** 効果音の ON/OFF */
export const loadSoundEnabled = (storage: KeyValueStorage | null) => loadFlag(storage, SOUND_SETTING_KEY);
export const saveSoundEnabled = (storage: KeyValueStorage | null, enabled: boolean) =>
  saveFlag(storage, SOUND_SETTING_KEY, enabled);

/** BGM の ON/OFF */
export const loadBgmEnabled = (storage: KeyValueStorage | null) => loadFlag(storage, BGM_SETTING_KEY);
export const saveBgmEnabled = (storage: KeyValueStorage | null, enabled: boolean) => saveFlag(storage, BGM_SETTING_KEY, enabled);

import type { KeyValueStorage } from '../data/gameRepository';

export const SOUND_SETTING_KEY = 'akanuke-slot:sound';

/** 効果音の ON/OFF を読む。未設定・読めないときは ON */
export function loadSoundEnabled(storage: KeyValueStorage | null): boolean {
  try {
    return storage?.getItem(SOUND_SETTING_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(storage: KeyValueStorage | null, enabled: boolean): void {
  try {
    storage?.setItem(SOUND_SETTING_KEY, enabled ? 'on' : 'off');
  } catch {
    // 保存できなくても（プライベートモード等）、この画面の間は設定が効く
  }
}

/**
 * メンテナンスモード。管理者が ON にしている間、利用者にはゲームの代わりにメンテナンスの画面（設定した文）を出す。
 * 画面だけの切り替え（遊んでいる途中の保存は止めない）。起動したときと、画面に戻ってきたときに確かめる
 */
export interface MaintenanceSettings {
  readonly maintenance: boolean;
  /** 利用者に出す文（1〜300 字） */
  readonly message: string;
}

export const DEFAULT_MAINTENANCE_MESSAGE = 'ただいまメンテナンス中です。しばらくお待ちください。';
export const MAINTENANCE_MESSAGE_MAX = 300;

/** メンテナンスではない（データベースにつながっていない・設定を読めなかったときも、遊べるようにこれにする） */
export const MAINTENANCE_OFF: MaintenanceSettings = { maintenance: false, message: DEFAULT_MAINTENANCE_MESSAGE };

/** 保存する前の文の確認（前後の空白を除いて 1〜300 字）。よければ null、だめなら理由 */
export function maintenanceMessageError(message: string): string | null {
  const text = message.trim();
  if (text.length === 0) return 'メッセージを入れてください';
  if ([...text].length > MAINTENANCE_MESSAGE_MAX) return `メッセージは ${MAINTENANCE_MESSAGE_MAX} 字までです`;
  return null;
}

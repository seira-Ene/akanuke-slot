import { describe, expect, it } from 'vitest';
import { MAINTENANCE_MESSAGE_MAX, MAINTENANCE_OFF, maintenanceMessageError } from './maintenance';

describe('メンテナンスの文', () => {
  it('前後の空白を除いて 1〜300 字ならよい（絵文字も 1 字と数える）', () => {
    expect(maintenanceMessageError('点検中です')).toBeNull();
    expect(maintenanceMessageError('🛠️'.repeat(150))).toBeNull();
    expect(maintenanceMessageError('あ'.repeat(MAINTENANCE_MESSAGE_MAX))).toBeNull();
  });

  it('空・空白だけ・長すぎる文は理由を返す', () => {
    expect(maintenanceMessageError('   ')).toBe('メッセージを入れてください');
    expect(maintenanceMessageError('あ'.repeat(MAINTENANCE_MESSAGE_MAX + 1))).toBe(`メッセージは ${MAINTENANCE_MESSAGE_MAX} 字までです`);
  });

  it('既定はメンテナンスではない（設定を読めないときも遊べる）', () => {
    expect(MAINTENANCE_OFF.maintenance).toBe(false);
    expect(maintenanceMessageError(MAINTENANCE_OFF.message)).toBeNull();
  });
});

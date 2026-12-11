import { describe, expect, it } from 'vitest';
import { adminErrorOf, AdminSessionExpiredError, localAdminRepository } from './adminRepository';
import { localSettingsRepository, parseMaintenance } from './settingsRepository';

describe('メンテナンスの設定（app_settings）の検証', () => {
  it('maintenance と maintenance_message を型にする', () => {
    expect(parseMaintenance({ maintenance: true, maintenance_message: '点検中です' })).toEqual({ maintenance: true, message: '点検中です' });
  });

  it('形が違う・文が空や長すぎるときは読まない', () => {
    expect(() => parseMaintenance(null)).toThrow();
    expect(() => parseMaintenance({ maintenance: 'yes', maintenance_message: '点検中' })).toThrow();
    expect(() => parseMaintenance({ maintenance: false, maintenance_message: '' })).toThrow();
    expect(() => parseMaintenance({ maintenance: false, maintenance_message: 'あ'.repeat(301) })).toThrow();
  });

  it('端末内（データベースにつながっていない）はいつもメンテナンスではなく、管理者はログインできない', async () => {
    expect((await localSettingsRepository.loadMaintenance()).maintenance).toBe(false);
    expect(await localAdminRepository.login('anything')).toEqual({ status: 'unavailable' });
  });
});

describe('管理者の関数のエラー', () => {
  it('通行証が切れた・無効（admin_required）は、ログインし直しのエラーにする', () => {
    expect(adminErrorOf('admin_required: 管理者としてログインしてください', '保存')).toBeInstanceOf(AdminSessionExpiredError);
    const other = adminErrorOf('connection reset', '保存');
    expect(other).not.toBeInstanceOf(AdminSessionExpiredError);
    expect(other.message).toBe('保存に失敗しました: connection reset');
  });
});

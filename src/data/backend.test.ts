import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../test/helpers';
import { createBackendFromEnv } from './backend';

describe('createBackendFromEnv', () => {
  it('URL とキーがあれば Supabase を使う', () => {
    const backend = createBackendFromEnv(
      { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'key' },
      memoryStorage(),
    );
    expect(backend.source).toBe('supabase');
  });

  it.each([[{}], [{ VITE_SUPABASE_URL: 'https://example.supabase.co' }], [{ VITE_SUPABASE_URL: ' ', VITE_SUPABASE_ANON_KEY: ' ' }]])(
    '設定が欠けていれば端末内を使う %#',
    (env) => {
      expect(createBackendFromEnv(env, memoryStorage()).source).toBe('local');
    },
  );
});

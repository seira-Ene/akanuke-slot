import { describe, expect, it } from 'vitest';
import { createRepositoryFromEnv, sampleRepository } from './menuRepository';

describe('createRepositoryFromEnv', () => {
  it('URL とキーがあれば Supabase を使う', () => {
    const repo = createRepositoryFromEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'key',
    });
    expect(repo.source).toBe('supabase');
  });

  it.each([
    [{}],
    [{ VITE_SUPABASE_URL: 'https://example.supabase.co' }],
    [{ VITE_SUPABASE_URL: ' ', VITE_SUPABASE_ANON_KEY: ' ' }],
  ])('設定が欠けていればサンプルを使う %#', (env) => {
    expect(createRepositoryFromEnv(env)).toBe(sampleRepository);
  });
});

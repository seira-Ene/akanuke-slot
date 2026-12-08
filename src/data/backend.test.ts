import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../test/helpers';
import { createBackendFromEnv, normalizeSupabaseUrl } from './backend';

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

describe('normalizeSupabaseUrl（「Invalid path specified in request URL」を防ぐ）', () => {
  it.each([
    ['https://example.supabase.co', 'https://example.supabase.co'],
    ['https://example.supabase.co/', 'https://example.supabase.co'],
    ['https://example.supabase.co/rest/v1/', 'https://example.supabase.co'],
    ['  https://example.supabase.co/rest/v1  ', 'https://example.supabase.co'],
    ['http://127.0.0.1:54321/', 'http://127.0.0.1:54321'],
  ])('%s → %s', (raw, expected) => {
    expect(normalizeSupabaseUrl(raw)).toBe(expected);
  });

  it.each(['', 'example.supabase.co', 'ftp://example.supabase.co'])('読めない URL「%s」は null', (raw) => {
    expect(normalizeSupabaseUrl(raw)).toBeNull();
  });

  it('余分なパスつきの URL でも Supabase を使う。読めない URL なら端末内', () => {
    const env = { VITE_SUPABASE_URL: 'https://example.supabase.co/rest/v1/', VITE_SUPABASE_ANON_KEY: 'key' };
    expect(createBackendFromEnv(env, memoryStorage()).source).toBe('supabase');
    expect(createBackendFromEnv({ ...env, VITE_SUPABASE_URL: 'not a url' }, memoryStorage()).source).toBe('local');
  });
});

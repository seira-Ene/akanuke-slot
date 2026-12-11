-- 第8週の仕上げ: お問い合わせ（利用者が送る・自分の分と返信を見る）とメンテナンスモード、管理者のログイン（サーバーで照合）
-- 前提: 20261227000000_timeslip_awakening.sql まで実行済みであること。
-- 管理者パスワードは、このファイルには書かない（ハッシュだけを private.admin_credentials に、利用者が SQL Editor で入れる。手順は docs/supabase-setup.md）。
-- 公開中のアプリはこの表・関数を使わないので、このマイグレーションを実行してから新しい版が公開されるまでの間も、そのまま遊べる。
create extension if not exists pgcrypto with schema extensions;

-- ===== 外から読めない場所（管理者のパスワードのハッシュ・通行証・ログインの記録）。API からは見えない =====
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 管理者パスワードの bcrypt のハッシュ（1 行だけ。パスワードそのものは置かない）
create table if not exists private.admin_credentials (
  id integer primary key default 1 check (id = 1),
  password_hash text not null,
  updated_at timestamptz not null default now()
);
-- 管理者の通行証（2 時間有効）。通行証そのものではなく sha256 のハッシュを置く。発行した匿名ユーザーだけが使える
create table if not exists private.admin_sessions (
  token_hash text primary key,
  user_id uuid not null,
  expires_at timestamptz not null
);
-- ログインの記録（総当たりを止めるための回数制限に使う）
create table if not exists private.admin_login_attempts (
  id bigserial primary key,
  user_id uuid,
  succeeded boolean not null,
  attempted_at timestamptz not null default now()
);

-- ===== メンテナンスの設定（1 行だけ。誰でも読める・変えるのは管理者の関数だけ） =====
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  maintenance boolean not null default false,
  maintenance_message text not null default 'ただいまメンテナンス中です。しばらくお待ちください。'
    check (char_length(maintenance_message) between 1 and 300),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "app_settings: readable by everyone" on public.app_settings;
create policy "app_settings: readable by everyone" on public.app_settings for select to anon, authenticated using (true);
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;

-- ===== お問い合わせ（自分のものだけ読める。送るのは関数、返信は管理者の関数だけ。直接の書き込みは誰にも許さない） =====
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('bug', 'request', 'other')),
  body text not null check (char_length(body) between 1 and 2000),
  contact text check (contact is null or char_length(contact) between 1 and 100),
  status text not null default 'open' check (status in ('open', 'replied')),
  reply text check (reply is null or char_length(reply) between 1 and 2000),
  created_at timestamptz not null default now(),
  replied_at timestamptz,
  constraint inquiries_reply_state check ((status = 'replied') = (reply is not null and replied_at is not null))
);
create index if not exists inquiries_player_created on public.inquiries (player_id, created_at desc);
create index if not exists inquiries_status_created on public.inquiries (status, created_at desc);
alter table public.inquiries enable row level security;
drop policy if exists "inquiries: read own" on public.inquiries;
create policy "inquiries: read own" on public.inquiries for select to authenticated using (player_id = (select auth.uid()));
revoke all on public.inquiries from anon, authenticated;
grant select on public.inquiries to authenticated;

-- ===== 利用者：お問い合わせを送る（10 分に 3 件・1 日 20 件・全体で 1 時間に 200 件まで） =====
create or replace function public.submit_inquiry(p_category text, p_body text, p_contact text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;
  if (select count(*) from public.inquiries where player_id = v_uid and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from public.inquiries where player_id = v_uid and created_at > now() - interval '1 day') >= 20
     or (select count(*) from public.inquiries where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'inquiry_limit: 送信が多すぎます。しばらくしてから送ってください';
  end if;
  insert into public.inquiries (player_id, category, body, contact)
  values (v_uid, p_category, btrim(p_body), nullif(btrim(coalesce(p_contact, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- ===== 管理者：ログイン（合えば 2 時間有効の通行証を返す。違えば null。失敗は 1 人 15 分に 5 回・全体で 1 時間に 50 回まで） =====
create or replace function public.admin_login(p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  v_token text;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;
  delete from private.admin_sessions where expires_at < now();
  delete from private.admin_login_attempts where attempted_at < now() - interval '1 day';
  if (select count(*) from private.admin_login_attempts
       where user_id = v_uid and not succeeded and attempted_at > now() - interval '15 minutes') >= 5
     or (select count(*) from private.admin_login_attempts
       where not succeeded and attempted_at > now() - interval '1 hour') >= 50 then
    raise exception 'admin_locked: しばらく時間をおいてから試してください';
  end if;
  select password_hash into v_hash from private.admin_credentials where id = 1;
  if v_hash is null or p_password is null or extensions.crypt(p_password, v_hash) <> v_hash then
    insert into private.admin_login_attempts (user_id, succeeded) values (v_uid, false);
    return null;
  end if;
  insert into private.admin_login_attempts (user_id, succeeded) values (v_uid, true);
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.admin_sessions (token_hash, user_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_uid, now() + interval '2 hours');
  return v_token;
end;
$$;

-- 通行証を確かめる（このサインインの人が発行した、期限内の通行証か）。管理者の関数の中だけで使う
create or replace function private.require_admin(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token is null or not exists (
    select 1 from private.admin_sessions
     where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
       and user_id = auth.uid()
       and expires_at > now()
  ) then
    raise exception 'admin_required: 管理者としてログインしてください';
  end if;
end;
$$;

-- 管理者：ログアウト（通行証を消す）
create or replace function public.admin_logout(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.admin_sessions
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
end;
$$;

-- 管理者：お問い合わせの一覧（p_status が null ならすべて。新しい順に 200 件まで）
create or replace function public.admin_list_inquiries(p_token text, p_status text)
returns setof public.inquiries
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin(p_token);
  return query
    select * from public.inquiries i
     where p_status is null or i.status = p_status
     order by i.created_at desc
     limit 200;
end;
$$;

-- 管理者：返信を保存して「返信済み」にする（返信の書き直しもできる）
create or replace function public.admin_reply_inquiry(p_token text, p_id uuid, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin(p_token);
  update public.inquiries
     set reply = btrim(p_reply), status = 'replied', replied_at = now()
   where id = p_id;
  if not found then
    raise exception 'inquiry_not_found: お問い合わせが見つかりません';
  end if;
end;
$$;

-- 管理者：メンテナンスの ON / OFF と、利用者に出す文
create or replace function public.admin_set_maintenance(p_token text, p_enabled boolean, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin(p_token);
  update public.app_settings
     set maintenance = p_enabled, maintenance_message = btrim(p_message), updated_at = now()
   where id = 1;
end;
$$;

-- 関数を呼べるのはサインインした人だけ（匿名サインインを含む。管理者の関数は中で通行証を確かめる）
revoke execute on function public.submit_inquiry(text, text, text) from public, anon;
revoke execute on function public.admin_login(text) from public, anon;
revoke execute on function public.admin_logout(text) from public, anon;
revoke execute on function public.admin_list_inquiries(text, text) from public, anon;
revoke execute on function public.admin_reply_inquiry(text, uuid, text) from public, anon;
revoke execute on function public.admin_set_maintenance(text, boolean, text) from public, anon;
revoke execute on function private.require_admin(text) from public, anon, authenticated;
grant execute on function public.submit_inquiry(text, text, text) to authenticated;
grant execute on function public.admin_login(text) to authenticated;
grant execute on function public.admin_logout(text) to authenticated;
grant execute on function public.admin_list_inquiries(text, text) to authenticated;
grant execute on function public.admin_reply_inquiry(text, uuid, text) to authenticated;
grant execute on function public.admin_set_maintenance(text, boolean, text) to authenticated;

-- API（PostgREST）に新しい表と関数をすぐ見つけてもらう
notify pgrst, 'reload schema';

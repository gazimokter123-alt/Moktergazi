-- জনগণের সমস্যা। দর্শনার্থী শুধু submit_problem() দিয়ে পাঠাতে পারে, কোনো কিছু পড়তে পারে না।
create schema if not exists private;
revoke all on schema private from public;

create table public.problems (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now(),
  ward smallint not null check (ward between 1 and 9),
  category text not null check (category in ('road','water','electricity','health','education','security','service','other')),
  details text not null check (char_length(details) between 10 and 2000),
  name text check (char_length(name) <= 80),
  phone text check (phone ~ '^01[3-9][0-9]{8}$'),
  status text not null default 'new' check (status in ('new','seen','done')),
  note text check (char_length(note) <= 1000)
);
create index problems_created_idx on public.problems (created_at desc);

create table public.site_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table private.submit_log (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index submit_log_at_idx on private.submit_log (at);
create table private.salt (value text not null);
insert into private.salt values (gen_random_uuid()::text || gen_random_uuid()::text);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.site_admins where user_id = (select auth.uid())) $$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

alter table public.problems enable row level security;
alter table public.site_admins enable row level security;
alter table private.submit_log enable row level security;
alter table private.salt enable row level security;

revoke all on public.problems, public.site_admins from anon, authenticated;
grant select on public.problems to authenticated;
grant update (status, note) on public.problems to authenticated;

create policy "admins read" on public.problems for select to authenticated
  using ((select private.is_admin()));
create policy "admins update" on public.problems for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create function public.submit_problem(
  p_ward int, p_category text, p_details text, p_name text default null, p_phone text default null
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'unknown');
  hashed text;
  new_code text;
begin
  select encode(sha256(convert_to(ip || value, 'UTF8')), 'hex') into hashed from private.salt;
  delete from private.submit_log where at < now() - interval '1 day';
  -- মোবাইল নেটওয়ার্কে অনেকে একই IP ব্যবহার করে, তাই সীমা একটু বেশি
  if (select count(*) from private.submit_log where ip_hash = hashed and at > now() - interval '1 hour') >= 20
     or (select count(*) from private.submit_log where at > now() - interval '1 hour') >= 500 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into private.submit_log (ip_hash) values (hashed);

  new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.problems (code, ward, category, details, name, phone)
  values (new_code, p_ward, p_category, btrim(p_details), nullif(btrim(p_name), ''), nullif(btrim(p_phone), ''));
  return new_code;
end $$;

revoke all on function public.submit_problem(int, text, text, text, text) from public;
grant execute on function public.submit_problem(int, text, text, text, text) to anon, authenticated;

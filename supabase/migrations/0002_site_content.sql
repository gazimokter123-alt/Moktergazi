-- এডমিন প্যানেল থেকে বদলানো যায় এমন সব লেখা, একটিমাত্র সারিতে।
create table public.site_content (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 200000),
  published boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.site_content default values;

alter table public.site_content enable row level security;
revoke all on public.site_content from anon, authenticated;
grant select, update (data, published, updated_at) on public.site_content to authenticated;
create policy "admins read" on public.site_content for select to authenticated
  using ((select private.is_admin()));
create policy "admins update" on public.site_content for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- প্রকাশ না করা পর্যন্ত দর্শক কোনো লেখা পায় না, শুধু জানে সাইটটি চালু হয়নি।
create function public.get_site() returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'published', published,
    'empty', data = '{}'::jsonb,
    'data', case when published or private.is_admin() then data end)
  from public.site_content
$$;
revoke all on function public.get_site() from public;
grant execute on function public.get_site() to anon, authenticated;

create function public.save_site(p_patch jsonb, p_published boolean default null) returns json
language plpgsql security invoker set search_path = ''
as $$
declare result json;
begin
  update public.site_content
  set data = data || coalesce(p_patch, '{}'::jsonb), published = coalesce(p_published, published), updated_at = now()
  where id = 1
  returning json_build_object('published', published, 'data', data) into result;
  if result is null then raise exception 'not_admin' using errcode = '42501'; end if;
  return result;
end $$;
revoke all on function public.save_site(jsonb, boolean) from public, anon;
grant execute on function public.save_site(jsonb, boolean) to authenticated;

-- প্রার্থীর ছবি ও প্রতীক
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 3145728, array['image/jpeg', 'image/png']);
create policy "admins read site images" on storage.objects for select to authenticated
  using (bucket_id = 'site' and (select private.is_admin()));
create policy "admins add site images" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and (select private.is_admin()));

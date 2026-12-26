-- সমস্যার সাথে ছবি ও ভিডিও। দর্শনার্থী শুধু নিজের সদ্য পাঠানো সমস্যায় ফাইল যোগ করতে পারে, কোনো ফাইল দেখতে পারে না।
alter table public.problems add column files_key uuid not null default gen_random_uuid() unique;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('problems', 'problems', false, 52428800,
  array['image/jpeg', 'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp']);

-- ফাইলের ঠিকানা: <files_key>/<1-4>.<ধরন>। একটি সমস্যায় ৪টি ফাইল, তার মধ্যে একটি ভিডিও, পাঠানোর ২ ঘণ্টার মধ্যে।
-- মোট ৮০০ MB হলে নতুন ফাইল নেওয়া বন্ধ, যাতে সাইটের নিজের ছবির জায়গা থাকে।
create function private.can_attach(p_name text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  k text := split_part(p_name, '/', 1);
begin
  if p_name !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[1-4]\.(jpg|mp4|mov|webm|3gp)$' then return false; end if;
  if not exists (select 1 from public.problems where files_key = k::uuid and created_at > now() - interval '2 hours') then return false; end if;
  if (select count(*) from storage.objects where bucket_id = 'problems' and name like k || '/%' and name <> p_name) >= 4 then return false; end if;
  if p_name !~ '\.jpg$' and exists (
    select 1 from storage.objects where bucket_id = 'problems' and name like k || '/%' and name <> p_name and name !~ '\.jpg$') then return false; end if;
  return (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects where bucket_id = 'problems') < 838860800;
end $$;
revoke all on function private.can_attach(text) from public;
grant execute on function private.can_attach(text) to anon, authenticated;

create policy "visitors attach to own problem" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'problems' and private.can_attach(name));
create policy "admins read problem files" on storage.objects for select to authenticated
  using (bucket_id = 'problems' and (select private.is_admin()));
create policy "admins delete problem files" on storage.objects for delete to authenticated
  using (bucket_id = 'problems' and (select private.is_admin()));

-- আগের submit_problem()-এর সব নিয়ম ও সীমা একই থাকে, সাথে ফাইল যোগ করার চাবি দেয়
create function public.submit_problem_files(
  p_ward int, p_category text, p_details text, p_name text default null, p_phone text default null
) returns json
language plpgsql security definer set search_path = ''
as $$
declare
  new_code text := public.submit_problem(p_ward, p_category, p_details, p_name, p_phone);
begin
  return (select json_build_object('code', code, 'key', files_key) from public.problems where code = new_code);
end $$;
revoke all on function public.submit_problem_files(int, text, text, text, text) from public;
grant execute on function public.submit_problem_files(int, text, text, text, text) to anon, authenticated;

-- প্যানেলে দেখানোর জন্য কোন সমস্যায় কোন ফাইল আছে
create function public.problem_files(p_keys uuid[]) returns table (name text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select o.name from storage.objects o
    where o.bucket_id = 'problems' and split_part(o.name, '/', 1) = any (select k::text from unnest(p_keys) k)
    order by o.name;
end $$;
revoke all on function public.problem_files(uuid[]) from public, anon;
grant execute on function public.problem_files(uuid[]) to authenticated;

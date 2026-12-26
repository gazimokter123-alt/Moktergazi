-- নতুন সমস্যার খবর ইমেইলে (supabase/functions/notify-problem)। কাজ দুটি শুধু ওই ফাংশনের গোপন চাবি দিয়ে ডাকা যায়।
alter table public.problems add column notified_at timestamptz;

create function public.claim_problem_notices(p_key uuid default null) returns json
language sql security definer set search_path = ''
as $$
  with picked as (
    select id from public.problems
    where notified_at is null and case
      when p_key is not null then files_key = p_key
      -- ফাইল পাঠানোর সময় দিয়ে তারপর
      else created_at between now() - interval '3 days' and now() - interval '15 minutes' end
    order by created_at limit 10 for update skip locked
  ), taken as (
    update public.problems p set notified_at = now() from picked where p.id = picked.id returning p.*
  )
  select json_build_object(
    'to', (select coalesce(json_agg(u.email), '[]') from auth.users u join public.site_admins a on a.user_id = u.id),
    'problems', (select coalesce(json_agg(json_build_object(
      'id', t.id, 'code', t.code, 'created_at', t.created_at, 'ward', t.ward, 'category', t.category,
      'details', t.details, 'name', t.name, 'phone', t.phone,
      'files', (select coalesce(json_agg(o.name order by o.name), '[]') from storage.objects o
        where o.bucket_id = 'problems' and o.name like t.files_key || '/%'))), '[]') from taken t))
$$;
create function public.release_problem_notice(p_id uuid) returns void
language sql security definer set search_path = ''
as $$ update public.problems set notified_at = null where id = p_id $$;
revoke all on function public.claim_problem_notices(uuid), public.release_problem_notice(uuid) from public, anon, authenticated;
grant execute on function public.claim_problem_notices(uuid), public.release_problem_notice(uuid) to service_role;

-- নেট কেটে যাওয়ায় যেগুলোর খবর যায়নি
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.schedule('notify-problems', '*/10 * * * *', $$
  select net.http_post(url := 'https://wdbogvvenshulogiyhln.supabase.co/functions/v1/notify-problem', body := '{}'::jsonb)
  where exists (select 1 from public.problems where notified_at is null and created_at between now() - interval '3 days' and now() - interval '15 minutes')
$$);

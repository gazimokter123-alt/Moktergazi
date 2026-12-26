-- রসিদ নম্বর দিয়ে সমস্যার অবস্থা দেখা। লেখা, নাম, ফোন, ছবি ও এডমিনের নোট দেওয়া হয় না।
create function public.problem_status(p_code text) returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object('status', status, 'category', category, 'ward', ward, 'created_at', created_at)
  from public.problems where code = upper(btrim(p_code))
$$;
revoke all on function public.problem_status(text) from public;
grant execute on function public.problem_status(text) to anon, authenticated;

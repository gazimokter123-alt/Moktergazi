-- নাম দিয়ে খোঁজায় "আরও দেখুন": p_skip জনের পরের ২০ জন। প্রতি চাপ একটি খোঁজা হিসেবে গোনা হয়।
do $do$
declare
  d text := pg_get_functiondef('public.find_voter_by_name(text, int)'::regprocedure);
  e text;
begin
  e := replace(d, 'p_ward integer DEFAULT NULL::integer)', 'p_ward integer, p_skip integer)');
  if e = d then raise exception 'args'; end if;
  d := e;
  e := replace(d, 'order by exact desc, size, ward, sex, serial limit 20', 'order by exact desc, size, ward, area, sex, serial limit 20 offset greatest(p_skip, 0)');
  if e = d then raise exception 'limit'; end if;
  d := e;
  e := replace(d, 'order by exact desc, size, ward, sex, serial)', 'order by exact desc, size, ward, area, sex, serial)');
  if e = d then raise exception 'agg'; end if;
  execute e;
end $do$;
revoke all on function public.find_voter_by_name(text, int, int) from public;
grant execute on function public.find_voter_by_name(text, int, int) to anon, authenticated;

create or replace function public.find_voter_by_name(p_name text, p_ward int default null) returns json
language sql volatile security definer set search_path = ''
as $$ select public.find_voter_by_name(p_name, p_ward, 0) $$;

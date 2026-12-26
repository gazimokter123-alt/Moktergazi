-- শুধু নাম দিয়ে ভোটার খোঁজা (জন্মতারিখ ছাড়া)
create table private.name_search_log (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index name_search_log_idx on private.name_search_log (ip_hash, at);
alter table private.name_search_log enable row level security;

create function public.find_voter_by_name(p_name text, p_ward int default null) returns json
language plpgsql volatile security definer set search_path = ''
as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'unknown');
  hashed text;
  q text := private.name_key(left(p_name, 80));
  every_word text[] := string_to_array(q, ' ');
  words text[];
  result json;
begin
  select encode(sha256(convert_to(ip || value, 'UTF8')), 'hex') into hashed from private.salt;
  delete from private.name_search_log where at < now() - interval '1 day';
  if (select count(*) from private.name_search_log where ip_hash = hashed and at > now() - interval '1 hour') >= 120 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into private.name_search_log (ip_hash) values (hashed);

  -- শুধু "বেগম" বা "গাজী"-র মতো প্রচলিত শব্দ দিয়ে তালিকা তোলা যায় না
  select coalesce(array_agg(w), '{}') into words from unnest(every_word) w
  where char_length(w) >= 2 and w <> all (array(
    select private.name_key(x) from unnest(array['বেগম','আক্তার','খাতুন','রানী','গাজী','মিজি','বেপারী','খান','মিয়া','হোসেন','আলী','মোহাম্মদ','দাস','শেখ']) x));

  with hits as (
    select v.name, v.serial, v.sex, extract(year from v.dob)::int as born, a.ward, a.name as area, a.centre,
      (select count(*) from unnest(every_word) w where w = any (string_to_array(v.name_key, ' '))) as exact,
      cardinality(string_to_array(v.name_key, ' ')) as size
    from private.voters v join private.voter_areas a on a.code = v.area
    where (p_ward is null or a.ward = p_ward)
      and (replace(v.name_key, ' ', '') = replace(q, ' ', '') and q <> ''
        or (cardinality(words) > 0 and not exists (
          select 1 from unnest(words) w where not exists (
            select 1 from unnest(string_to_array(v.name_key, ' ')) n
            where n = w or (char_length(w) >= 3 and (starts_with(n, w) or extensions.levenshtein(n, w) <= 1))))))
  ), top as (
    select * from hits order by exact desc, size, ward, sex, serial limit 20
  )
  -- জন্মতারিখ ছাড়া খুঁজলে ভোটার নম্বর ও পুরো জন্মতারিখ দেওয়া হয় না
  select json_build_object('total', (select count(*) from hits), 'found', coalesce((
    select json_agg(json_build_object('name', name, 'serial', serial, 'sex', sex, 'born', born, 'ward', ward, 'area', area, 'centre', centre)
      order by exact desc, size, ward, sex, serial) from top), '[]'::json)) into result;
  return result;
end $$;
revoke all on function public.find_voter_by_name(text, int) from public;
grant execute on function public.find_voter_by_name(text, int) to anon, authenticated;

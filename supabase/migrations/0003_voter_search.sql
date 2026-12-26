-- ভোটার তালিকা। private স্কিমায় থাকে, তাই API দিয়ে পড়া যায় না। শুধু find_voter() একজনের তথ্য ফেরত দেয়।
-- ঠিকানা ও পেশা ইচ্ছা করেই রাখা হয়নি। পিতা-মাতার নাম 0005-এ যোগ হয়েছে। তালিকার তথ্য কখনো GitHub-এ রাখবেন না।
create extension if not exists fuzzystrmatch with schema extensions;

create table private.voter_areas (
  code text primary key,
  name text not null,
  ward smallint not null check (ward between 1 and 9),
  centre text
);
create table private.voters (
  voter_no text primary key check (voter_no ~ '^[0-9]{12}$'),
  name text not null,
  name_key text not null,
  dob date not null,
  serial int not null,
  sex text not null check (sex in ('m', 'f')),
  area text not null references private.voter_areas (code),
  unique (area, sex, serial)
);
create index voters_dob_idx on private.voters (dob);
create table private.search_log (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index search_log_idx on private.search_log (ip_hash, at);
alter table private.voter_areas enable row level security;
alter table private.voters enable row level security;
alter table private.search_log enable row level security;

-- বানানের সাধারণ পার্থক্য (ী/ি, শ/স, য/জ ইত্যাদি) ও মোঃ, মোসাঃ বাদ দিয়ে নাম মেলানোর রূপ
create function private.name_key(p text) returns text
language sql immutable set search_path = ''
as $$
  select btrim(regexp_replace(regexp_replace(
    translate(
      regexp_replace(regexp_replace(normalize(p, NFC), '[\u09bc\u09cd\u0981\u200b-\u200d]', '', 'g'), '[^\u0985-\u09ce\u09d7]+', ' ', 'g'),
      'ীূণশষছযৎঈঊ', 'িুনসসসজতইউ'),
    '(^| )(মো|মোসা|মোসামমত|সরি)(?= |$)', ' ', 'g'), ' +', ' ', 'g'))
$$;

create function public.find_voter(p_dob date, p_query text) returns json
language plpgsql volatile security definer set search_path = ''
as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'unknown');
  hashed text;
  q text := private.name_key(left(p_query, 80));
  num text := regexp_replace(translate(left(p_query, 40), '০১২৩৪৫৬৭৮৯', '0123456789'), '[^0-9]', '', 'g');
  words text[];
  found json;
begin
  select encode(sha256(convert_to(ip || value, 'UTF8')), 'hex') into hashed from private.salt;
  delete from private.search_log where at < now() - interval '1 day';
  -- না মেলা খোঁজ গোনা হয়, যাতে কেউ আন্দাজ করে পুরো তালিকা তুলে নিতে না পারে
  if (select count(*) from private.search_log where ip_hash = hashed and at > now() - interval '1 hour') >= 60 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;

  -- শুধু "বেগম" বা "গাজী"-র মতো প্রচলিত শব্দ দিয়ে খোঁজা যায় না
  select coalesce(array_agg(w), '{}') into words from unnest(string_to_array(q, ' ')) w
  where char_length(w) >= 2 and w <> all (array(
    select private.name_key(x) from unnest(array['বেগম','আক্তার','খাতুন','রানী','গাজী','মিজি','বেপারী','খান','মিয়া','হোসেন','আলী','মোহাম্মদ','দাস','শেখ']) x));

  select json_agg(json_build_object('name', m.name, 'voter', m.voter_no, 'serial', m.serial, 'sex', m.sex,
           'ward', a.ward, 'area', a.name, 'centre', a.centre) order by m.score desc)
  into found
  from (
    select v.*, (
      select count(*) from unnest(words) w where exists (
        select 1 from unnest(string_to_array(v.name_key, ' ')) n
        where n = w or (char_length(w) >= 3 and (starts_with(n, w) or extensions.levenshtein(n, w) <= 1)))
    ) as score
    from private.voters v
    where v.dob = p_dob and (length(num) <> 12 or v.voter_no = num)
  ) m
  join private.voter_areas a on a.code = m.area
  where length(num) = 12 or m.score > 0 or (q <> '' and replace(m.name_key, ' ', '') = replace(q, ' ', ''));

  if found is null then insert into private.search_log (ip_hash) values (hashed); end if;
  return json_build_object('found', coalesce(found, '[]'::json),
    'no_male', (select json_agg(distinct a.ward) from private.voter_areas a where not exists (select 1 from private.voters v where v.area = a.code and v.sex = 'm')));
end $$;
revoke all on function public.find_voter(date, text) from public;
grant execute on function public.find_voter(date, text) to anon, authenticated;
